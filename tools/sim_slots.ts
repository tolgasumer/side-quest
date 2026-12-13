import { applyTurn, discardCharm, equipCharm } from '../plugins/vibe-guild/hooks/guild/engine'
import { defaultSave } from '../plugins/vibe-guild/hooks/guild/save'
import type { ActionKind, Charm } from '../plugins/vibe-guild/hooks/guild/types'

const KINDS: ActionKind[] = ['commit', 'test-green', 'edit']

function score(charm: Charm | null): number {
  if (charm === null) return 0

  return charm.power * 10 + charm.luck * 30 + charm.xp * 4
}

type Session = {
  level: number
  depth: number
  drops: number
  mythics: number
}

function session(id: number, turns: number): Session {
  let save = defaultSave(0)
  let drops = 0
  let mythics = 0

  for (let turn = 0; turn < turns; turn += 1) {
    if (save.pendingCharm !== null) {
      const next = save.pendingCharm
      save = score(next) >= score(save.charm) ? equipCharm(save, next, turn) : discardCharm(save, turn)
    }

    const kind = KINDS[turn % KINDS.length] ?? 'edit'
    const action = { kind, tool: 'Edit', lines: 0, at: turn, seed: `sim:${id}:${turn}` }
    const out = applyTurn(save, [action], action.seed, turn)

    if (out !== null) {
      save = out.save
      if (out.drop !== null) {
        drops += 1
        if (out.drop.rarity === 'mythic') mythics += 1
      }
    }
  }

  return { level: save.pet.level, depth: save.boss.depth, drops, mythics }
}

const runs = Number(process.argv[2] ?? 2000)
const turns = Number(process.argv[3] ?? 120)
let level = 0
let depth = 0
let drops = 0
let mythics = 0

for (let id = 0; id < runs; id += 1) {
  const result = session(id, turns)
  level += result.level
  depth += result.depth
  drops += result.drops
  mythics += result.mythics
}

console.log(JSON.stringify({
  runs,
  turns,
  averageLevel: Math.round((level / runs) * 10) / 10,
  averageDepth: Math.round((depth / runs) * 10) / 10,
  averageDrops: Math.round((drops / runs) * 10) / 10,
  mythics,
}, null, 2))
