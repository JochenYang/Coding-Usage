import { describe, expect, it } from 'vitest'
import type { IntegrationsSettings, Settings } from '@/types'
import { buildBackupPayload } from './settings-export'
import { SECRET_INTEGRATION_FIELDS } from './storage'

/**
 * Compile-time exhaustive: a new field on IntegrationsSettings fails this
 * object literal, which is what keeps the two lists below honest.
 */
const EVERY_INTEGRATION_FIELD: Record<keyof IntegrationsSettings, true> = {
  alertPush: true,
  wecomWebhook: true,
  feishuWebhook: true,
  feishuSecret: true,
  dingtalkWebhook: true,
  dingtalkSecret: true,
  discordWebhook: true,
  slackWebhook: true,
  barkServer: true,
  barkKey: true,
  ntfyServer: true,
  ntfyTopic: true,
  telegramBotToken: true,
  telegramChatId: true,
  weixinBotToken: true,
  weixinBotUserId: true,
}

/** What a stripped export is allowed to still carry: ids and base URLs, no secrets */
const PLAIN_INTEGRATION_FIELDS = new Set<string>([
  'alertPush',
  'barkServer',
  'ntfyServer',
  'telegramChatId',
  'weixinBotUserId',
])

const settings = (): Settings => ({
  providers: {
    openai: [{ enabled: true, apiKey: 'sk-plain-secret' }],
    zhipu: [{ enabled: true, apiKey: 'zp-secret', regionId: 'cn' }],
  },
  autoRefreshMin: 0,
  displayCurrency: 'CNY',
  usageDisplayMode: 'all',
  desktopIsland: true,
  uiSounds: false,
  integrations: {
    alertPush: true,
    wecomWebhook: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=SECRET1',
    feishuWebhook: 'https://open.feishu.cn/open-apis/bot/v2/hook/SECRET2',
    feishuSecret: 'fs-secret',
    dingtalkWebhook: 'https://oapi.dingtalk.com/robot/send?access_token=SECRET3',
    dingtalkSecret: 'dt-secret',
    discordWebhook: 'https://discord.com/api/webhooks/1/SECRET4',
    slackWebhook: 'https://hooks.slack.com/services/SECRET5',
    barkServer: '',
    barkKey: 'bark-secret',
    ntfyServer: '',
    ntfyTopic: 'ntfy-secret-topic',
    telegramBotToken: 'tg-secret',
    telegramChatId: 'chat-1',
    weixinBotToken: 'wx-secret',
    weixinBotUserId: 'wx-user',
  },
  alertThresholds: { resetSoonMin: 30, highUsagePct: 90, lowBalance: { CNY: 10 } },
  planOrder: [],
  subscriptionOrder: [],
  enabledSubscriptions: [],
  subscriptionKeysVersion: 1,
})

const SECRETS = [
  'sk-plain-secret',
  'zp-secret',
  'SECRET1',
  'SECRET2',
  'SECRET3',
  'SECRET4',
  'SECRET5',
  'fs-secret',
  'dt-secret',
  'bark-secret',
  'ntfy-secret-topic',
  'tg-secret',
  'wx-secret',
]

describe('buildBackupPayload', () => {
  it('strips every credential from a plain export', () => {
    const payload = buildBackupPayload(settings(), {})
    for (const field of SECRET_INTEGRATION_FIELDS) {
      expect(payload.settings.integrations[field]).toBe('')
    }
    for (const entries of Object.values(payload.settings.providers)) {
      for (const entry of entries) expect(entry.apiKey).toBe('')
    }
    const text = JSON.stringify(payload)
    for (const secret of SECRETS) expect(text).not.toContain(secret)
  })

  it('keeps the non-secret fields a stripped export still needs', () => {
    const payload = buildBackupPayload(settings(), { 'openai-0': [] })
    expect(payload.app).toBe('coding-usage')
    expect(payload.settings.integrations.alertPush).toBe(true)
    expect(payload.settings.integrations.telegramChatId).toBe('chat-1')
    expect(payload.settings.integrations.weixinBotUserId).toBe('wx-user')
    expect(payload.settings.providers.zhipu[0]).toMatchObject({ enabled: true, regionId: 'cn' })
    expect(payload.settings.subscriptionKeysVersion).toBe(1)
    expect(payload.snapshots).toEqual({ 'openai-0': [] })
  })

  it('does not mutate the settings it was given', () => {
    const original = settings()
    buildBackupPayload(original, {})
    expect(original.providers.openai[0].apiKey).toBe('sk-plain-secret')
    expect(original.integrations.discordWebhook).toContain('SECRET4')
  })

  it('leaves nothing but the plain fields in a stripped export', () => {
    const filled: IntegrationsSettings = { ...settings().integrations }
    // Every string field carries something, so a field that slips out of the
    // denylist shows up as a non-empty value here.
    for (const key of Object.keys(EVERY_INTEGRATION_FIELD) as (keyof IntegrationsSettings)[]) {
      if (typeof filled[key] === 'string') (filled[key] as string) = `value-of-${key}`
    }
    const payload = buildBackupPayload({ ...settings(), integrations: filled }, {})
    for (const key of Object.keys(EVERY_INTEGRATION_FIELD) as (keyof IntegrationsSettings)[]) {
      if (PLAIN_INTEGRATION_FIELDS.has(key)) continue
      expect(payload.settings.integrations[key], key).toBe('')
    }
  })

  it('drops basic-auth from a server URL without touching the rest of it', () => {
    const withAuth: Settings = {
      ...settings(),
      integrations: {
        ...settings().integrations,
        barkServer: 'https://user:pass@bark.example.com',
        ntfyServer: 'https://ntfy.example.com/base',
      },
    }
    const payload = buildBackupPayload(withAuth, {})
    expect(payload.settings.integrations.barkServer).toBe('https://bark.example.com')
    expect(payload.settings.integrations.ntfyServer).toBe('https://ntfy.example.com/base')
    // A path that merely contains an @ is left alone
    const withAtInPath: Settings = {
      ...settings(),
      integrations: { ...settings().integrations, ntfyServer: 'https://ntfy.example.com/a@b' },
    }
    expect(buildBackupPayload(withAtInPath, {}).settings.integrations.ntfyServer).toBe(
      'https://ntfy.example.com/a@b',
    )
    // The migration package keeps the server URL as configured
    expect(buildBackupPayload(withAuth, {}, true).settings.integrations.barkServer).toBe(
      'https://user:pass@bark.example.com',
    )
  })

  it('keeps credentials for the encrypted migration package', () => {
    const payload = buildBackupPayload(settings(), {}, true)
    expect(payload.settings.providers.openai[0].apiKey).toBe('sk-plain-secret')
    expect(payload.settings.integrations.discordWebhook).toContain('SECRET4')
    expect(payload.settings.integrations.feishuSecret).toBe('fs-secret')
  })
})
