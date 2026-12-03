import type { AlertThresholds, IntegrationsSettings, ProviderConfig, Settings } from '../types'
import { getProvider } from '../providers/registry'
import { resolveThresholds } from './alerts'
import { isAutoRefreshMinutes } from './auto-refresh'
import { KNOWN_CURRENCIES } from './rates'
import { isKnownSubscriptionKey } from './subscription-cards'
import {
  normalizeProviders,
  subscriptionKeyRenamer,
  subscriptionKeysVersionOf,
  SUBSCRIPTION_KEYS_VERSION,
  type ProviderSplit,
} from './storage'

/**
 * Settings-backup import: read a backup document and merge it over the
 * current settings. Pure, so the whole route a backup takes — including the
 * accounts of a backup written before the split-site providers were split —
 * can be tested without mounting the settings page.
 *
 * The document is a JSON file the user picked from disk, so it is untrusted:
 * every field is checked here and an unusable one is read as absent (the
 * merge then keeps the local value) or the malformed account is dropped. The
 * startup load is deliberately more forgiving — a corrupted local document
 * must still open as something — which is why these checks live here rather
 * than in `normalizeProviders`.
 */

/** A backup document after validation. A null field means "absent: keep the current value". */
export interface ImportedSettings {
  providers: Record<string, ProviderConfig[]>
  /** What moving pre-split accounts did; the history import needs its key rename */
  split: ProviderSplit
  autoRefreshMin: number | null
  displayCurrency: string | null
  integrations: IntegrationsSettings | null
  alertThresholds: AlertThresholds | null
  planOrder: string[] | null
  subscriptionOrder: string[] | null
  enabledSubscriptions: string[] | null
}

/**
 * A group the backup carried but that failed validation, so the local value was
 * kept instead. Reported through `readImportedSettings`'s `onSkip` so the UI can
 * say what was left out rather than showing a bare "imported".
 */
export type SkippedGroup =
  | 'integrations'
  | 'alertThresholds'
  | 'autoRefreshMin'
  | 'displayCurrency'
  /** One or more providers whose every account was malformed */
  | 'providers'

/**
 * Upper bounds for values read from a backup. They sit far above anything the
 * app writes itself, so an old or hand-edited backup still imports; what they
 * stop is a malformed or hostile document becoming a bloated settings store.
 */
/** Any single text value: API key, label, region id, webhook URL, token */
const MAX_TEXT_LENGTH = 4096
/** Accounts kept per provider — the add-account flow never needs dozens */
const MAX_ACCOUNTS_PER_PROVIDER = 50
/** Currency entries one account may restrict its display to */
const MAX_DISPLAY_CURRENCIES = 16
/** Characters in a currency code / unit (CNY, credits, …) */
const MAX_CURRENCY_CODE_LENGTH = 16
/** Keys in planOrder / subscriptionOrder / enabledSubscriptions */
const MAX_ORDER_KEYS = 512
/** Currencies in the low-balance threshold map */
const MAX_LOW_BALANCE_CURRENCIES = 16


/** Low-balance map keys: ISO-style currency codes, whatever their case */
const CURRENCY_KEY = /^[A-Za-z]{2,16}$/

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/**
 * A text field of a group that is imported whole. Absent reads as '' (older
 * backups predate some fields); a present value of another type, or over the
 * cap, is null so the caller can reject the group instead of blanking a
 * working local value.
 */
function readText(value: unknown): string | null {
  if (value === undefined) return ''
  return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH ? value : null
}

/**
 * One imported account, rebuilt from the fields the app knows — anything else
 * on the object is dropped. `enabled` and `apiKey` are the account's core, so
 * an entry that lacks either as its own type is not an account: drop it.
 */
function readAccount(raw: unknown): ProviderConfig | null {
  if (!isPlainObject(raw)) return null
  const { enabled, apiKey } = raw
  if (typeof enabled !== 'boolean' || typeof apiKey !== 'string' || apiKey.length > MAX_TEXT_LENGTH) return null
  const account: ProviderConfig = { enabled, apiKey }
  if (typeof raw.regionId === 'string' && raw.regionId.length <= MAX_TEXT_LENGTH) account.regionId = raw.regionId
  if (typeof raw.label === 'string' && raw.label.length <= MAX_TEXT_LENGTH) account.label = raw.label
  if (Array.isArray(raw.displayCurrencies)) {
    const currencies: string[] = []
    for (const value of raw.displayCurrencies) {
      if (currencies.length >= MAX_DISPLAY_CURRENCIES) break
      if (typeof value !== 'string' || value.length > MAX_CURRENCY_CODE_LENGTH) continue
      if (!currencies.includes(value)) currencies.push(value)
    }
    account.displayCurrencies = currencies
  }
  return account
}

/**
 * The providers a backup lists, with each id checked against the registry and
 * every account validated. Returned in the shape `normalizeProviders`
 * produces — pre-split accounts already moved — because that call is what
 * keeps an international account's key off the China host.
 */
