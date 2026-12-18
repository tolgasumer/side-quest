import { charmAbilitiesOf } from '../plugins/vibe-pets/hooks/pets/abilities'
import {
  applyTurn,
  canEvolve,
  equipCharm,
  evolvePet,
  fuseCharm,
  powerOf,
} from '../plugins/vibe-pets/hooks/pets/engine'
import { defaultSave } from '../plugins/vibe-pets/hooks/pets/save'
import type { ActionKind, Charm, CharmAbilityId } from '../plugins/vibe-pets/hooks/pets/types'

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

  return charm.power * 10 + charm.luck * 30 + charm.xp * 4 + abilityScore + boonScore
}

type Session = {
  level: number
  depth: number
  drops: number
  mythics: number
  evolutions: number
  keepsakes: number
  power: number
}

function session(id: number, turns: number): Session {
  let save = defaultSave(0)
  let drops = 0
  let mythics = 0

  for (let turn = 0; turn < turns; turn += 1) {
    if (save.pendingCharm !== null) {
      const next = save.pendingCharm
      save = score(next) > score(save.charm) ? equipCharm(save, next, turn) : fuseCharm(save, turn)
    }

    if (canEvolve(save)) save = evolvePet(save, turn)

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

  return {
    level: save.pet.level,
    depth: save.boss.depth,
    drops,
    mythics,
    evolutions: save.pet.evolutions,
    keepsakes: save.pet.keepsakes,
    power: powerOf(save),
  }
}

const runs = Number(process.argv[2] ?? 2000)
const turns = Number(process.argv[3] ?? 120)
let level = 0
let depth = 0
let drops = 0
let mythics = 0
let evolutions = 0
let keepsakes = 0
let power = 0

for (let id = 0; id < runs; id += 1) {
  const result = session(id, turns)
  level += result.level
  depth += result.depth
  drops += result.drops
  mythics += result.mythics
  evolutions += result.evolutions
  keepsakes += result.keepsakes
  power += result.power
}

const rounded = (value: number): number => Math.round((value / runs) * 10) / 10

console.log(JSON.stringify({
  runs,
  turns,
  averageLevel: rounded(level),
  averageEvolutions: rounded(evolutions),
  averageKeepsakes: rounded(keepsakes),
  averagePower: rounded(power),
  averageDepth: rounded(depth),
  averageDrops: rounded(drops),
  mythics,
}, null, 2))
