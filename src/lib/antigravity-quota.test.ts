import { describe, expect, it } from 'vitest'
import { zhCN } from '../i18n/dict.zh-CN'
import {
  antigravityBucketLabel,
  antigravityCardSpan,
  antigravityGroupLabel,
  narrowAntigravityQuota,
  summarizeAntigravityQuota,
} from './antigravity-quota'

/**
 * Regression: the quota summary reports REMAINING fractions and omits
 * `remainingFraction` once a pool is used up. Reading an omitted value as "no
 * data" dropped that bucket — an exhausted pool disappeared from the card
 * instead of showing 0%.
 */
function payload(groups: unknown[]): unknown {
  return { available: true, body: JSON.stringify({ groups }) }
}

describe('summarizeAntigravityQuota', () => {
  it('maps the Gemini and third-party pools with their windows', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.5, resetTime: '2026-11-04T01:47:35Z' },
            { bucketId: 'gemini-5h', window: '5h', remainingFraction: 1 },
          ],
        },
        {
          displayName: 'Claude and GPT models',
          buckets: [{ bucketId: '3p-weekly', window: 'weekly', remainingFraction: 0.25 }],
        },
      ]),
    )

    expect(vm.available).toBe(true)
    expect(vm.groups.map((g) => g.id)).toEqual(['gemini', 'thirdParty'])
    expect(vm.groups[0].buckets.map((b) => [b.window, b.remainingPct])).toEqual([
      ['weekly', 50],
      ['fiveHour', 100],
    ])
    expect(vm.groups[1].buckets[0].remainingPct).toBe(25)
  })

  it('reads an omitted remainingFraction as an exhausted pool', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', resetTime: '2026-11-04T01:47:35Z' },
            { bucketId: 'gemini-5h', window: '5h', remainingFraction: 0.5 },
          ],
        },
      ]),
    )

    expect(vm.available).toBe(true)
    expect(vm.groups[0].buckets[0].remainingPct).toBe(0)
    expect(vm.groups[0].buckets).toHaveLength(2)
  })

  it('drops a bucket the plan does not grant: flagged, and with no fraction to show', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.4 },
            { bucketId: 'gemini-5h', window: '5h', disabled: true },
          ],
        },
      ]),
    )

    expect(vm.groups[0].buckets.map((b) => b.id)).toEqual(['gemini-weekly'])
  })

  it('keeps a bucket the service switched off while the weekly limit is used up', () => {
    // Seen live: with the weekly pool at 0 the 5-hour bucket arrives flagged
    // `disabled` ("the 5-hour limit does not currently apply") and still at
    // 97% — and Antigravity's own panel shows the row. So does the card.
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', resetTime: '2026-12-25T04:58:35Z', description: 'You have hit your weekly limit.' },
            {
              bucketId: 'gemini-5h',
              window: '5h',
              resetTime: '2026-12-21T15:42:29Z',
              description: 'You have hit your weekly limit, the 5-hour limit does not currently apply.',
              remainingFraction: 0.96987826,
              disabled: true,
            },
          ],
        },
      ]),
    )
    expect(vm.groups[0].buckets.map((b) => [b.id, b.window, b.remainingPct])).toEqual([
      ['gemini-weekly', 'weekly', 0],
      ['gemini-5h', 'fiveHour', 96.987826],
    ])
  })

  it('judges a group by the buckets it will show: a disabled bucket with a fraction still counts', () => {
    // Every tier of a model group flagged disabled with a fraction: the rows
    // are shown, so the group is still the per-model group and folds
    const allDisabled = {
      displayName: 'All Models',
      buckets: [
        { bucketId: 'gemini-4-carbon-high', displayName: 'Gemini 4 Carbon (High)', remainingFraction: 0.7, disabled: true },
        { bucketId: 'gemini-4-carbon-low', displayName: 'Gemini 4 Carbon (Low)', remainingFraction: 0.4, disabled: true },
      ],
    }
    const [modelsGroup] = summarizeAntigravityQuota(payload([allDisabled])).groups
    expect(modelsGroup.id).toBe('models')
    expect(modelsGroup.buckets.map((b) => [b.model, b.remainingPct])).toEqual([['Gemini 4 Carbon', 40]])

    // A disabled-with-fraction window bucket on its own still routes its pool
    const [windowGroup] = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.3, disabled: true }],
        },
      ]),
    ).groups
    expect(windowGroup.id).toBe('gemini')
  })

  it('accepts the legacy response envelope', () => {
    const body = JSON.stringify({
      response: { groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.7 }] }] },
    })
    const vm = summarizeAntigravityQuota({ available: true, body })
    expect(vm.available).toBe(true)
    expect(vm.groups[0].buckets[0].remainingPct).toBe(70)
  })

  it('reports an empty summary instead of rendering a bare frame', () => {
    const vm = summarizeAntigravityQuota(payload([]))
    expect(vm.available).toBe(false)
    expect(vm.reason).toBe('no-buckets')
  })
})

