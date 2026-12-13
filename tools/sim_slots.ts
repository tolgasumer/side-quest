import { applyTurn, chooseClass, discardCharm, equipCharm } from '../plugins/vibe-guild/hooks/guild/engine'
import { defaultSave } from '../plugins/vibe-guild/hooks/guild/save'
import { CLASS_ORDER, classOfAction } from '../plugins/vibe-guild/hooks/guild/classes'
import type { ActionKind, Charm, ClassName } from '../plugins/vibe-guild/hooks/guild/types'

const KINDS: ActionKind[] = ['commit', 'test-green', 'edit']

function makeRng(seed: number): () => number {
  let state = seed >>> 0 || 1

  return () => {
    state ^= state << 13
    state >>>= 0
    state ^= state >>> 17
    state ^= state << 5
    state >>>= 0

    return state / 0x100000000
  }
}

function score(charm: Charm | null): number {
  if (charm === null) return 0

  return charm.power * 10 + charm.luck * 30 + charm.xp * 4 + (charm.tie ? 3 : 0)
}

type Session = {
  wins: number
  losses: number
  level: number
  drops: number
  mythics: number
}

function session(id: number, turns: number): Session {
  const rng = makeRng(0x9e3779b9 ^ id)
  let save = defaultSave(0)
  let pending: Charm | null = null
  let drops = 0
  let mythics = 0
  let lastLean: ClassName | null = null

  for (let turn = 0; turn < turns; turn += 1) {
    if (save.hero.xp >= save.hero.threshold) {
      const className: ClassName = lastLean ?? pending?.className ?? save.hero.charm?.className
        ?? CLASS_ORDER[Math.floor(rng() * CLASS_ORDER.length)] ?? 'Warrior'
      save = chooseClass(save, className, lastLean, turn)
    }

    if (pending !== null) {
      const next = pending
      pending = null

      save = next.className === save.hero.className && score(next) >= score(save.hero.charm)
        ? equipCharm(save, next, turn)
        : discardCharm(save, turn)
    }

    const kind = KINDS[Math.floor(rng() * KINDS.length)] ?? 'edit'
    lastLean = classOfAction(kind)
    const action = { kind, tool: 'Edit', lines: 0, at: turn, seed: `sim:${id}:${turn}` }
    const out = applyTurn(save, [action], action.seed, turn)

    if (out !== null) {
      save = out.save
      pending = out.drop

      if (out.drop !== null) {
        drops += 1
        if (out.drop.rarity === 'mythic') mythics += 1
      }
    }
  }

  return { wins: save.hero.wins, losses: save.hero.losses, level: save.hero.level, drops, mythics }
}

const runs = Number(process.argv[2] ?? 2000)
const turns = Number(process.argv[3] ?? 120)
let wins = 0
let losses = 0
let level = 0
let drops = 0
let mythics = 0

for (let id = 0; id < runs; id += 1) {
  const result = session(id, turns)
  wins += result.wins
  losses += result.losses
  level += result.level
  drops += result.drops
  mythics += result.mythics
}

const battles = wins + losses

console.log(JSON.stringify({
  runs,
  turns,
  battles,
  wins,
  losses,
  winRate: battles === 0 ? 0 : Math.round((wins / battles) * 1000) / 10,
  averageLevel: Math.round((level / runs) * 10) / 10,
  averageDrops: Math.round((drops / runs) * 10) / 10,
  mythics,
}, null, 2))
