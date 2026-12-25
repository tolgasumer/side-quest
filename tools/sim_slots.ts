import { charmAbilitiesOf } from '../plugins/side-quest/hooks/pets/abilities'
import { cycleOf } from '../plugins/side-quest/hooks/pets/boss'
import {
  applyTurn,
  canEvolve,
  equipCharm,
  evolvePet,
  fuseCharm,
  powerOf,
} from '../plugins/side-quest/hooks/pets/engine'
import { defaultSave } from '../plugins/side-quest/hooks/pets/save'
import type { ActionKind, Charm, CharmAbilityId } from '../plugins/side-quest/hooks/pets/types'

const KINDS: ActionKind[] = ['commit', 'test-green', 'edit']

const ABILITY_SCORE: Record<CharmAbilityId, number> = {
  guard: 2,
  jingle: 8,
  fetch: 4,
  snack: 2,
  tease: 5,
  mark: 5,
  lucky: 4,
  wild: 8,
}

function score(charm: Charm | null): number {
  if (charm === null) return 0

  const abilityScore = charmAbilitiesOf(charm).reduce((total, id) => total + ABILITY_SCORE[id], 0)
  const boonScore = charm.boon === 'giant' ? 7 : charm.boon === 'fury' ? 4 : charm.boon === 'bounty' ? 3 : 0

  return charm.power * 10 + charm.luck * 30 + charm.xp * 4 + abilityScore + boonScore + (charm.tier - 1) * 8
}

type Session = {
  level: number
  depth: number
  cycle: number
  drops: number
  mythics: number
  evolutions: number
  keepsakes: number
  power: number
  equips: number
  escapes: number
  kills: number
  bossTurns: number
  firstEvolve: number
}

function session(id: number, turns: number): Session {
  let save = defaultSave(0)
  let drops = 0
  let mythics = 0
  let equips = 0
  let escapes = 0
  let kills = 0
  let bossTurns = 0
  let lastKill = 0
  let firstEvolve = -1

  for (let turn = 0; turn < turns; turn += 1) {
    if (save.pendingCharm !== null) {
      const next = save.pendingCharm
      if (score(next) > score(save.charm)) {
        save = equipCharm(save, next, turn)
        equips += 1
      } else {
        save = fuseCharm(save, turn)
      }
    }

    if (canEvolve(save)) {
      if (firstEvolve < 0) firstEvolve = turn
      save = evolvePet(save, turn)
    }

    const kind = KINDS[turn % KINDS.length] ?? 'edit'
    const action = { kind, tool: 'Edit', lines: 0, at: turn, seed: `sim:${id}:${turn}` }
    const out = applyTurn(save, [action], action.seed, turn)

    if (out !== null) {
      save = out.save
      if (out.strike.escaped) escapes += 1
      if (out.drop !== null) {
        drops += 1
        kills += 1
        bossTurns += turn - lastKill
        lastKill = turn
        if (out.drop.rarity === 'mythic') mythics += 1
      }
    }
  }

  return {
    level: save.pet.level,
    depth: save.boss.depth,
    cycle: cycleOf(save.boss.depth),
    drops,
    mythics,
    evolutions: save.pet.evolutions,
    keepsakes: save.pet.keepsakes,
    power: powerOf(save),
    equips,
    escapes,
    kills,
    bossTurns,
    firstEvolve,
  }
}

const runs = Number(process.argv[2] ?? 2000)
const turns = Number(process.argv[3] ?? 120)
let level = 0
let depth = 0
let cycle = 0
let drops = 0
let mythics = 0
let evolutions = 0
let keepsakes = 0
let power = 0
let equips = 0
let escapes = 0
let kills = 0
let bossTurns = 0
let firstEvolve = 0
let evolvedRuns = 0

for (let id = 0; id < runs; id += 1) {
  const result = session(id, turns)
  level += result.level
  depth += result.depth
  cycle += result.cycle
  drops += result.drops
  mythics += result.mythics
  evolutions += result.evolutions
  keepsakes += result.keepsakes
  power += result.power
  equips += result.equips
  escapes += result.escapes
  kills += result.kills
  bossTurns += result.bossTurns
  if (result.firstEvolve >= 0) {
    firstEvolve += result.firstEvolve
    evolvedRuns += 1
  }
}

const rounded = (value: number, divisor = 1): number => Math.round((value / divisor) * 10) / 10

console.log(JSON.stringify({
  runs,
  turns,
  averageLevel: rounded(level, runs),
  averageEvolutions: rounded(evolutions, runs),
  averageKeepsakes: rounded(keepsakes, runs),
  averagePower: rounded(power, runs),
  averageDepth: rounded(depth, runs),
  averageCycle: rounded(cycle, runs),
  averageDrops: rounded(drops, runs),
  averageBossTurns: rounded(bossTurns, Math.max(1, kills)),
  winShare: `${Math.round((kills / Math.max(1, kills + escapes)) * 1000) / 10}%`,
  wins: rounded(kills, runs),
  escapes: rounded(escapes, runs),
  evolvedRuns: `${Math.round((evolvedRuns / Math.max(1, runs)) * 100)}%`,
  firstEvolveTurn: evolvedRuns === 0 ? null : rounded(firstEvolve, evolvedRuns),
  equipShare: kills === 0 ? null : `${Math.round((equips / Math.max(1, drops)) * 100)}%`,
  mythics,
}, null, 2))
