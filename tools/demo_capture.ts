/**
 * Play a short real Vibe Pets session and write the trace used by
 * tools/render_demo.py for the demo clip.
 *
 *   ./opencode/node_modules/.bin/esbuild tools/demo_capture.ts \
 *     --bundle --platform=node --format=esm --outfile=tools/.demo_capture.mjs
 *   node tools/.demo_capture.mjs tools/demo-trace.json
 *
 * It searches for a seed where the first boss falls to a mythic drop and then
 * saves every turn, charm decision and the final card.
 */
import { writeFileSync } from 'node:fs'

import { abilityOf, boonOf, charmAbilitiesOf, charmAbilityTextOf, charmBoonTextOf } from '../plugins/vibe-pets/hooks/pets/abilities'
import { momentTextOf } from '../plugins/vibe-pets/hooks/pets/moments'
import { cardText, footerLine } from '../plugins/vibe-pets/hooks/pets/card'
import { applyTurn, canEvolve, changeSpecies, equipCharm, evolvePet, fuseCharm, namePet, powerOf } from '../plugins/vibe-pets/hooks/pets/engine'
import { chanceText, charmEffectText, charmVerdictText, fuseValueOf, oneInText } from '../plugins/vibe-pets/hooks/pets/loot'
import { defaultSave } from '../plugins/vibe-pets/hooks/pets/save'
import { optionsOf } from '../plugins/vibe-pets/hooks/pets/settings'
import { PET_STAGE, stageOf } from '../plugins/vibe-pets/hooks/pets/pet'
import type { Action, ActionKind, Charm, PetSave, Strike } from '../plugins/vibe-pets/hooks/pets/types'

const TURNS: { label: string; kinds: ActionKind[]; lines: number }[] = [
  { label: 'Edit src/boss.ts', kinds: ['edit'], lines: 0 },
  { label: 'Edit src/loot.ts + failing test', kinds: ['edit', 'test-red'], lines: 0 },
  { label: 'Edit src/loot.ts + passing test', kinds: ['edit', 'test-green'], lines: 0 },
  { label: 'Edit + passing test + commit', kinds: ['edit', 'test-green', 'commit'], lines: 0 },
  { label: 'Edit src/engine.ts', kinds: ['edit'], lines: 0 },
  { label: 'Edit + failing test', kinds: ['edit', 'test-red'], lines: 0 },
  { label: 'Edit + passing test', kinds: ['edit', 'test-green'], lines: 0 },
  { label: 'Delete 120 old lines + commit', kinds: ['delete', 'commit'], lines: 120 },
]

function actionsAt(turn: number, at: number): Action[] {
  const t = TURNS[turn % TURNS.length]!
  return t.kinds.map((kind, i) => ({ kind, tool: 'Edit', lines: t.lines, at: at + i, seed: `demo-action:${turn}:${i}` }))
}

function charmInfo(charm: Charm | null) {
  if (charm === null) return null
  return {
    id: charm.id,
    name: charm.name,
    rarity: charm.rarity,
    tier: charm.tier,
    style: charm.style,
    abilities: charmAbilitiesOf(charm).map(id => ({ id, ...abilityOf(id) })),
    boon: charm.boon === null ? null : { id: charm.boon, ...boonOf(charm.boon) },
    power: charm.power,
    xp: charm.xp,
    luck: chanceText(charm.luck) === '0%' ? 0 : charm.luck,
    chanceText: chanceText(charm.dropChance),
    oneIn: oneInText(charm.dropChance),
    effect: charmEffectText(charm),
    fuse: fuseValueOf(charm),
    abilityText: charmAbilityTextOf(charm),
    boonText: charmBoonTextOf(charm),
  }
}

function snapshot(save: PetSave) {
  return {
    pet: {
      species: save.pet.species,
      name: save.pet.name,
      level: save.pet.level,
      xp: save.pet.xp,
      threshold: save.pet.threshold,
      power: save.pet.power,
      evolutions: save.pet.evolutions,
      evolvedPower: save.pet.evolvedPower,
      keepsakes: save.pet.keepsakes,
      stage: stageOf(save.pet.level),
      stageLabel: PET_STAGE[stageOf(save.pet.level)].label,
      canEvolve: canEvolve(save),
    },
    totalPower: powerOf(save),
    boss: {
      name: save.boss.name,
      depth: save.boss.depth,
      hp: save.boss.hp,
      maxHp: save.boss.maxHp,
      elite: save.boss.elite,
      champion: save.boss.champion,
      hits: save.boss.hits,
      retry: save.boss.retry,
    },
    limit: 5,
    charm: charmInfo(save.charm),
    pending: charmInfo(save.pendingCharm),
    pendingVerdict: save.pendingCharm === null ? null : charmVerdictText(save.pendingCharm, save.charm),
  }
}

function strikeInfo(s: Strike, save: PetSave) {
  return {
    damage: s.damage,
    reels: s.reels,
    style: s.style,
    note: s.note,
    xp: s.xp,
    leveled: s.leveled,
    evolved: s.evolved,
    killed: s.killed,
    escaped: s.escaped,
    bossName: s.bossName,
    moment: s.moment,
    momentText: s.moment === null ? null : momentTextOf(s.moment),
    drop: charmInfo(s.drop),
  }
}

