import type { ReactNode } from 'react'
import {
  Amp,
  Antigravity,
  Claude,
  CodeBuddy,
  Codex,
  Copilot,
  DeepSeek,
  Gemini,
  Kiro,
  Kimi,
  Minimax,
  OpenCode,
  Pi,
  Qoder,
  Qwen,
  Trae,
  XiaomiMiMo,
} from '@/components/logos/lobehub-icons'
import type { AgentClientId } from '@/lib/agent-usage'
import { AGENT_LABELS } from '@/lib/agent-labels'
import { cn } from '@/lib/cn'
import workbuddyLogo from '@/components/logos/workbuddy.png'
import zcodeLogo from '@/components/logos/zcode.png'
import cindyLogo from '@/components/logos/cindy.png'
import nexonLogo from '@/components/logos/nexon.png'

/**
 * Brand marks of the local agents (tokscale clients), shared by every overview
 * surface that lists agents — the usage table, the account usage card — so an
 * agent looks the same wherever it appears. Their names live in
 * lib/agent-labels, next to the scan summary that also labels slices with them.
 */

/**
 * Bundled brand marks from @lobehub/icons (same icon set as the provider
 * logos). Partial on purpose: brands without a recognizable mark (Cline,
 * RooCode, Zed, …) degrade to the letter tile at render time. OpenCode ships
 * no .Color variant — its .Avatar tile fills the slot.
 *
 * Each entry renders at a given pixel size instead of being a fixed element:
 * the icons apply their size themselves (`.Color` in the svg's width/height
 * attributes, `.Avatar` in an inline style), so CSS on the wrapper cannot
 * scale them — the mark has to be told how big the box is.
 */
export const AGENT_ICONS: Partial<Record<AgentClientId, (size: number) => ReactNode>> = {
  codex: (size) => <Codex.Color size={size} />,
  claude: (size) => <Claude.Color size={size} />,
  kimi: (size) => <Kimi.Color size={size} />,
  opencode: (size) => <OpenCode.Avatar size={size} />,
  gemini: (size) => <Gemini.Color size={size} />,
  qwen: (size) => <Qwen.Color size={size} />,
  copilot: (size) => <Copilot.Color size={size} />,
  trae: (size) => <Trae.Color size={size} />,
  codebuddy: (size) => <CodeBuddy.Color size={size} />,
  qoder: (size) => <Qoder.Color size={size} />,
  // Both Qoder builds share the brand mark; the row label tells them apart
  'qoder-global': (size) => <Qoder.Color size={size} />,
  kiro: (size) => <Kiro.Color size={size} />,
  amp: (size) => <Amp.Color size={size} />,
  dsh: (size) => <DeepSeek.Color size={size} />,
  // WorkBuddy has no bundled brand mark; use the app's own icon (from its
  // install dir, committed at 1024px). The PNGs are sized with an inline style,
  // not width/height attributes: Tailwind's preflight sets `img { height: auto }`,
  // which beats a presentational attribute and would let a non-square logo
  // drift off the box.
  workbuddy: (size) => <img src={workbuddyLogo} style={{ width: size, height: size }} className="rounded" alt="" />,
  // Same story for ZCode: lobehub carries no mark, bundle the install-dir icon
  zcode: (size) => <img src={zcodeLogo} style={{ width: size, height: size }} className="rounded" alt="" />,
  // Cindy's app icon (from its install dir, committed at 512px): lobehub has
  // no mark for it either. Both builds share the product mark — they are one
  // application, told apart by the row label.
  cindy: (size) => <img src={cindyLogo} style={{ width: size, height: size }} className="rounded" alt="" />,
  'cindy-global': (size) => <img src={cindyLogo} style={{ width: size, height: size }} className="rounded" alt="" />,
  // Nexon's app icon (the product's own `nexon-app-icon.svg`, rendered at 128px)
  nexon: (size) => <img src={nexonLogo} style={{ width: size, height: size }} className="rounded" alt="" />,
  // XiaomiMiMo ships no Color variant — its Avatar tile fills the slot
  micode: (size) => <XiaomiMiMo.Avatar size={size} />,
  // Pi Agent's mark is a black glyph with no Color variant either
  pi: (size) => <Pi.Avatar size={size} />,
  mcode: (size) => <Minimax.Color size={size} />,
  'antigravity-ide': (size) => <Antigravity.Color size={size} />,
  antigravity: (size) => <Antigravity.Color size={size} />,
  'antigravity-cli': (size) => <Antigravity.Color size={size} />,
}

/**
 * An agent's mark filling a `size` px box, or the first letter of its name when
 * the brand has none. A brand mark brings its own shape (colour, tile or app
 * icon), so it gets no background of its own; the letter fallback keeps the
 * muted tile, because a bare letter is not a logo.
 * `kimi` is passed `invert` because its mark is a blue K with a white dot and
 * no tile of its own; flipping it on the light theme yields the black K with an
 * orange dot the app shows (same idea as `logoDarkInvert` marks).
 */
export function agentMark(client: AgentClientId, invertKimi: boolean, size: number, className?: string): ReactNode {
  const mark = AGENT_ICONS[client]
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-lg',
        mark ? undefined : 'bg-muted text-[11px] font-semibold text-muted-foreground',
        client === 'kimi' && invertKimi && '[&>svg]:invert',
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {mark ? mark(size) : AGENT_LABELS[client][0]}
    </span>
  )
}
