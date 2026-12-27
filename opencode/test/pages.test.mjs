import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { Window } from 'happy-dom'

import * as core from './.build/core.mjs'

const docsDir = fileURLToPath(new URL('../../docs/', import.meta.url))

function sampleData() {
  const html = readFileSync(join(docsDir, 'index.html'), 'utf8')
  const match = html.match(/<script id="side-quest-data" type="application\/json">([\s\S]*?)<\/script>/)

  assert.ok(match, 'index.html carries the page data')

  return JSON.parse(match[1])
}

function fakeTimers() {
  let nextId = 1
  let now = 0
  const jobs = new Map()

  return {
    setTimeout(callback, delay = 0) {
      const id = nextId
      nextId += 1
      jobs.set(id, { callback, at: now + Math.max(0, Number(delay) || 0) })
      return id
    },
    clearTimeout(id) {
      jobs.delete(id)
    },
    pending() {
      return jobs.size
    },
    advance(ms) {
      const target = now + ms
      while (true) {
        let next = null
        for (const [id, job] of jobs) {
          if (job.at <= target && (!next || job.at < next.job.at || (job.at === next.job.at && id < next.id))) {
            next = { id, job }
          }
        }
        if (!next) break
        jobs.delete(next.id)
        now = next.job.at
        next.job.callback()
      }
      now = target
    },
  }
}

function loadPage(file, query, options = {}) {
  const html = readFileSync(join(docsDir, file), 'utf8')
  const scripts = [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)]
  const markup = html
    .replace(/<script(?: src="[^"]+")?>[\s\S]*?<\/script>/g, '')
    .replace(/<script src="[^"]+"><\/script>/g, '')
  const window = new Window({ url: `https://example.test/${file}${query}` })

  if (options.timers) {
    window.setTimeout = options.timers.setTimeout
    window.clearTimeout = options.timers.clearTimeout
  }

  window.document.write(markup)
  window.document.close()

  for (const [, src, inline] of scripts) {
    if (src) {
      window.eval(readFileSync(join(docsDir, src), 'utf8'))
    } else if (inline.trim() !== '') {
      window.eval(inline)
    }
  }

  return window
}

const data = sampleData()
const sampleMatch = core.decodeDuelMatch(data.sampleDuel)
const sampleResult = core.simulateDuel(sampleMatch)

