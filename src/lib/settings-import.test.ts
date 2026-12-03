import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProviderConfig, Settings } from '../types'
import { getProvider } from '../providers/registry'
import { mergeImportedSettings, readImportedSettings } from './settings-import'
import { KEY_V3, loadSettingsDetailed, SUBSCRIPTION_KEYS_VERSION } from './storage'

/**
 * The route a settings backup takes on import. A backup written before the
 * split-site providers were split files every account of a provider under one
 * id with a `regionId`; the import has to place each account under the
 * provider of its own site, or an international account's key is sent to the
 * China host — and saving that account would make it permanent.
 */

// Obviously synthetic fixture values — real credentials never appear in tests.
const account = (label: string, regionId?: string): ProviderConfig => ({
  enabled: true,
  apiKey: `demo-key-${label}`,
  label,
  ...(regionId ? { regionId } : {}),
})

const CURRENT: Settings = {
  providers: { deepseek: [account('kept-locally')] },
  autoRefreshMin: 0,
  displayCurrency: 'CNY',
  usageDisplayMode: 'all',
  desktopIsland: true,
  uiSounds: false,
  planOrder: [],
  subscriptionOrder: [],
  enabledSubscriptions: ['codex'],
  subscriptionKeysVersion: SUBSCRIPTION_KEYS_VERSION,
  alertThresholds: { resetSoonMin: 60, highUsagePct: 90, lowBalance: { CNY: 5, USD: 1, HKD: 5, TWD: 30 } },
  integrations: {
    alertPush: false,
    wecomWebhook: '',
    feishuWebhook: '',
    feishuSecret: '',
    dingtalkWebhook: '',
    dingtalkSecret: '',
    discordWebhook: '',
    slackWebhook: '',
    barkServer: '',
    barkKey: '',
    ntfyServer: '',
    ntfyTopic: '',
    telegramBotToken: '',
    telegramChatId: '',
    weixinBotToken: '',
    weixinBotUserId: '',
  },
}

/** `[domestic id, international id, hosts an account of each may talk to]` */
const SITES = [
  ['zhipu', 'zai', ['open.bigmodel.cn'], ['api.z.ai']],
  ['kimi', 'kimi-intl', ['api.moonshot.cn', 'api.kimi.com'], ['api.moonshot.ai', 'api.kimi.com']],
  ['siliconflow', 'siliconflow-intl', ['api.siliconflow.cn'], ['api.siliconflow.com']],
  ['minimax', 'minimax-intl', ['api.minimax.cn'], ['www.minimax.io']],
] as const

const labels = (list: ProviderConfig[] | undefined): (string | undefined)[] =>
  (list ?? []).map((entry) => entry.label)

// Every request the app sends, with the key it carried. The transport reads
// the bridge once at module load, so it is stubbed before `./query` loads and
// keeps that object for the whole file.
const sent: Array<{ host: string; key: string }> = []
vi.stubGlobal('window', {
  desktopBridge: {
    fetch: async (url: string, headers: Record<string, string>) => {
      sent.push({ host: new URL(url).host, key: headers.Authorization ?? '' })
      // Refused everywhere: the request is what matters here, not the answer
      return { status: 401, body: '' }
    },
  },
})
const { fetchUsage } = await import('./query')

beforeEach(() => {
  sent.length = 0
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readImportedSettings', () => {
  it('returns null when there is no providers record to import', () => {
    for (const raw of [null, undefined, 'junk', 7, [], {}, { providers: null }, { providers: 'x' }, { providers: [] }]) {
      expect(readImportedSettings(raw)).toBeNull()
    }
  })

  it.each(SITES)('places a pre-split %s account under the provider of its site', (domestic, international) => {
    const imported = readImportedSettings({
      providers: { [domestic]: [account('intl-first', 'intl'), account('cn', 'cn'), account('bare')] },
    })
    expect(labels(imported?.providers[domestic])).toEqual(['cn', 'bare'])
    expect(labels(imported?.providers[international])).toEqual(['intl-first'])
    expect(imported?.split.reindexed).toEqual([domestic])
  })

  it('leaves a provider that has no regional account alone', () => {
    const imported = readImportedSettings({ providers: { deepseek: [account('ds')] } })
    expect(labels(imported?.providers.deepseek)).toEqual(['ds'])
    expect(imported?.split).toEqual({ reindexed: [], renamed: {} })
  })

  /**
   * The Antigravity card was split into IDE / app / CLI. A backup taken before
   * it holds the IDE card under `antigravity`, which is the app's key now —
   * and both keys are valid, so only the backup's own key-set version can tell
   * them apart.
   */
  it('moves the IDE card of a pre-split backup off the key that now names the app', () => {
    const imported = readImportedSettings({
      providers: {},
      enabledSubscriptions: ['antigravity', 'codex'],
      subscriptionOrder: ['antigravity', 'kimi', 'antigravity-ide'],
    })!
    expect(imported.enabledSubscriptions).toEqual(['antigravity-ide', 'codex'])
    // The key the order already named keeps its first position
    expect(imported.subscriptionOrder).toEqual(['antigravity-ide', 'kimi'])
  })

  it('keeps the app card of a backup written since the split', () => {
    const imported = readImportedSettings({
      providers: {},
      subscriptionKeysVersion: SUBSCRIPTION_KEYS_VERSION,
      enabledSubscriptions: ['antigravity', 'antigravity-ide', 'antigravity-cli'],
    })!
    expect(imported.enabledSubscriptions).toEqual(['antigravity', 'antigravity-ide', 'antigravity-cli'])
  })
})

