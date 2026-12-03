/**
 * Failure text for the local-agent scan and the gateway model list, safe to
 * hand to the renderer.
 *
 * The renderer shows these strings in a tooltip next to the usage card, so they
 * must not carry the user's home directory or a credential that happened to be
 * part of the error. Paths and credential-shaped values are masked and what is
 * left is the diagnostic part; over-masking is preferred to leaking, and the
 * result is capped so a giant message cannot push the card around.
 *
 * Pure: an empty input stays empty, so each caller keeps its own fallback text.
 */

/**
 * A Windows drive path, a UNC share, a `~`-rooted path, or one of the POSIX
 * home roots. A path may contain spaces (`C:\Users\John Doe\…`), so a space is
 * kept when what follows it still looks like a path segment — masking only up
 * to the first space used to leave `Doe\.tokscale\usage.db` in the string. The
 * drive letter must not start inside a word, or `https://…` would be masked as
 * a path and take the diagnostic URL with it.
 */
const PATH =
  /(?:(?<![\w])[A-Za-z]:[\\/](?:[^\s"']|\s(?=[\w.~$-]+[\\/]))*|\\\\[\w.-]+\\[^\s"']*|~[\\/](?:[^\s"']|\s(?=[\w.~$-]+[\\/]))*|\/(?:Users|home|root|var|tmp|private|opt|mnt)\/(?:[^\s"']|\s(?=[\w.~$-]+\/))*)/g

/**
 * The value after a credential-ish label, whatever its length: `?token=…`,
 * `api_key=…`, `Authorization: Bearer …`. Length thresholds alone used to let a
 * 32-character key through. Longer alternatives come first so `api_key` is not
 * matched as a bare `key`; a bare `key` is deliberately absent, because in a
 * tokscale diagnostic it usually names a field (`key: providers`) and masking
 * it costs more than it protects.
 */
const LABELLED_SECRET =
  /((?:api[_-]?key|secret[_-]?key|private[_-]?key|pub[_-]?key|access[_-]?token|refresh[_-]?token|session[_-]?id|token|secret|password|passwd|authorization|cookie|auth)\s*[=:]\s*(?:bearer\s+)?)[^\s"'&,;]{6,}/gi

/** Provider keys in their usual `sk-…` shape. */
const SK_KEY = /sk-[A-Za-z0-9_-]{8,}/g

/** Anything else long enough to be a token rather than a word. */
const LONG_TOKEN = /[A-Za-z0-9_-]{40,}/g

const MAX_CHARS = 300

export function sanitizeScanError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  return text
    .replace(PATH, '<path>')
    .replace(LABELLED_SECRET, '$1***')
    .replace(SK_KEY, 'sk-***')
    .replace(LONG_TOKEN, '***')
    .slice(0, MAX_CHARS)
}