// Duel page renders the shared game engine result.
{
  const window = loadPage('duel.html', `?d=${data.sampleDuel}`)
  const doc = window.document

  assert.equal(doc.getElementById('duel').hidden, false)
  assert.equal(doc.getElementById('empty').hidden, true)
  assert.equal(sampleResult.reason, 'kill')
  assert.equal(sampleResult.winner, 'a')
  assert.ok(sampleResult.turns.length >= 5, 'sample duel lasts several spins')
  assert.ok(sampleResult.hpB > 0, 'the rival leaves the boss alive')
  assert.match(doc.getElementById('boss').textContent, /Boss 20 · CHAMPION · The Bone King/)
  const spinWord = sampleResult.turns.length === 1 ? 'spin' : 'spins'
  const scoreLine = `Mochi ${sampleResult.totalA} dmg · Biscuit ${sampleResult.totalB} dmg · ${sampleResult.turns.length} ${spinWord}`

  // While the replay runs, the winner and final numbers are not spoiled yet.
  assert.equal(doc.getElementById('winner').textContent, 'Duel!')
  assert.ok(doc.querySelector('.winner.pending'))
  assert.equal(doc.getElementById('score').textContent, 'Mochi vs Biscuit · 544 HP boss')
  assert.equal(doc.querySelectorAll('.fighter.win').length, 0)
  assert.equal(doc.querySelector('#fighter-a .boss-left .label span:last-child').textContent, '544/544')
  assert.equal(doc.querySelector('#fighter-b .boss-left .label span:last-child').textContent, '544/544')
  assert.equal(doc.querySelectorAll('.turn').length, sampleResult.turns.length)
  assert.equal(doc.querySelectorAll('.charm .ability').length, 4)
  assert.equal(typeof window.SideQuestShare.savePng, 'function')
  assert.equal(doc.getElementById('arena-name-a').textContent, 'Mochi')
  assert.equal(doc.getElementById('arena-name-b').textContent, 'Biscuit')
  assert.equal(doc.getElementById('arena-clash').textContent, 'CLASH!')
  assert.equal(doc.getElementById('arena-photo').textContent, 'PHOTO FINISH')
  assert.equal(doc.getElementById('arena-boss').getAttribute('src'), 'pets/boss-20.png')
  assert.equal(doc.getElementById('log-summary').textContent, `Battle log · ${sampleResult.turns.length} ${spinWord}`)
  assert.equal(doc.getElementById('save-duel').textContent, 'Save PNG')
  assert.equal(doc.getElementById('rematch-duel').textContent, 'Rematch')
  assert.equal(doc.getElementById('rematch-duel').hidden, false)
  assert.equal(doc.querySelectorAll('.hp').length, 2)
  assert.match(doc.querySelector('#fighter-a .stats').textContent, /Reached boss 20/)
  assert.match(doc.querySelector('#fighter-a .boss-left .label').textContent, /Duel boss HP left/)
  assert.match(doc.querySelector('#fighter-a .charm').textContent, /Jingle: a triple deals 4x power/)
  assert.equal(doc.querySelector('#fighter-a .glyph img').getAttribute('src'), 'pets/fox-baby.png')
  assert.equal(doc.querySelector('#boss img').getAttribute('src'), 'pets/boss-20.png')

  // The arena replay starts on load with all reels rolling, then Skip jumps to the final frame.
  assert.equal(doc.getElementById('replay-duel').textContent, 'Playing...')
  assert.equal(doc.getElementById('replay-duel').disabled, true)
  assert.equal(doc.getElementById('skip-duel').hidden, false)
  assert.equal(doc.getElementById('arena-cue').textContent, '')
  assert.equal(doc.querySelectorAll('.arena-reel.rolling').length, 6)
  assert.equal(doc.querySelectorAll('.arena-reel-strip').length, 6)
  doc.getElementById('skip-duel').click()
  assert.equal(doc.getElementById('skip-duel').hidden, true)
  assert.equal(doc.getElementById('replay-duel').disabled, false)
  assert.equal(doc.getElementById('replay-duel').textContent, 'Watch replay')
  assert.equal(doc.getElementById('arena-turn').textContent, `SPIN ${sampleResult.turns.length}/${sampleResult.turns.length}`)
  assert.equal(doc.getElementById('arena-cue').textContent, 'BOSS DOWN')
  assert.ok(doc.getElementById('arena-boss').classList.contains('down'))
  assert.equal(doc.getElementById('arena-a').classList.contains('champ'), sampleResult.winner === 'a')
  assert.equal(doc.getElementById('arena-b').classList.contains('champ'), sampleResult.winner === 'b')
  assert.equal(doc.getElementById('winner').textContent, core.duelHeadlineOf(sampleResult))
  assert.equal(doc.getElementById('score').textContent, scoreLine)
  assert.equal(doc.querySelector('.winner').classList.contains('pending'), false)
  assert.ok(doc.querySelector('.winner').classList.contains('reveal'))
  assert.equal(doc.querySelectorAll('.fighter.win').length, 1)
  assert.equal(doc.querySelector('#fighter-a .boss-left .label span:last-child').textContent, '0/544')
  assert.equal(doc.querySelector('#fighter-b .boss-left .label span:last-child').textContent, '4/544')
  assert.equal(doc.getElementById('arena-clash').classList.contains('show'), false)
  assert.equal(doc.getElementById('arena-photo').classList.contains('show'), false)
  assert.ok([...doc.querySelectorAll('.turn')].every(turn => turn.hidden === false))

  // Replay can be started again and skipped again, and it hides the result again.
  doc.getElementById('replay-duel').click()
  assert.equal(doc.getElementById('skip-duel').hidden, false)
  assert.equal(doc.getElementById('replay-duel').textContent, 'Playing...')
  assert.equal(doc.getElementById('winner').textContent, 'Duel!')
  assert.ok(doc.querySelector('.winner.pending'))
  assert.equal(doc.querySelectorAll('.fighter.win').length, 0)
  assert.equal(doc.querySelectorAll('.arena-reel.rolling').length, 6)
  doc.getElementById('skip-duel').click()
  assert.equal(doc.getElementById('skip-duel').hidden, true)
  assert.equal(doc.getElementById('arena-turn').textContent, `SPIN ${sampleResult.turns.length}/${sampleResult.turns.length}`)
  assert.equal(doc.getElementById('winner').textContent, core.duelHeadlineOf(sampleResult))
}