describe('mergeImportedSettings', () => {
  it('replaces a provider the backup lists and keeps one it does not', () => {
    const imported = readImportedSettings({
      providers: { zhipu: [account('intl', 'intl'), account('cn', 'cn')] },
    })
    const merged = mergeImportedSettings(CURRENT, imported!)
    expect(labels(merged.providers.deepseek)).toEqual(['kept-locally'])
    expect(labels(merged.providers.zhipu)).toEqual(['cn'])
    expect(labels(merged.providers.zai)).toEqual(['intl'])
  })

  it('lets absent fields and empty lists keep their current values', () => {
    const imported = readImportedSettings({ providers: {}, planOrder: [], enabledSubscriptions: [] })
    const merged = mergeImportedSettings(CURRENT, imported!)
    expect(merged).toEqual(CURRENT)
  })

  it('takes the fields the backup does carry', () => {
    const imported = readImportedSettings({
      providers: {},
      autoRefreshMin: 5,
      displayCurrency: 'USD',
      planOrder: ['zai-0'],
      enabledSubscriptions: ['kimi'],
    })
    const merged = mergeImportedSettings(CURRENT, imported!)
    expect(merged).toMatchObject({ autoRefreshMin: 5, displayCurrency: 'USD', planOrder: ['zai-0'], enabledSubscriptions: ['kimi'] })
  })

  it('marks the merged document as written for the current key set, whatever either side said', () => {
    const imported = readImportedSettings({
      providers: {},
      subscriptionKeysVersion: 0,
      enabledSubscriptions: ['antigravity', 'antigravity-cli'],
    })!
    // A current document that predates the split itself: no version field at all
    const { subscriptionKeysVersion: _dropped, ...withoutVersion } = CURRENT
    const merged = mergeImportedSettings(withoutVersion as Settings, imported)
    expect(merged.enabledSubscriptions).toEqual(['antigravity-ide', 'antigravity-cli'])
    // A number, never NaN: JSON stores NaN as null, which reads as pre-split
    expect(merged.subscriptionKeysVersion).toBe(SUBSCRIPTION_KEYS_VERSION)
  })

  it('does not carry a version that cannot be saved into the merged document', () => {
    const imported = readImportedSettings({ providers: {}, enabledSubscriptions: ['kimi'] })!
    const current = { ...CURRENT, subscriptionKeysVersion: Number.POSITIVE_INFINITY }
    // Infinity would be written to disk as null, which reads as pre-split
    expect(mergeImportedSettings(current, imported).subscriptionKeysVersion).toBe(SUBSCRIPTION_KEYS_VERSION)
  })
})

/**
 * The file is one the user picked from disk, so every value in it is
 * untrusted. Malformed input must degrade to "absent" (the merge keeps the
 * local value) or drop the entry — never throw, and never wipe a working
 * local value because one field in the backup was garbage.
 */