type Step =
  | { type: 'turn'; turn: number; label: string; kinds: ActionKind[]; before: ReturnType<typeof snapshot>; after: ReturnType<typeof snapshot>; strike: ReturnType<typeof strikeInfo> }
  | { type: 'equip'; label: string; before: ReturnType<typeof snapshot>; after: ReturnType<typeof snapshot>; charm: ReturnType<typeof charmInfo> }
  | { type: 'fuse'; label: string; before: ReturnType<typeof snapshot>; after: ReturnType<typeof snapshot>; charm: ReturnType<typeof charmInfo>; gained: number }
  | { type: 'command'; label: string; after: ReturnType<typeof snapshot>; text: string }

function play(prefix: string, maxTurns: number, wantMythic: boolean) {
  let save = defaultSave(0)
  save = changeSpecies(save, 'fox', 1)
  save = namePet(save, 'Mochi', 2)
  const steps: Step[] = []
  let equipDone = false
  let fuseDone = false
  let turns = 0
  for (let turn = 0; turn < maxTurns; turn += 1) {
    if (save.pendingCharm !== null) {
      const drop = save.pendingCharm
      if (!equipDone) {
        const before = snapshot(save)
        save = equipCharm(save, drop, 1000 + turn)
        steps.push({ type: 'equip', label: '/pets equip', before, after: snapshot(save), charm: charmInfo(drop) })
        equipDone = true
        continue
      }
      if (!fuseDone) {
        const before = snapshot(save)
        const gained = fuseValueOf(drop)
        save = fuseCharm(save, 1000 + turn)
        steps.push({ type: 'fuse', label: '/pets fuse', before, after: snapshot(save), charm: charmInfo(drop), gained })
        fuseDone = true
        continue
      }
      break
    }
    if (canEvolve(save)) {
      const before = snapshot(save)
      save = evolvePet(save, 1000 + turn)
      steps.push({ type: 'command', label: '/pets evolve', after: snapshot(save), text: `Evolved · star ${save.pet.evolutions} · +${save.pet.evolutions * 10}% damage` })
      continue
    }
    const t = TURNS[turns % TURNS.length]!
    const actions = actionsAt(turns, 100 + turns)
    const seed = `${prefix}:${turns}`
    const before = snapshot(save)
    const out = applyTurn(save, actions, seed, 1000 + turn)
    if (out === null) break
    save = out.save
    steps.push({ type: 'turn', turn: turns, label: t.label, kinds: t.kinds, before, after: snapshot(save), strike: strikeInfo(out.strike, save) })
    turns += 1
    if (save.pendingCharm !== null && !wantMythic) break
  }
  return { save, steps }
}

// Search for a prefix where boss 1 dies with a mythic drop on turn 4 or 5 and at least one triple happens.
let chosen: { prefix: string; play: ReturnType<typeof play> } | null = null
for (let i = 0; i < 40000 && chosen === null; i += 1) {
  const prefix = `vp-demo-${i}`
  let save = defaultSave(0)
  save = changeSpecies(save, 'fox', 1)
  save = namePet(save, 'Mochi', 2)
  let triple = false
  let killTurn = -1
  let mythic = false
  for (let turn = 0; turn < 6; turn += 1) {
    const t = TURNS[turn % TURNS.length]!
    const out = applyTurn(save, actionsAt(turn, 100 + turn), `${prefix}:${turn}`, 1000 + turn)
    if (out === null) break
    save = out.save
    if (out.strike.reels.every(Boolean)) triple = true
    if (out.drop !== null) {
      killTurn = turn
      mythic = out.drop.rarity === 'mythic'
      break
    }
  }
  if (mythic && killTurn >= 3 && killTurn <= 4 && triple) {
    chosen = { prefix, play: play(prefix, 12, true) }
  }
}
if (chosen === null) {
  // Relax triple requirement if needed.
  for (let i = 0; i < 40000 && chosen === null; i += 1) {
    const prefix = `vp-demo-${i}`
    let save = defaultSave(0)
    save = changeSpecies(save, 'fox', 1)
    save = namePet(save, 'Mochi', 2)
    let killTurn = -1
    let mythic = false
    for (let turn = 0; turn < 6; turn += 1) {
      const out = applyTurn(save, actionsAt(turn, 100 + turn), `${prefix}:${turn}`, 1000 + turn)
      if (out === null) break
      save = out.save
      if (out.drop !== null) { killTurn = turn; mythic = out.drop.rarity === 'mythic'; break }
    }
    if (mythic && killTurn >= 3 && killTurn <= 4) chosen = { prefix, play: play(prefix, 12, true) }
  }
}
if (chosen === null) throw new Error('no demo prefix found')
const finalSave = chosen.play.save
const finalCard = cardText(finalSave, optionsOf({ keeperName: 'Tolga' }), 'vibe-pets')
const finalFooter = footerLine(finalSave, optionsOf({ keeperName: 'Tolga' }), 'vibe-pets')
const outPath = process.argv[2] ?? 'tools/demo-trace.json'
writeFileSync(outPath, `${JSON.stringify({
  prefix: chosen.prefix,
  steps: chosen.play.steps,
  card: finalCard,
  footer: finalFooter,
}, null, 2)}\n`, 'utf8')
console.error(`demo prefix ${chosen.prefix} -> ${outPath}`)