// The full replay shows CLASH! when both pets triple on the same spin.
{
  const timers = fakeTimers()
  const window = loadPage('duel.html', `?d=${data.sampleDuel}`, { timers })
  const doc = window.document
  let clashSeen = false

  for (let step = 0; step < 300 && timers.pending() > 0; step += 1) {
    timers.advance(100)
    if (doc.getElementById('arena-clash').classList.contains('show') && doc.querySelector('.winner.pending')) {
      clashSeen = true
    }
  }

  assert.equal(clashSeen, true)
  assert.equal(doc.getElementById('replay-duel').textContent, 'Watch replay')
  assert.equal(doc.getElementById('skip-duel').hidden, true)
  assert.equal(doc.querySelector('.winner').classList.contains('pending'), false)
  assert.equal(doc.getElementById('arena-photo').classList.contains('show'), false)
}

// A damage tiebreak shows PHOTO FINISH when the winner is revealed.
{
  const damageMatch = JSON.parse(JSON.stringify(sampleMatch))
  damageMatch.seed = 'damage-0'
  damageMatch.a.power = 6
  damageMatch.a.charm = null
  damageMatch.b.power = 5
  damageMatch.b.charm = null
  const damageResult = core.simulateDuel(damageMatch)
  assert.equal(damageResult.reason, 'damage')
  assert.equal(damageResult.winner, 'a')

  const timers = fakeTimers()
  const window = loadPage('duel.html', `?d=${core.encodeDuelMatch(damageMatch)}`, { timers })
  const doc = window.document

  for (let step = 0; step < 300 && timers.pending() > 0; step += 1) timers.advance(100)

  assert.equal(doc.getElementById('replay-duel').textContent, 'Watch replay')
  assert.equal(doc.getElementById('winner').textContent, core.duelHeadlineOf(damageResult))
  assert.equal(doc.getElementById('arena-photo').classList.contains('show'), true)
}

// A bare duel link shows the sample for people who type or share the clean URL.
{
  const window = loadPage('duel.html', '')
  const doc = window.document

  assert.equal(doc.getElementById('duel').hidden, false)
  assert.equal(doc.getElementById('empty').hidden, true)
  assert.equal(doc.getElementById('winner').textContent, 'Duel!')
  assert.equal(doc.getElementById('replay-duel').textContent, 'Playing...')
}

// A broken duel link shows the empty state.
{
  const window = loadPage('duel.html', '?d=not-a-duel')
  const doc = window.document

  assert.equal(doc.getElementById('duel').hidden, true)
  assert.equal(doc.getElementById('empty').hidden, false)
}

// Card page renders the sample card and enables PNG saving.
{
  const window = loadPage('card.html', `?d=${data.sampleCode}`)
  const doc = window.document

  assert.equal(doc.getElementById('card').hidden, false)
  assert.equal(doc.getElementById('card-actions').hidden, false)
  assert.equal(doc.getElementById('empty').hidden, true)
  assert.match(doc.getElementById('title').textContent, /Mochi the Fox · Lv\.2/)
  assert.equal(doc.querySelectorAll('.charm .ability').length, 3)
  assert.equal(typeof window.SideQuestShare.savePng, 'function')
  assert.equal(doc.getElementById('save-card').textContent, 'Save PNG')
  assert.equal(doc.querySelector('#sigil img').getAttribute('src'), 'pets/fox-baby.png')
  assert.equal(doc.querySelector('#boss img').getAttribute('src'), 'pets/boss-06.png')
  assert.match(doc.getElementById('record').textContent, /12 wins · 5 best streak · 1 champion/)
  assert.equal(doc.querySelectorAll('#record .medal').length, 3)
  assert.equal(doc.getElementById('ribbon').hidden, false)
  assert.equal(doc.getElementById('ribbon-text').textContent, 'Mythic charm')
  assert.equal(doc.getElementById('card').classList.contains('r-mythic'), true)
  assert.equal(doc.getElementById('card').classList.contains('enter'), true)
  assert.ok(doc.querySelector('#card .shimmer'))
  assert.deepEqual(
    [...doc.querySelectorAll('#record .medal')].map(medal => medal.style.animationDelay),
    ['0ms', '80ms', '160ms'],
  )
  assert.equal(doc.getElementById('boss-kicker').textContent, 'Next boss · Boss 6')
  assert.equal(doc.getElementById('boss-name').textContent, 'The Rattlebones')
  assert.equal(doc.getElementById('keepsake-row').textContent, 'Fused power+4')
  assert.match(doc.getElementById('charm').textContent, /Jingle: a triple deals 4x power/)
}