describe('install state', () => {
  const groups = [
    { displayName: 'Gemini Models', buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 1 }] },
  ]

  it('is carried with a reading, whatever the verdict was', () => {
    const reading = { available: true, body: JSON.stringify({ groups }) }
    expect(summarizeAntigravityQuota({ ...reading, installed: false }).installed).toBe(false)
    expect(summarizeAntigravityQuota({ ...reading, installed: true }).installed).toBe(true)
    expect(
      summarizeAntigravityQuota({ available: false, reason: 'no-credentials', installed: false }).installed,
    ).toBe(false)
  })

  it('stays unknown when the probe said nothing, or said something else', () => {
    // A stored snapshot carries no install state, and junk must never be read
    // as "the client is gone": only an explicit false says that.
    for (const installed of [undefined, null, 'false', 0, {}]) {
      expect(
        summarizeAntigravityQuota({ available: true, body: JSON.stringify({ groups }), installed }).installed,
      ).toBeNull()
    }
  })
})

describe('narrowAntigravityQuota', () => {
  /** Two pools as the service sends them, with every member type the card may meet */
  const pools = [
    {
      displayName: 'Gemini Models',
      buckets: [
        {
          bucketId: 'gemini-weekly',
          window: 'weekly',
          remainingFraction: 0.5,
          resetTime: '2026-12-01T00:25:57Z',
          description: 'Your quota will fully refresh in 6 days.',
        },
        // No fraction: the allowance is used up, which the card must still read as 0
        { bucketId: 'gemini-5h', window: '5h', resetTime: '2026-11-24T05:25:57Z' },
        { bucketId: 'gemini-unused', window: 'weekly', disabled: true },
      ],
    },
    // Wrong types: a fraction that is a string, a reset time that is a number
    { displayName: 'Claude and GPT models', buckets: [{ bucketId: '3p-weekly', window: 'weekly', remainingFraction: '0.9', resetTime: 7 }] },
  ]
  const narrowed = {
    groups: [
      {
        displayName: 'Gemini Models',
        buckets: [
          { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.5, resetTime: '2026-12-01T00:25:57Z', description: 'Your quota will fully refresh in 6 days.' },
          { bucketId: 'gemini-5h', window: '5h', resetTime: '2026-11-24T05:25:57Z' },
          { bucketId: 'gemini-unused', window: 'weekly', disabled: true },
        ],
      },
      { displayName: 'Claude and GPT models', buckets: [{ bucketId: '3p-weekly', window: 'weekly' }] },
    ],
  }

  it('keeps the pools and drops everything the service put around them', () => {
    const raw = { groups: pools, project: 'acct-project', user: { email: 'ACCT-HOLDER-MARKER' }, description: 'Quota summary.' }
    expect(narrowAntigravityQuota(raw)).toEqual(narrowed)
    expect(JSON.stringify(narrowAntigravityQuota(raw))).not.toContain('ACCT-HOLDER-MARKER')
  })

  it.each(['response', 'summary'])('flattens the %s envelope the other route answers with', (key) => {
    const kept = narrowAntigravityQuota({ [key]: { groups: pools, user: { email: 'ACCT-HOLDER-MARKER' } } })
    expect(kept).toEqual(narrowed)
  })

  it('answers null when there is no pool to keep', () => {
    for (const raw of [null, 'junk', {}, { groups: 'not a list' }, { response: { user: {} } }]) {
      expect(narrowAntigravityQuota(raw)).toBeNull()
    }
  })

  it('shows the card exactly what it showed before narrowing', () => {
    const body = JSON.stringify({ response: { groups: pools, user: { email: 'ACCT-HOLDER-MARKER' } } })
    const before = summarizeAntigravityQuota({ available: true, body })
    const after = summarizeAntigravityQuota({
      available: true,
      body: JSON.stringify(narrowAntigravityQuota(JSON.parse(body))),
    })
    expect({ ...after, fetchedAt: 0 }).toEqual({ ...before, fetchedAt: 0 })
    // And the card really had something to show, so this compared real content:
    // the first pool's disabled bucket is dropped on both sides alike
    expect(before.groups.map((group) => group.buckets.length)).toEqual([2, 1])
  })
})

