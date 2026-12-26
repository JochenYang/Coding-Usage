import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { summarizeScan } from '@/lib/agent-usage'
import { nexonHomes, readNexonUsage } from './nexon-usage'

/**
 * Nexon's reader has contracts worth pinning down, because none of them can be
 * re-derived from the dashboard once they are wrong:
 *
 * 1. A call counts once — the live conversation wins over its copy in the trash,
 *    and the same conversation under `sessions/` and `trash/` is one row.
 * 2. Counters are taken as Nexon wrote them: the whole prompt is input (cache
 *    reads reported beside it, not added on top), and `completionTokens` already
 *    contains the reasoning.
 * 3. A legacy call (written before Nexon recorded `model`/`providerId`) is
 *    attributed by its day's record in Nexon's own usage cache; a call no record
 *    names carries `?` in its model label, so the provider never names a channel
 *    no record names — and the model filter does not turn the guess into a model.
 * 4. Every home is read: named profiles keep their own sessions, and the trash
 *    of a deleted conversation is still usage until it is emptied.
 *
 * The aggregation assertions go through `summarizeScan` because that is the only
 * consumer of the payload shape.
 */

let dir = ''

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'coding-usage-nexon-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

/** Local calendar day of an epoch-ms moment, as the reader buckets it */
function day(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => `${n}`.padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A moment earlier today, so "today" assertions do not depend on the clock */
function todayNoon(): number {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  return d.getTime()
}

interface CallArgs {
  at: number
  prompt: number
  completion: number
  cached?: number
  reasoning?: number
  model?: string
  providerId?: string
  answerStartMs?: number
  answerEndMs?: number
}

/** One journal line: Nexon writes `at` in epoch seconds */
function callLine(args: CallArgs): string {
  return JSON.stringify({
    type: 'model_call',
    at: args.at / 1000,
    ...(args.model ? { model: args.model } : {}),
    ...(args.providerId ? { providerId: args.providerId } : {}),
    usage: {
      promptTokens: args.prompt,
      completionTokens: args.completion,
      cachedPromptTokens: args.cached ?? 0,
      ...(args.reasoning ? { reasoningTokens: args.reasoning } : {}),
    },
    durationMs: 1000,
    toolCalls: 0,
    answerStartMs: args.answerStartMs ?? null,
    answerEndMs: args.answerEndMs ?? null,
  })
}

/** Write one conversation folder (`sessions/` or `trash/`) with its journal and record */
async function conversation(
  home: string,
  id: string,
  calls: string[],
  opts: { trash?: boolean; info?: Record<string, unknown> } = {},
): Promise<void> {
  const base = join(home, opts.trash ? 'trash' : 'sessions', id)
  await mkdir(join(base, 'log'), { recursive: true })
  await writeFile(join(base, 'log', 'journal.jsonl'), calls.join('\n') + '\n', 'utf8')
  if (opts.info) await writeFile(join(base, 'info.json'), JSON.stringify(opts.info), 'utf8')
}

/** Write Nexon's own usage cache */
async function usageCache(home: string, sessions: Record<string, unknown>): Promise<void> {
  await writeFile(join(home, 'usage-cache.json'), JSON.stringify({ version: 1, sessions }), 'utf8')
}

/** A Nexon home: the platform home directory holding `.nexon` */
async function nexonHome(): Promise<string> {
  const home = join(dir, '.nexon')
  await mkdir(home, { recursive: true })
  return home
}

type Payload = {
  contributions: Array<{
    date: string
    totals: { tokens: number; cost: number; messages: number }
    tokenBreakdown: { input: number; output: number; cacheRead: number; cacheWrite: number }
    activeTimeMs: number
    clients: Array<{
      client: string
      modelId: string
      providerId?: string
      messages: number
      tokens: { input: number; output: number; cacheRead: number; cacheWrite: number }
    }>
  }>
}

const env = {} as NodeJS.ProcessEnv

describe('readNexonUsage', () => {
  it('returns null when Nexon never ran on the machine', async () => {
    expect(await readNexonUsage(dir, env)).toBeNull()
  })

  it('reads a conversation with the counters Nexon recorded', async () => {
    const home = await nexonHome()
    await conversation(home, 'mx1-0001', [
      callLine({ at: todayNoon(), prompt: 1000, completion: 100, cached: 800, reasoning: 40, model: 'auto/deepseek-v4.1-flash', providerId: 'gateway-1' }),
      callLine({ at: todayNoon() + 60_000, prompt: 2000, completion: 200, cached: 1500, model: 'auto/deepseek-v4.1-flash', providerId: 'gateway-1' }),
    ])

    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload).not.toBeNull()
    expect(payload.contributions).toHaveLength(1)
    const dayRow = payload.contributions[0]!
    expect(dayRow.date).toBe(day(todayNoon()))
    // The prompt is the whole request: fresh input = 3000 − 2300 cache reads,
    // reported beside them so the four parts sum to the request once
    expect(dayRow.tokenBreakdown).toMatchObject({ input: 700, output: 300, cacheRead: 2300, cacheWrite: 0 })
    // completionTokens already contains the reasoning: 300, not 300 + 40
    expect(dayRow.totals.tokens).toBe(3300)
    expect(dayRow.totals.messages).toBe(2)
    // The routing prefix names no channel, so the recorded provider wins and the
    // prefix stays out of the model id
    expect(dayRow.clients).toHaveLength(1)
    expect(dayRow.clients[0]).toMatchObject({ client: 'nexon', modelId: 'deepseek-v4.1-flash', providerId: 'gateway-1', messages: 2 })

    // And the payload survives the renderer's aggregation unchanged
    const vm = summarizeScan({ daily: payload })
    const row = vm.clients.find((c) => c.client === 'nexon')!
    expect(row.exists).toBe(true)
    expect(row.today.tokens).toBe(3300)
    expect(row.today.messages).toBe(2)
    expect(row.models.map((m) => m.model)).toEqual(['deepseek-v4.1-flash'])
    expect(vm.other).toBeNull()
  })

  it('takes the answer window as the active time and nothing before the first token', async () => {
    const home = await nexonHome()
    await conversation(home, 'mx1-0002', [
      callLine({ at: todayNoon(), prompt: 10, completion: 1, model: 'm', answerStartMs: 2000, answerEndMs: 5000 }),
      callLine({ at: todayNoon() + 60_000, prompt: 10, completion: 1, model: 'm', answerStartMs: 1000, answerEndMs: 1500 }),
      // A call without timing (legacy, or one that wrote no answer) adds none
      callLine({ at: todayNoon() + 120_000, prompt: 10, completion: 1, model: 'm' }),
    ])
    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload.contributions[0]!.activeTimeMs).toBe(3500)
  })

  it('reads a deleted conversation under the trash folder name Nexon gives it', async () => {
    // Nexon moves a deleted conversation to `trash/<id>-<hex>-<hex>` (and keeps
    // a sub-folder named after the session inside it, which is not a second one).
    const home = await nexonHome()
    const nested = join(home, 'trash', 'mx9-0001-abcdef-123456', 'mx9-0001', 'log')
    await mkdir(nested, { recursive: true })
    await writeFile(join(nested, 'journal.jsonl'), callLine({ at: todayNoon(), prompt: 9000, completion: 900, model: 'm' }) + '\n', 'utf8')
    await conversation(home, 'mx9-0001-abcdef-123456', [
      callLine({ at: todayNoon(), prompt: 500, completion: 50, model: 'm' }),
    ], { trash: true })
    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload.contributions[0]!.totals).toMatchObject({ tokens: 550, messages: 1 })
  })

  it('reads a deleted conversation from the trash alone', async () => {
    const home = await nexonHome()
    const trash = join(home, 'trash', 'mx2-bbbb-123456-000000')
    await mkdir(join(trash, 'log'), { recursive: true })
    await writeFile(join(trash, 'log', 'journal.jsonl'), callLine({ at: todayNoon(), prompt: 70, completion: 7, model: 'm' }) + '\n', 'utf8')
    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload.contributions[0]!.totals).toMatchObject({ tokens: 77, messages: 1 })
  })

  it('attributes a legacy call by its day in Nexon\'s usage cache', async () => {
    const home = await nexonHome()
    const at = todayNoon()
    // Legacy: no model, no provider (Nexon before v1.0.x wrote neither)
    await conversation(home, 'mx3-cccc', [
      callLine({ at, prompt: 300, completion: 30 }),
      callLine({ at: at + 1000, prompt: 300, completion: 30 }),
    ], { info: { model: 'auto/hy4.1-flash', provider_id: 'later-provider' } })
    // The cache scanned after both calls and knows the real channel
    await usageCache(home, {
      'mx3-cccc': {
        dayModels: {
          [day(at)]: {
            'auto/deepseek-v4.1-flash': { calls: 2, inputTokens: 600, cachedTokens: 0, outputTokens: 60, providerId: 'cached-provider' },
          },
        },
      },
    })
    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload.contributions[0]!.clients).toEqual([
      expect.objectContaining({ modelId: 'deepseek-v4.1-flash', providerId: 'cached-provider', messages: 2 }),
    ])
  })

  it('falls back to the conversation record, and marks what no record names', async () => {
    const home = await nexonHome()
    const at = todayNoon()
    // 3 legacy calls, the cache remembers the first 2 on a channel
    await conversation(home, 'mx4-dddd', [
      callLine({ at, prompt: 1, completion: 1 }),
      callLine({ at: at + 1, prompt: 1, completion: 1 }),
      callLine({ at: at + 2, prompt: 1, completion: 1 }),
    ], { info: { model: 'MiniMax-M4', provider_id: 'plan-provider' } })
    await usageCache(home, {
      'mx4-dddd': {
        dayModels: {
          [day(at)]: { 'MiniMax-M4': { calls: 2, inputTokens: 2, cachedTokens: 0, outputTokens: 2, providerId: 'cached-provider' } },
        },
      },
    })
    // A conversation with no record at all
    await conversation(home, 'mx5-eeee', [callLine({ at, prompt: 10, completion: 1 })])

    const payload = (await readNexonUsage(dir, env)) as Payload
    const dayRow = payload.contributions[0]!
    const rows = dayRow.clients.map((c) => `${c.providerId ?? ''}|${c.modelId}|${c.messages}`).sort()
    expect(rows).toEqual([
      // the two calls the cache covered
      'cached-provider|MiniMax-M4|2',
      // the one it did not: the record's model, and the only channel a record
      // names for this conversation is the one the record kept — trusted, as a
      // session's own channel outlives a switch the record does not show
      'plan-provider|MiniMax-M4|1',
      // nothing at all recorded
      '|default ?|1',
    ])
    // Totals stay exact either way (three 2-token calls + one 11-token call)
    expect(dayRow.totals).toMatchObject({ tokens: 17, messages: 4 })
    // The provider distribution lists the channels a record names, and nothing
    // for the call no record names (no invented vendor, no invented price)
    const vm = summarizeScan({ daily: payload })
    expect(vm.monthCostByProvider.map((p) => `${p.label}:${p.tokens}`).sort()).toEqual([
      'Cached Provider:4',
      'Plan Provider:2',
    ])
  })

  it('counts sub-agent runs from their own reports', async () => {
    const home = await nexonHome()
    const at = todayNoon()
    await conversation(home, 'mx7-0000', [
      callLine({ at, prompt: 100, completion: 10, model: 'auto/hy4flash-free', providerId: 'gw' }),
    ])
    // A delegated run bills its own whole prompts; its report is the only record
    const run = join(home, 'sessions', 'mx7-0000', 'subagents', 'a1b2c3', 'log')
    await mkdir(run, { recursive: true })
    await writeFile(
      join(run, 'result.md'),
      [
        '# Sub-agent report',
        '- session: a1b2c3',
        '- status: done',
        `- started: ${new Date(at + 60_000).toISOString()}`,
        '- model: auto/hy4flash-free',
        '- turns: 5   tokens: 900/90',
        '- workdir: D:\\repo',
      ].join('\n'),
      'utf8',
    )
    // A run whose report says nothing does not count
    const empty = join(home, 'sessions', 'mx7-0000', 'subagents', 'd4e5f6', 'log')
    await mkdir(empty, { recursive: true })
    await writeFile(join(empty, 'result.md'), '# Sub-agent report\n- session: d4e5f6\n', 'utf8')

    const payload = (await readNexonUsage(dir, env)) as Payload
    const dayRow = payload.contributions[0]!
    expect(dayRow.totals).toMatchObject({ tokens: 100 + 10 + 900 + 90, messages: 1 + 5 })
    const rows = dayRow.clients.map((c) => `${c.providerId ?? ''}|${c.modelId}|${c.messages}`).sort()
    expect(rows).toEqual(['gw|hy4flash-free|1', '|hy4flash-free ?|5'])
  })

  it('keeps an unattributed call out of the model filter', async () => {
    const home = await nexonHome()
    await conversation(home, 'mx6-ffff', [callLine({ at: todayNoon(), prompt: 10, completion: 1 })])
    const payload = (await readNexonUsage(dir, env)) as Payload
    const vm = summarizeScan({ daily: payload })
    const row = vm.clients.find((c) => c.client === 'nexon')!
    expect(row.models.map((m) => m.model)).toEqual(['default ?'])
  })

  it('reads every named profile beside the default home', async () => {
    const home = await nexonHome()
    await conversation(home, 'mx7-0001', [callLine({ at: todayNoon(), prompt: 10, completion: 1, model: 'm' })])
    const profile = join(home, 'profiles', 'test')
    await mkdir(profile, { recursive: true })
    await conversation(profile, 'mx7-0002', [callLine({ at: todayNoon(), prompt: 20, completion: 2, model: 'm' })])
    expect(await nexonHomes(dir, env)).toEqual([home, profile])
    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload.contributions[0]!.totals).toMatchObject({ tokens: 33, messages: 2 })
  })

  it('honours NEXON_HOME over the default home', async () => {
    // The default home holds one call; the custom home holds another. Only the
    // custom home is read, exactly as Nexon itself resolves it.
    const home = await nexonHome()
    await conversation(home, 'mx8-0001', [callLine({ at: todayNoon(), prompt: 10, completion: 1, model: 'm' })])
    const custom = join(dir, 'custom-home')
    await mkdir(custom, { recursive: true })
    await conversation(custom, 'mx8-0002', [callLine({ at: todayNoon(), prompt: 300, completion: 30, model: 'm' })])
    const payload = (await readNexonUsage(dir, { NEXON_HOME: custom } as NodeJS.ProcessEnv)) as Payload
    expect(payload.contributions[0]!.totals).toMatchObject({ tokens: 330, messages: 1 })
  })

  it('survives a torn trailing line and unparsable garbage', async () => {
    const home = await nexonHome()
    const base = join(home, 'sessions', 'mx9-0003', 'log')
    await mkdir(base, { recursive: true })
    await writeFile(
      join(base, 'journal.jsonl'),
      [callLine({ at: todayNoon(), prompt: 10, completion: 1, model: 'm' }), 'not json', '{"type":"model_call","at":'].join('\n'),
      'utf8',
    )
    const payload = (await readNexonUsage(dir, env)) as Payload
    expect(payload.contributions[0]!.totals).toMatchObject({ tokens: 11, messages: 1 })
  })
})