// A bare card link shows the sample card too.
{
  const window = loadPage('card.html', '')
  const doc = window.document

  assert.equal(doc.getElementById('card').hidden, false)
  assert.equal(doc.getElementById('empty').hidden, true)
  assert.match(doc.getElementById('title').textContent, /Mochi the Fox · Lv\.2/)
}

// A broken card link shows the empty state.
{
  const window = loadPage('card.html', '?d=not-a-card')
  const doc = window.document

  assert.equal(doc.getElementById('card').hidden, true)
  assert.equal(doc.getElementById('empty').hidden, false)
  assert.equal(doc.getElementById('card-actions').hidden, true)
  assert.equal(window.getComputedStyle(doc.getElementById('card-actions')).display, 'none')
}

// Landing page shows install blocks and links straight to the samples.
{
  const window = loadPage('index.html', '')
  const doc = window.document

  assert.match(doc.getElementById('install-claude').textContent, /plugin marketplace add tolgasumer\/side-quest/)
  assert.match(doc.getElementById('install-opencode').textContent, /opencode plugin add github:tolgasumer\/side-quest/)
  assert.equal(doc.querySelectorAll('.copy-btn').length, 2)
  assert.match(doc.querySelector('.cta [data-sample-card]').getAttribute('href'), /^card\.html\?d=/)
  assert.match(doc.querySelector('.cta [data-sample-duel]').getAttribute('href'), /^duel\.html\?d=/)
  assert.ok(doc.querySelector('#watch video'))
  assert.equal(doc.querySelector('#watch video source').getAttribute('src'), 'demo.mp4')
  assert.equal(doc.querySelector('#watch video').getAttribute('poster'), 'demo-poster.png')
  assert.equal(doc.querySelector('meta[property="og:image"]').getAttribute('content'), 'https://tolgasumer.github.io/side-quest/og.png')
  assert.equal(doc.querySelector('meta[property="og:image:width"]').getAttribute('content'), '1200')
  assert.equal(doc.querySelector('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image')
  assert.doesNotMatch(doc.body.textContent, /escape counter reaches 8/)
}

// Malformed codes never crash the static pages.
{
  const duelWindow = loadPage('duel.html', '?d=97-_vw')
  assert.equal(duelWindow.document.getElementById('empty').hidden, false)
  assert.equal(duelWindow.document.getElementById('duel').hidden, true)

  const crafted = {
    v: 2,
    sp: 'fox',
    nm: 'Mochi',
    lvl: 1,
    pwr: 4,
    boss: 1,
    ch: { n: 'Odd Charm', s: 'heavy', r: 'rare bad', e: '+1 power' },
  }
  const code = Buffer.from(JSON.stringify(crafted)).toString('base64url')
  const cardWindow = loadPage('card.html', `?d=${code}`)
  assert.equal(cardWindow.document.getElementById('card').hidden, false)
  assert.equal(cardWindow.document.getElementById('empty').hidden, true)

  const noStagePet = Buffer.from(JSON.stringify({
    v: 1,
    pet: { n: 'Mochi', sp: 'fox', ev: 0, pw: 10, dp: 1 },
  })).toString('base64url')
  const noStageMatch = Buffer.from(JSON.stringify({
    v: 1,
    a: { n: 'Mochi', sp: 'fox', ev: 0, pw: 10, dp: 1 },
    b: { n: 'Biscuit', sp: 'cat', ev: 0, pw: 10, dp: 1 },
    s: 'old-duel',
  })).toString('base64url')
  assert.equal(core.decodeDuel(noStagePet), null)
  assert.equal(core.decodeDuelMatch(noStageMatch), null)
  const oldDuelWindow = loadPage('duel.html', `?d=${noStageMatch}`)
  assert.equal(oldDuelWindow.document.getElementById('empty').hidden, false)
  assert.equal(oldDuelWindow.document.getElementById('duel').hidden, true)
}

console.log('page tests passed')