describe('a backup file is untrusted input', () => {
  it('drops accounts whose core fields are not usable', () => {
    const imported = readImportedSettings({
      providers: {
        deepseek: [
          { apiKey: 42, enabled: true },
          { apiKey: 'k', enabled: 'yes' },
          { apiKey: ['nested'], enabled: true },
          { apiKey: 'x'.repeat(4097), enabled: true },
          null,
          // Unknown properties are not copied into the settings either
          { apiKey: 'kept', enabled: false, label: 'kept', extra: 'x'.repeat(10_000) },
        ],
      },
    })!
    expect(imported.providers.deepseek).toEqual([{ apiKey: 'kept', enabled: false, label: 'kept' }])
  })

  it('keeps an account whose optional fields are unusable, dropping just those fields', () => {
    const imported = readImportedSettings({
      providers: {
        deepseek: [{ apiKey: 'kept', enabled: true, label: { text: 'nope' }, regionId: ['intl'], displayCurrencies: 'CNY' }],
      },
    })!
    expect(imported.providers.deepseek).toEqual([{ apiKey: 'kept', enabled: true }])
  })

  it('sanitizes displayCurrencies and caps how many are kept', () => {
    const currencies = Array.from({ length: 20 }, (_, i) => `C${i}`)
    const imported = readImportedSettings({
      providers: {
        deepseek: [
          { apiKey: 'k', enabled: true, displayCurrencies: ['CNY', 7, 'X'.repeat(17), 'CNY', ...currencies] },
        ],
      },
    })!
    const kept = imported.providers.deepseek[0].displayCurrencies!
    expect(kept).toHaveLength(16)
    expect(kept.slice(0, 3)).toEqual(['CNY', 'C0', 'C1'])
  })

  it('keeps at most 50 accounts per provider', () => {
    const entries = Array.from({ length: 60 }, (_, i) => ({ apiKey: `k${i}`, enabled: true }))
    const imported = readImportedSettings({ providers: { deepseek: entries } })!
    expect(imported.providers.deepseek).toHaveLength(50)
    expect(imported.providers.deepseek[49].apiKey).toBe('k49')
  })

  it('drops unknown provider ids, including prototype keys', () => {
    // An own `__proto__` key is exactly what a hostile JSON file can carry
    const imported = readImportedSettings(
      JSON.parse(
        '{"providers":{"__proto__":[{"apiKey":"polluted","enabled":true}],"constructor":[{"apiKey":"polluted","enabled":true}],"prototype":[{"apiKey":"polluted","enabled":true}],"not-a-provider":[{"apiKey":"polluted","enabled":true}],"deepseek":[{"apiKey":"real","enabled":true}]}}',
      ),
    )!
    expect(Object.keys(imported.providers)).toEqual(['deepseek'])
    // The keys were skipped before they could rewrite the map's prototype
    expect(Object.getPrototypeOf(imported.providers)).toBe(Object.prototype)
    expect(imported.providers.deepseek).toEqual([{ apiKey: 'real', enabled: true }])
  })

  it('leaves out a provider whose value is not an account list', () => {
    const imported = readImportedSettings({
      providers: { deepseek: 'junk', kimi: 7, zhipu: [{ apiKey: 1, enabled: true }] },
    })!
    // A malformed list is not "this provider has no accounts": the merge keeps the local list
    expect(imported.providers).toEqual({})
  })

  it('still reads the pre-split single-object provider form', () => {
    const imported = readImportedSettings({ providers: { deepseek: account('single') } })!
    expect(labels(imported.providers.deepseek)).toEqual(['single'])
  })

  it('only accepts refresh intervals the pickers offer', () => {
    const read = (autoRefreshMin: unknown) => readImportedSettings({ providers: {}, autoRefreshMin })!.autoRefreshMin
    for (const junk of [-1, 0.001, 1e308, Number.NaN, Number.POSITIVE_INFINITY, '5', null, [5]]) {
      expect(read(junk), String(junk)).toBeNull()
    }
    expect(read(0)).toBe(0)
    expect(read(0.25)).toBe(0.25)
    expect(read(30)).toBe(30)
  })

  it('only accepts the currencies the settings picker offers', () => {
    const read = (displayCurrency: unknown) => readImportedSettings({ providers: {}, displayCurrency })!.displayCurrency
    for (const junk of ['XYZ', '', 'cny', 'CNY'.repeat(1000), 7, ['USD']]) {
      expect(read(junk), String(junk)).toBeNull()
    }
    expect(read('USD')).toBe('USD')
  })

  it('rejects an integrations record with an unusable field instead of blanking local ones', () => {
    const read = (integrations: unknown) => readImportedSettings({ providers: {}, integrations })!.integrations
    for (const junk of [
      { wecomWebhook: 'x'.repeat(4097) },
      { wecomWebhook: 42 },
      { wecomWebhook: '', feishuWebhook: 42 },
      { wecomWebhook: '', feishuSecret: 'x'.repeat(4097) },
      { wecomWebhook: '', alertPush: 'yes' },
    ]) {
      expect(read(junk)).toBeNull()
    }
    // Absent fields — a backup that predates them — read as empty
    expect(read({ wecomWebhook: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=demo' })).toMatchObject({
      alertPush: false,
      wecomWebhook: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=demo',
      feishuWebhook: '',
      telegramChatId: '',
    })
  })

  it('reports a group the backup carried but that was rejected, and only that one', () => {
    const skipped: string[] = []
    const read = (raw: Record<string, unknown>) =>
      readImportedSettings({ providers: {}, ...raw }, (group) => skipped.push(group))

    // Nothing to report when the fields are absent or usable
    read({})
    read({ integrations: { wecomWebhook: '' }, alertThresholds: { resetSoonMin: 30, highUsagePct: 80, lowBalance: {} } })
    read({ autoRefreshMin: 5, displayCurrency: 'USD' })
    expect(skipped).toEqual([])

    read({
      integrations: { wecomWebhook: 42 },
      alertThresholds: 'high',
      autoRefreshMin: 10,
      displayCurrency: 'XYZ',
    })
    expect(skipped).toEqual(['integrations', 'alertThresholds', 'autoRefreshMin', 'displayCurrency'])

    // A provider whose every account is malformed is dropped whole; a backup
    // this app wrote always has `enabled` + `apiKey`, so this only happens with
    // a hand-edited or damaged file — and then the local list was kept.
    read({ providers: { deepseek: [{ enabled: 'yes' }, { apiKey: 42 }] } })
    expect(skipped).toEqual(['integrations', 'alertThresholds', 'autoRefreshMin', 'displayCurrency', 'providers'])
  })

  it('keeps the local thresholds unless the backup value is a usable record', () => {
    const read = (alertThresholds: unknown) =>
      readImportedSettings({ providers: {}, alertThresholds })!.alertThresholds
    const tooManyCurrencies = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`C${i}`, 1]))
    for (const junk of [
      'high',
      42,
      true,
      [],
      { resetSoonMin: '60' },
      { highUsagePct: null },
      { lowBalance: ['CNY'] },
      { lowBalance: { CNY: 'five' } },
      { lowBalance: { CNY: -1 } },
      { lowBalance: { ['1'.repeat(17)]: 1 } },
      { lowBalance: tooManyCurrencies },
    ]) {
      expect(read(junk), JSON.stringify(junk)).toBeNull()
    }
    // A usable record still resolves over the factory defaults
    expect(read({ resetSoonMin: 120, highUsagePct: 80, lowBalance: { usd: 2 } })).toEqual({
      resetSoonMin: 120,
      highUsagePct: 80,
      lowBalance: { CNY: 5, USD: 2, HKD: 5, TWD: 30 },
    })
  })

  it('deduplicates and caps the order and selection lists', () => {
    const flood = Array.from({ length: 100_000 }, (_, i) => `plan-${i}`)
    const imported = readImportedSettings({
      providers: {},
      planOrder: ['b', 'a', 'b', 7, '', 'c', ...flood],
      subscriptionOrder: ['kimi', 'kimi', 'not-a-card', 'codex', 3],
      enabledSubscriptions: ['codex', 'codex', 'not-a-card', 'kimi'],
    })!
    expect(imported.planOrder).toHaveLength(512)
    expect(imported.planOrder!.slice(0, 3)).toEqual(['b', 'a', 'c'])
    expect(imported.planOrder!.slice(3)).toEqual(flood.slice(0, 509))
    expect(imported.subscriptionOrder).toEqual(['kimi', 'codex'])
    expect(imported.enabledSubscriptions).toEqual(['codex', 'kimi'])
  })

  it('leaves the local settings alone when the backup fields are unusable', () => {
    const current = { ...CURRENT, autoRefreshMin: 5 }
    const imported = readImportedSettings({
      providers: { deepseek: [{ apiKey: 42, enabled: true }], 'not-a-provider': [] },
      autoRefreshMin: 0.001,
      displayCurrency: 'XYZ',
      integrations: { wecomWebhook: 'x'.repeat(4097) },
      alertThresholds: 'high',
      planOrder: [1, 2],
      subscriptionOrder: ['not-a-card'],
      enabledSubscriptions: ['not-a-card'],
    })!
    expect(mergeImportedSettings(current, imported)).toEqual(current)
  })

  it('still reads a pre-split backup that predates several fields', () => {
    const imported = readImportedSettings({
      providers: {
        zhipu: [account('intl', 'intl'), account('cn', 'cn')],
        deepseek: account('single'),
      },
      autoRefreshMin: 0.5,
      displayCurrency: 'USD',
      planOrder: ['deepseek-0'],
      subscriptionOrder: ['antigravity', 'codex'],
      enabledSubscriptions: ['antigravity'],
      integrations: { wecomWebhook: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=demo' },
    })!
    expect(labels(imported.providers.zai)).toEqual(['intl'])
    expect(labels(imported.providers.zhipu)).toEqual(['cn'])
    expect(labels(imported.providers.deepseek)).toEqual(['single'])
    expect(imported.autoRefreshMin).toBe(0.5)
    expect(imported.displayCurrency).toBe('USD')
    expect(imported.planOrder).toEqual(['deepseek-0'])
    // The old IDE key is renamed, then only keys this build renders survive
    expect(imported.subscriptionOrder).toEqual(['antigravity-ide', 'codex'])
    expect(imported.enabledSubscriptions).toEqual(['antigravity-ide'])
    expect(imported.integrations?.feishuWebhook).toBe('')
    expect(imported.alertThresholds).toBeNull()
  })
})