describe('the per-model summary', () => {
  // Regression: the newer summary lists one bucket per reasoning tier of a
  // model under a single "All Models" group, with no window or reset time on
  // any of them — ten models as thirty-two buckets. Read as window buckets,
  // every row came out as "quota remaining · 100%" under the heading "Gemini
  // models" (the bucket ids carry model names, Gemini among them): thirty-two
  // rows, none to tell from the next. They now fold into one row per model.
  const models = {
    displayName: 'All Models',
    description: '…this shows the one closest to being reached.',
    buckets: [
      { bucketId: 'gemini-4-carbon-medium', displayName: 'Gemini 4 Carbon (Medium)', remainingFraction: 1 },
      { bucketId: 'gemini-4-carbon-high', displayName: 'Gemini 4 Carbon (High)', remainingFraction: 0.4 },
      { bucketId: 'gemini-4-carbon-low', displayName: 'Gemini 4 Carbon (Low)', remainingFraction: 1 },
      // No fraction: that tier's allowance is used up
      { bucketId: 'claude-opus-5-5-max', displayName: 'Claude Opus 5.5 (Max)' },
      { bucketId: 'claude-opus-5-5-low', displayName: 'Claude Opus 5.5 (Low)', remainingFraction: 1 },
      { bucketId: 'claude-opus-5-5-high', displayName: 'Claude Opus 5.5 (High)', disabled: true },
      // A name with no tier in it is a model of one tier
      { bucketId: 'gemini-3-pro-image', displayName: 'Gemini 3 Pro Image', remainingFraction: 0.8 },
    ],
  }

  it('folds the tiers of a model into one row, the tightest tier setting its figure', () => {
    const vm = summarizeAntigravityQuota(payload([models]))
    expect(vm.available).toBe(true)
    expect(vm.groups).toHaveLength(1)
    const [group] = vm.groups
    expect(group.id).toBe('models')
    expect(group.serverName).toBe('All Models')
    expect(group.buckets).toEqual([
      {
        id: 'gemini-4-carbon',
        window: 'other',
        model: 'Gemini 4 Carbon',
        tiers: [
          { name: 'Medium', remainingPct: 100 },
          { name: 'High', remainingPct: 40 },
          { name: 'Low', remainingPct: 100 },
        ],
        remainingPct: 40,
        resetsAt: null,
        note: null,
      },
      {
        id: 'claude-opus-5-5',
        window: 'other',
        model: 'Claude Opus 5.5',
        tiers: [
          { name: 'Max', remainingPct: 0 },
          { name: 'Low', remainingPct: 100 },
        ],
        remainingPct: 0,
        resetsAt: null,
        note: null,
      },
      // No tier in its name: a model of one row, left exactly as it came
      {
        id: 'gemini-3-pro-image',
        window: 'other',
        model: 'Gemini 3 Pro Image',
        tiers: [],
        remainingPct: 80,
        resetsAt: null,
        note: null,
      },
    ])
    expect(antigravityGroupLabel(group, zhCN)).toBe(zhCN.antigravityQuota.groupModels)
    expect(group.buckets.map((b) => antigravityBucketLabel(b, zhCN))).toEqual([
      'Gemini 4 Carbon',
      'Claude Opus 5.5',
      'Gemini 3 Pro Image',
    ])
  })

  it('lets the tightest tier lend the row its reset time and note', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'All Models',
          buckets: [
            { bucketId: 'gemini-4-carbon-high', displayName: 'Gemini 4 Carbon (High)', remainingFraction: 0.4, resetTime: '2026-12-21T15:00:00Z', description: 'High resets today.' },
            { bucketId: 'gemini-4-carbon-low', displayName: 'Gemini 4 Carbon (Low)', remainingFraction: 0.1, resetTime: '2026-12-28T15:00:00Z', description: 'Low resets next week.' },
          ],
        },
      ]),
    )
    const [row] = vm.groups[0].buckets
    // The bar is the Low tier's 10%; the countdown and the sentence must be too
    expect([row.remainingPct, row.resetsAt, row.note]).toEqual([10, Date.parse('2026-12-28T15:00:00Z'), 'Low resets next week.'])
  })

  it('keeps models whose names end in a word that is no tier apart, however alike they look', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'All Models',
          buckets: [
            { bucketId: 'gemini-2-5-pro-preview', displayName: 'Gemini 2.5 Pro (Preview)', remainingFraction: 0.9 },
            { bucketId: 'gemini-2-5-pro-experimental', displayName: 'Gemini 2.5 Pro (Experimental)', remainingFraction: 0.2 },
            { bucketId: 'claude-opus-5-5-preview', displayName: 'Claude Opus 5.5 (Preview)', remainingFraction: 0.6 },
          ],
        },
      ]),
    )
    // Three rows, each under the name the service gave it — not one "Gemini 2.5 Pro"
    expect(vm.groups[0].buckets.map((b) => [b.id, antigravityBucketLabel(b, zhCN), b.remainingPct, b.tiers.length])).toEqual([
      ['gemini-2-5-pro-preview', 'Gemini 2.5 Pro (Preview)', 90, 0],
      ['gemini-2-5-pro-experimental', 'Gemini 2.5 Pro (Experimental)', 20, 0],
      ['claude-opus-5-5-preview', 'Claude Opus 5.5 (Preview)', 60, 0],
    ])
  })

  it('does not fold a tier its name does not confirm', () => {
    // The id ends in a tier but the name says nothing: one bucket, one row
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'All Models',
          buckets: [
            { bucketId: 'gemini-4-carbon-medium', displayName: 'Gemini 4 Carbon (Medium)', remainingFraction: 1 },
            { bucketId: 'gemini-4-carbon-high' },
          ],
        },
      ]),
    )
    expect(vm.groups[0].buckets.map((b) => antigravityBucketLabel(b, zhCN))).toEqual(['Gemini 4 Carbon (Medium)', 'gemini-4-carbon-high'])
  })

  it('leaves the window pools as they were: a window bucket’s display name is not a model', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'gemini-weekly', displayName: 'Weekly Limit Remaining', window: 'weekly', remainingFraction: 0.5 }],
        },
      ]),
    )
    const [group] = vm.groups
    expect(group.id).toBe('gemini')
    expect(group.buckets[0].model).toBeNull()
    expect(group.buckets[0].tiers).toEqual([])
    expect(antigravityGroupLabel(group, zhCN)).toBe(zhCN.antigravityQuota.groupGemini)
    expect(antigravityBucketLabel(group.buckets[0], zhCN)).toBe(zhCN.antigravityQuota.windowWeekly)
  })

  // A window bucket may arrive without its `window` field. It must still read
  // as a window: as a model it would turn the whole pool into English rows
  // under an untranslated heading.
  it('reads a window bucket that arrives without its window field as a window still', () => {
    const gemini = { serverName: 'Gemini Models', id: 'gemini', heading: zhCN.antigravityQuota.groupGemini }
    const cases = [
      { ...gemini, bucket: { bucketId: 'gemini-weekly', displayName: 'Weekly Limit Remaining', remainingFraction: 0.5 } },
      { ...gemini, bucket: { bucketId: 'gemini-weekly', remainingFraction: 0.5 } },
      {
        serverName: 'Claude and GPT models',
        id: 'thirdParty',
        heading: zhCN.antigravityQuota.groupThirdParty,
        bucket: { bucketId: '3p-5h', remainingFraction: 0.5 },
      },
    ]
    for (const { serverName, bucket, id, heading } of cases) {
      const [group] = summarizeAntigravityQuota(payload([{ displayName: serverName, buckets: [bucket] }])).groups
      const got = [group.id, antigravityGroupLabel(group, zhCN), group.buckets[0].model, antigravityBucketLabel(group.buckets[0], zhCN)]
      expect(got, JSON.stringify(bucket)).toEqual([id, heading, null, zhCN.antigravityQuota.windowOther])
    }
  })

  it('keeps a per-model bucket with a reset time a model row: the tighter of two caps may say when it lifts', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'All Models',
          buckets: [{ bucketId: 'gemini-4-carbon-high', displayName: 'Gemini 4 Carbon (High)', remainingFraction: 0.4, resetTime: '2026-12-21T15:00:00Z' }],
        },
      ]),
    )
    const [group] = vm.groups
    expect(group.id).toBe('models')
    // One tier on its own keeps the name it came with
    expect(group.buckets[0].model).toBe('Gemini 4 Carbon (High)')
    expect(group.buckets[0].resetsAt).toBe(Date.parse('2026-12-21T15:00:00Z'))
  })

  it('reads a per-model bucket that arrives without its name by its id, and keeps the group', () => {
    const vm = summarizeAntigravityQuota(
      payload([{ displayName: 'All Models', buckets: [...models.buckets, { bucketId: 'gemini-4-neon-high' }] }]),
    )
    const [group] = vm.groups
    expect(group.id).toBe('models')
    expect(group.buckets.map((b) => b.model)).toEqual(['Gemini 4 Carbon', 'Claude Opus 5.5', 'Gemini 3 Pro Image', 'gemini-4-neon-high'])
  })

  it('goes by the generic names only for a group it cannot place', () => {
    // Neither a window nor a named model: still a model row, for it says so
    // nowhere that it refreshes
    const [model] = summarizeAntigravityQuota(payload([{ buckets: [{ bucketId: 'x', remainingFraction: 1 }] }])).groups
    expect(model.id).toBe('models')
    expect(antigravityBucketLabel(model.buckets[0], zhCN)).toBe('x')
    // A window the summarizer has no name for
    const [window] = summarizeAntigravityQuota(
      payload([{ buckets: [{ bucketId: 'pool-daily', window: 'daily', remainingFraction: 1 }] }]),
    ).groups
    expect(window.id).toBe('other')
    expect(antigravityGroupLabel(window, zhCN)).toBe(zhCN.antigravityQuota.groupOther)
    expect(antigravityBucketLabel(window.buckets[0], zhCN)).toBe(zhCN.antigravityQuota.windowOther)
  })

  it('leaves a group that mixes the two shapes unfolded, each row labelled its own way', () => {
    const vm = summarizeAntigravityQuota(
      payload([
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.5 },
            { bucketId: 'gemini-4-carbon-medium', displayName: 'Gemini 4 Carbon (Medium)', remainingFraction: 1 },
          ],
        },
      ]),
    )
    const [group] = vm.groups
    expect(group.id).toBe('gemini')
    expect(group.buckets).toHaveLength(2)
    expect(group.buckets.map((b) => antigravityBucketLabel(b, zhCN))).toEqual([
      zhCN.antigravityQuota.windowWeekly,
      'Gemini 4 Carbon (Medium)',
    ])
    expect(group.buckets.every((b) => b.tiers.length === 0)).toBe(true)
  })

  it('keeps a model bucket’s name through narrowing, and nothing else the service wrapped around it', () => {
    const kept = narrowAntigravityQuota({ groups: [models], user: { email: 'ACCT-HOLDER-MARKER' } })
    expect(kept).toEqual({
      groups: [
        {
          displayName: 'All Models',
          buckets: [
            { bucketId: 'gemini-4-carbon-medium', displayName: 'Gemini 4 Carbon (Medium)', remainingFraction: 1 },
            { bucketId: 'gemini-4-carbon-high', displayName: 'Gemini 4 Carbon (High)', remainingFraction: 0.4 },
            { bucketId: 'gemini-4-carbon-low', displayName: 'Gemini 4 Carbon (Low)', remainingFraction: 1 },
            { bucketId: 'claude-opus-5-5-max', displayName: 'Claude Opus 5.5 (Max)' },
            { bucketId: 'claude-opus-5-5-low', displayName: 'Claude Opus 5.5 (Low)', remainingFraction: 1 },
            { bucketId: 'claude-opus-5-5-high', displayName: 'Claude Opus 5.5 (High)', disabled: true },
            { bucketId: 'gemini-3-pro-image', displayName: 'Gemini 3 Pro Image', remainingFraction: 0.8 },
          ],
        },
      ],
    })
    expect(JSON.stringify(kept)).not.toContain('ACCT-HOLDER-MARKER')
    // Without the names the narrowed body would read back as rows named by id
    const before = summarizeAntigravityQuota(payload([models]))
    const after = summarizeAntigravityQuota({ available: true, body: JSON.stringify(kept) })
    expect({ ...after, fetchedAt: 0 }).toEqual({ ...before, fetchedAt: 0 })
  })

  it('does not carry a window bucket’s display name into the store: the card never reads it', () => {
    const kept = narrowAntigravityQuota({
      groups: [
        {
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'gemini-weekly', displayName: 'Weekly Limit Remaining', window: 'weekly', remainingFraction: 0.5 }],
        },
      ],
    })
    expect(JSON.stringify(kept)).not.toContain('Weekly Limit Remaining')
    const before = summarizeAntigravityQuota(
      payload([
        { displayName: 'Gemini Models', buckets: [{ bucketId: 'gemini-weekly', displayName: 'Weekly Limit Remaining', window: 'weekly', remainingFraction: 0.5 }] },
      ]),
    )
    const after = summarizeAntigravityQuota({ available: true, body: JSON.stringify(kept) })
    expect({ ...after, fetchedAt: 0 }).toEqual({ ...before, fetchedAt: 0 })
  })
})

describe('antigravityCardSpan', () => {
  it('gives a lone card with two model groups two tracks', () => {
    expect(antigravityCardSpan(1, true)).toBe(2)
  })

  it('keeps every other case on one track', () => {
    const cases = [
      [1, false],
      [2, true],
      [2, false],
      [3, true],
      [0, true],
    ] as const
    for (const [shown, twoGroups] of cases) {
      expect(antigravityCardSpan(shown, twoGroups), `${shown} shown / two groups: ${twoGroups}`).toBe(1)
    }
  })
})
