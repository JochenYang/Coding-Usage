import type { IntegrationsSettings, ProviderConfig, Settings } from '@/types'
import type { AccountSnapshot } from './snapshots'
import { SECRET_INTEGRATION_FIELDS } from './storage'

/**
 * The document both export paths write: a plain backup file, or the plaintext
 * sealed inside an encrypted migration package.
 */
export interface BackupPayload {
  app: 'coding-usage'
  exportedAt: string
  settings: Settings
  snapshots: Record<string, AccountSnapshot[]>
}

/**
 * Server base URLs are configuration, not credentials — unless someone pasted
 * `https://user:pass@host` into them. Drop the userinfo and leave the rest of
 * the string byte-for-byte, so importing a stripped export cannot change which
 * server the app talks to.
 */
function stripUrlCredentials(value: string): string {
  const schemeEnd = value.indexOf('://')
  if (schemeEnd < 0) return value
  const rest = value.slice(schemeEnd + 3)
  const at = rest.indexOf('@')
  if (at < 0) return value
  const authorityEnd = rest.search(/[/?#]/)
  // An @ in the path or query is not userinfo
  if (authorityEnd >= 0 && at > authorityEnd) return value
  return value.slice(0, schemeEnd + 3) + rest.slice(at + 1)
}

/**
 * Assembles the backup document.
 *
 * Credentials are stripped unless `withCredentials` is set, which only the
 * encrypted migration package uses: a plain export must never carry an API
 * key, a webhook URL (the URL *is* the credential), a signing secret or
 * basic-auth inside a server URL (AGENTS.md hard rule,
 * docs/ARCHITECTURE.md §4). Chat id / user id stay — they are useless without
 * their token.
 */
export function buildBackupPayload(
  settings: Settings,
  snapshots: Record<string, AccountSnapshot[]>,
  withCredentials = false,
): BackupPayload {
  const providers: Record<string, ProviderConfig[]> = {}
  for (const [pid, entries] of Object.entries(settings.providers)) {
    providers[pid] = withCredentials
      ? entries.map((entry) => ({ ...entry }))
      : entries.map((entry) => ({ ...entry, apiKey: '' }))
  }
  const integrations: IntegrationsSettings = { ...settings.integrations }
  if (!withCredentials) {
    for (const field of SECRET_INTEGRATION_FIELDS) integrations[field] = ''
    integrations.barkServer = stripUrlCredentials(integrations.barkServer)
    integrations.ntfyServer = stripUrlCredentials(integrations.ntfyServer)
  }
  return {
    app: 'coding-usage',
    exportedAt: new Date().toISOString(),
    settings: { ...settings, providers, integrations },
    snapshots,
  }
}