function readProviders(raw: Record<string, unknown>): {
  providers: Record<string, ProviderConfig[]>
  split: ProviderSplit
  /** Ids whose every account was malformed, so the local list was kept */
  dropped: string[]
} {
  // An unknown id (including prototype keys like `__proto__`, which no
  // provider uses) cannot be routed by this build, and copying it into a
  // plain object could rewrite its prototype: drop it before that happens.
  const known: Record<string, unknown> = {}
  for (const [id, value] of Object.entries(raw)) {
    if (!getProvider(id)) continue
    // Neither a list nor the pre-split single-object form: not an empty
    // account list, so leave the provider out and keep the local accounts.
    if (!Array.isArray(value) && !isPlainObject(value)) continue
    known[id] = value
  }
  const { providers: normalized, split } = normalizeProviders(known)
  const providers: Record<string, ProviderConfig[]> = {}
  const dropped: string[] = []
  for (const [id, entries] of Object.entries(normalized)) {
    const accounts: ProviderConfig[] = []
    for (const entry of entries) {
      if (accounts.length >= MAX_ACCOUNTS_PER_PROVIDER) break
      const account = readAccount(entry)
      if (account) accounts.push(account)
    }
    // Every account the backup listed here was malformed: leave the provider
    // out so the merge keeps the local list. A list that is empty after the
    // split still counts, so an export can say "this provider has none".
    if (entries.length > 0 && accounts.length === 0) {
      dropped.push(id)
      continue
    }
    providers[id] = accounts
  }
  return { providers, split, dropped }
}

/** Every text field of `integrations`; a new field fails to compile until it is listed here. */
type IntegrationTextField = Exclude<keyof IntegrationsSettings, 'alertPush' | 'wecomWebhook'>
const INTEGRATION_TEXT_FIELDS: Record<IntegrationTextField, true> = {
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

/**
 * Imported integrations, or null to keep the local ones. The group replaces
 * the local one wholesale, so a field that is present but unusable rejects
 * the whole group — a per-field '' fallback would blank a working webhook
 * over one bad value. `wecomWebhook` stays the sentinel: absent means the
 * document carries no integrations record at all.
 */
function readIntegrations(raw: unknown): IntegrationsSettings | null {
  if (!isPlainObject(raw)) return null
  const { alertPush, wecomWebhook } = raw
  if (typeof wecomWebhook !== 'string' || wecomWebhook.length > MAX_TEXT_LENGTH) return null
  if (alertPush !== undefined && typeof alertPush !== 'boolean') return null
  const texts = {} as Record<IntegrationTextField, string>
  for (const field of Object.keys(INTEGRATION_TEXT_FIELDS) as IntegrationTextField[]) {
    const text = readText(raw[field])
    if (text === null) return null
    texts[field] = text
  }
  return { alertPush: alertPush === true, wecomWebhook, ...texts }
}

/**
 * Imported thresholds, or null to keep the local ones. `resolveThresholds`
 * fills absent fields from the factory defaults, so a wrong-shaped value that
 * reached it would replace the local thresholds with those defaults; a field
 * of the wrong type therefore rejects the whole group. Numbers outside the
 * editor's range still pass — `resolveThresholds` clamps them, exactly as it
 * does for the startup load.
 */
function readThresholds(raw: unknown): AlertThresholds | null {
  if (!isPlainObject(raw)) return null
  const { resetSoonMin, highUsagePct, lowBalance } = raw
  if (resetSoonMin !== undefined && !isFiniteNumber(resetSoonMin)) return null
  if (highUsagePct !== undefined && !isFiniteNumber(highUsagePct)) return null
  if (lowBalance !== undefined) {
    if (!isPlainObject(lowBalance)) return null
    const entries = Object.entries(lowBalance)
    if (entries.length > MAX_LOW_BALANCE_CURRENCIES) return null
    for (const [currency, amount] of entries) {
      // The key reaches the threshold map uppercased, so it must be code-like
      if (!CURRENCY_KEY.test(currency)) return null
      if (!isFiniteNumber(amount) || amount < 0) return null
    }
  }
  return resolveThresholds(raw)
}

/**
 * Keys of an order / selection list, deduplicated and capped; null when the
 * field is absent. Empty or oversized strings are not keys and are dropped.
 * Whether a key names something this build renders is the caller's call.
 */
function readKeyList(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null
  const keys: string[] = []
  for (const value of raw) {
    if (keys.length >= MAX_ORDER_KEYS) break
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_TEXT_LENGTH) continue
    if (!keys.includes(value)) keys.push(value)
  }
  return keys
}