describe('an imported account’s key only ever reaches its own site', () => {
  const SHAPES: Record<string, ProviderConfig[]> = {
    'one international': [account('intl', 'intl')],
    'one China': [account('cn', 'cn')],
    'international first': [account('intl', 'intl'), account('cn', 'cn')],
    'China first': [account('cn', 'cn'), account('intl', 'intl')],
    'no region': [account('bare')],
  }

  it.each(SITES)(
    'for $domestic / $international',
    async (domestic, _international, chinaHosts, intlHosts) => {
    for (const [shape, accounts] of Object.entries(SHAPES)) {
      sent.length = 0
      const imported = readImportedSettings({ providers: { [domestic]: accounts } })
      if (!imported) throw new Error(`${shape}: backup rejected`)
      const merged = mergeImportedSettings(CURRENT, imported)

      for (const [providerId, entries] of Object.entries(merged.providers)) {
        const def = getProvider(providerId)
        if (!def) throw new Error(`${shape}: unknown provider ${providerId}`)
        for (const cfg of entries) void await fetchUsage(def, cfg, 'en-US')
      }

      for (const cfg of accounts) {
        const isInternational = cfg.regionId === 'intl'
        const hosts = new Set(sent.filter((r) => r.key.includes(cfg.apiKey)).map((r) => r.host))
        // The account was asked about, and only on its own site's hosts
        expect(hosts.size, `${shape}: ${cfg.label}`).toBeGreaterThan(0)
        for (const host of hosts) {
          expect(isInternational ? intlHosts : chinaHosts, `${shape}: ${cfg.label} → ${host}`).toContain(host)
        }
      }
    }
  })

  it.each(SITES)(
    'for $domestic loaded from each kind of stored document',
    async (domestic, _international, chinaHosts, intlHosts) => {
      const documents: Array<[name: string, store: (text: string) => void]> = [
        // The plaintext document, and the one the browser build reads
        ['v2', (text) => localStorage.setItem('coding-usage.settings.v2', text)],
        // The encrypted document desktop installs use (read only under a bridge)
        ['v3', (text) => localStorage.setItem(KEY_V3, text)],
        ['v1', (text) => localStorage.setItem('coding-usage.settings.v1', text)],
      ]
      for (const [document, store] of documents) {
        for (const [shape, accounts] of Object.entries(SHAPES)) {
          vi.stubGlobal('localStorage', mapBackedStorage())
          vi.stubGlobal('window', { desktopBridge: {} })
          sent.length = 0
          store(JSON.stringify({ providers: { [domestic]: accounts } }))

          const { settings } = loadSettingsDetailed()
          for (const [providerId, entries] of Object.entries(settings.providers)) {
            const def = getProvider(providerId)
            if (!def) throw new Error(`${document}/${shape}: unknown provider ${providerId}`)
            for (const cfg of entries) void await fetchUsage(def, cfg, 'en-US')
          }

          for (const cfg of accounts) {
            const isInternational = cfg.regionId === 'intl'
            const hosts = new Set(sent.filter((r) => r.key.includes(cfg.apiKey)).map((r) => r.host))
            expect(hosts.size, `${document}/${shape}: ${cfg.label}`).toBeGreaterThan(0)
            for (const host of hosts) {
              expect(isInternational ? intlHosts : chinaHosts, `${document}/${shape}: ${cfg.label} → ${host}`).toContain(host)
            }
          }
        }
      }
    },
  )
})

/** The whole localStorage surface the settings loader needs. */
function mapBackedStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
    key: () => null,
  } as Storage
}