/**
 * Validate a raw settings payload. Returns null when the providers record is
 * missing or malformed, so there is nothing to import; every other field
 * degrades to "absent" instead of failing the import, because a backup with
 * one bad field is still worth restoring the rest of.
 *
 * The providers go through the same entry point as the startup load, which
 * is what moves the accounts of a backup taken before the split-site
 * providers were split. Skipping that here would hand an international
 * account's key to the China host, and saving the account would make it
 * permanent. The other fields follow the startup rules too, but they carry
 * no account routing, so they are read in place.
 */
export function readImportedSettings(
  raw: unknown,
  onSkip?: (group: SkippedGroup) => void,
): ImportedSettings | null {
  if (!isPlainObject(raw)) return null
  if (!isPlainObject(raw.providers)) return null

  const { providers, split, dropped } = readProviders(raw.providers)
  // A backup taken before the Antigravity cards were split holds `antigravity`
  // as the IDE card; one taken since holds it as the app card. The document's
  // own key-set version tells them apart. Renaming comes before the filter on
  // purpose: both keys are valid now, so the filter alone would pass the old
  // key through as the app card.
  const renameKeys = subscriptionKeyRenamer(raw)
  const planOrder = readKeyList(raw.planOrder)
  const subscriptionOrder = readKeyList(raw.subscriptionOrder)
  const enabledSubscriptions = readKeyList(raw.enabledSubscriptions)
  const autoRefreshMin = isAutoRefreshMinutes(raw.autoRefreshMin) ? raw.autoRefreshMin : null
  const displayCurrency =
    typeof raw.displayCurrency === 'string' && KNOWN_CURRENCIES.includes(raw.displayCurrency)
      ? raw.displayCurrency
      : null
  const integrations = readIntegrations(raw.integrations)
  const alertThresholds = readThresholds(raw.alertThresholds)
  // Present in the document but rejected: the local value stays, so say so
  // instead of letting the import look complete.
  if (dropped.length > 0) onSkip?.('providers')
  if (raw.integrations !== undefined && integrations === null) onSkip?.('integrations')
  if (raw.alertThresholds !== undefined && alertThresholds === null) onSkip?.('alertThresholds')
  if (raw.autoRefreshMin !== undefined && autoRefreshMin === null) onSkip?.('autoRefreshMin')
  if (raw.displayCurrency !== undefined && displayCurrency === null) onSkip?.('displayCurrency')
  return {
    providers,
    split,
    autoRefreshMin,
    displayCurrency,
    integrations,
    alertThresholds,
    // null (absent) rather than [] so an older export keeps the local order
    planOrder,
    // Unknown keys are dropped here as well: a backup from a newer build lists
    // cards this build has no registry entry for, and keeping them would only
    // store an order nothing can show.
    subscriptionOrder: subscriptionOrder && renameKeys(subscriptionOrder).filter(isKnownSubscriptionKey),
    enabledSubscriptions: enabledSubscriptions && renameKeys(enabledSubscriptions).filter(isKnownSubscriptionKey),
  }
}

/**
 * Lay an imported backup over the current settings. Imported fields win;
 * absent scalars keep theirs. A provider listed in the backup replaces the
 * local list wholesale — accounts are not interleaved — while a provider the
 * backup does not mention is left alone.
 */
export function mergeImportedSettings(current: Settings, imported: ImportedSettings): Settings {
  return {
    providers: { ...current.providers, ...imported.providers },
    autoRefreshMin: imported.autoRefreshMin ?? current.autoRefreshMin,
    displayCurrency: imported.displayCurrency ?? current.displayCurrency,
    usageDisplayMode: current.usageDisplayMode,
    desktopIsland: current.desktopIsland,
    uiSounds: current.uiSounds,
    integrations: imported.integrations ?? current.integrations,
    alertThresholds: imported.alertThresholds ?? current.alertThresholds,
    // An export made before the order existed carries no list; keeping null
    // distinct from [] is what lets it leave the local order alone.
    planOrder: imported.planOrder && imported.planOrder.length > 0 ? imported.planOrder : current.planOrder,
    subscriptionOrder:
      imported.subscriptionOrder && imported.subscriptionOrder.length > 0
        ? imported.subscriptionOrder
        : current.subscriptionOrder,
    // null (absent) keeps the local selection; an explicitly empty list is
    // also treated as "keep" because every other list field behaves that way
    // and a fresh install's export must not wipe a configured machine.
    enabledSubscriptions:
      imported.enabledSubscriptions && imported.enabledSubscriptions.length > 0
        ? imported.enabledSubscriptions
        : current.enabledSubscriptions,
    // The backup's keys are already renamed to the current set above, so the
    // merged document belongs to the current version — never lower, whatever
    // the current document said, and never the backup's, which may predate it.
    // Read through subscriptionKeysVersionOf on purpose: a current document
    // built without the field must not turn Math.max into NaN, which JSON
    // would store as null and the next load would read as "pre-split".
    subscriptionKeysVersion: Math.max(subscriptionKeysVersionOf(current), SUBSCRIPTION_KEYS_VERSION),
  }
}
