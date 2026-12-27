#!/usr/bin/env node
/**
 * Build the Side Quest living docs and the static field card.
 *
 *   node tools/build_docs.mjs            # use the last recorded checks
 *   node tools/build_docs.mjs --check    # run typecheck, tests and validate first
 */

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..')
const pluginDir = path.join(repo, 'plugins', 'side-quest')
const docsDir = path.join(repo, 'docs')
const templatePath = path.join(here, 'docs', 'template.html')
const cardTemplatePath = path.join(here, 'docs', 'card-template.html')
const duelTemplatePath = path.join(here, 'docs', 'duel-template.html')
const checksPath = path.join(docsDir, 'checks.json')
const outPath = path.join(docsDir, 'index.html')
const cardOutPath = path.join(docsDir, 'card.html')
const duelOutPath = path.join(docsDir, 'duel.html')
const duelEngineOutPath = path.join(docsDir, 'duel-engine.js')
const shareOutPath = path.join(docsDir, 'share.js')
const iconPath = path.join(pluginDir, '.claude-plugin', 'icon.png')
const iconOutPath = path.join(docsDir, 'icon.png')
const wantCheck = process.argv.includes('--check')
const requireFromOpencode = createRequire(path.join(repo, 'opencode', 'package.json'))

async function bundleClient(entryName, outfile, globalName) {
  let esbuild

  try {
    esbuild = requireFromOpencode('esbuild')
  } catch {
    throw new Error('Run npm ci in opencode before building docs.')
  }

  await esbuild.build({
    entryPoints: [path.join(here, entryName)],
    outfile,
    bundle: true,
    format: 'iife',
    globalName,
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    legalComments: 'eof',
    nodePaths: [path.join(repo, 'opencode', 'node_modules')],
  })
}

function run(command, cwd) {
  try {
    const output = execSync(command, { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 240_000 })
    return { ok: true, output }
  } catch (error) {
    const output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`.trim()
    return { ok: false, output }
  }
}

function git(command) {
  try {
    return execSync(`git ${command}`, { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch {
    return ''
  }
}

function checksOf() {
  if (wantCheck) {
    const opencodeDir = path.join(repo, 'opencode')
    const tsc = run('npx -y -p typescript@5.9.3 tsc -p tsconfig.json', pluginDir)
    const tests = run('npx -y @anthropic-ai/claude-code@2.1.337 plugin test .', pluginDir)
    const validate = run('npx -y @anthropic-ai/claude-code@2.1.337 plugin validate .', pluginDir)
    const opencodeTsc = run('npm run typecheck', opencodeDir)
    const opencodeTests = run('npm test', opencodeDir)
    const pass = tests.output.match(/(\d+) pass/)
    const fail = tests.output.match(/(\d+) fail/)
    const record = {
      checkedAt: new Date().toISOString(),
      commit: git('rev-parse --short HEAD'),
      items: [
        { name: 'TypeScript', status: tsc.ok ? 'pass' : 'fail', summary: tsc.ok ? 'clean' : 'errors', command: 'tsc -p tsconfig.json' },
        {
          name: 'Tests',
          status: tests.ok && fail !== null && fail[1] === '0' ? 'pass' : 'fail',
          summary: `${pass?.[1] ?? '?'} passed, ${fail?.[1] ?? '?'} failed`,
          command: 'plugin test .',
        },
        {
          name: 'Plugin validate',
          status: validate.ok && validate.output.includes('Validation passed') ? 'pass' : 'fail',
          summary: validate.output.includes('Validation passed') ? 'passed' : 'see output',
          command: 'plugin validate .',
        },
        {
          name: 'OpenCode typecheck',
          status: opencodeTsc.ok ? 'pass' : 'fail',
          summary: opencodeTsc.ok ? 'clean' : 'errors',
          command: 'npm run typecheck',
        },
        {
          name: 'OpenCode tests',
          status: opencodeTests.ok ? 'pass' : 'fail',
          summary: opencodeTests.ok ? 'passed' : 'failed',
          command: 'npm test',
        },
      ],
    }

    fs.mkdirSync(docsDir, { recursive: true })
    fs.writeFileSync(checksPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8')

    return record
  }

  try {
    return JSON.parse(fs.readFileSync(checksPath, 'utf8'))
  } catch {
    return { checkedAt: '', commit: '', items: [] }
  }
}

function testInventory() {
  const testsDir = path.join(pluginDir, 'tests')
  const files = fs
    .readdirSync(testsDir)
    .filter(name => name.endsWith('.test.ts'))
    .sort()
    .map(name => {
      const text = fs.readFileSync(path.join(testsDir, name), 'utf8')
      const count = (text.match(/^test\(/gm) ?? []).length

      return { name, count }
    })

  return { declared: files.reduce((sum, file) => sum + file.count, 0), files }
}

function commitsOf() {
  // The old collection game is retained in history at the tag, but the living
  // docs should only show the Side Quest changelog.
  const raw =
    git('log -20 --date=short --pretty=format:%h%x1f%ad%x1f%s vibe-pets-final..HEAD') ||
    git('log -20 --date=short --pretty=format:%h%x1f%ad%x1f%s')

  if (raw === '') return []

  return raw.split('\n').map(line => {
    const [hash, date, subject] = line.split('\x1f')

    return { hash: hash ?? '', date: date ?? '', subject: subject ?? '' }
  })
}

const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'), 'utf8'))
const opencodeManifest = JSON.parse(fs.readFileSync(path.join(repo, 'opencode', 'package.json'), 'utf8'))
const checks = checksOf()
const tests = testInventory()
const commits = commitsOf()
const dirty = git('status --porcelain')
  .split(/\r?\n/)
  .map(line => line.replace(/^..\s*/, '').trim())
  .filter(file => file !== '' && !file.startsWith('docs/'))
  .length > 0

const payload = {
  generatedAt: new Date().toISOString(),
  sampleCode: Buffer.from(
    JSON.stringify({
      v: 2,
      sp: 'fox',
      nm: 'Mochi',
      lvl: 2,
      pwr: 53,
      ev: 1,
      ep: 35,
      kp: 4,
      boss: 6,
      bn: 'The Rattlebones',
      bg: '🦴',
      rec: { w: 12, s: 3, b: 5, c: 1, m: 0 },
      ch: {
        n: 'Mighty Iron Bell of the Star',
        s: 'heavy',
        a: 'jingle',
        a2: 'wild',
        bo: 'giant',
        r: 'mythic',
        e: '+3 power · +2 work XP · +15% hit chance',
        d: '0.1%',
      },
      k: 'You',
      p: 'repo',
    }),
  ).toString('base64url'),
  sampleDuel: Buffer.from(
    JSON.stringify({
      v: 1,
      a: {
        n: 'Mochi',
        sp: 'fox',
        st: 'baby',
        ev: 1,
        pw: 53,
        dp: 20,
        ch: {
          n: 'Mighty Iron Bell of the Star',
          s: 'heavy',
          a: 'jingle',
          a2: 'wild',
          bo: 'giant',
          r: 'mythic',
          l: 0.15,
        },
      },
      b: {
        n: 'Biscuit',
        sp: 'cat',
        st: 'baby',
        ev: 0,
        pw: 54,
        dp: 20,
        ch: {
          n: 'Strong Copper Rattle of the Fox',
          s: 'precise',
          a: 'jingle',
          r: 'rare',
          l: 0.05,
        },
      },
      s: 'docs-sample-duel-1132',
    }),
  ).toString('base64url'),
  status: {
    version: manifest.version,
    description: manifest.description,
    license: manifest.license ?? 'MIT',
    branch: git('rev-parse --abbrev-ref HEAD') || 'unknown',
    dirty,
    lastCommit: commits[0] ?? { hash: 'unknown', date: '', subject: '' },
    tests,
    checks,
    adapters: [
      { name: 'Claude Code', version: manifest.version, note: 'Band, pet pane, /pets, /card and duel' },
      { name: 'OpenCode', version: opencodeManifest.version, note: 'Server, TUI, Desktop GUI and duel' },
    ],
  },
  commits,
}

const template = fs.readFileSync(templatePath, 'utf8')
const json = JSON.stringify(payload).replaceAll('<', '\\u003c')
const html = template.replace('__SIDE_QUEST_DATA__', () => json)
const cardTemplate = fs.readFileSync(cardTemplatePath, 'utf8').replaceAll('__SIDE_QUEST_SAMPLE_CARD__', () => payload.sampleCode)
const duelTemplate = fs.readFileSync(duelTemplatePath, 'utf8').replaceAll('__SIDE_QUEST_SAMPLE_DUEL__', () => payload.sampleDuel)

fs.mkdirSync(docsDir, { recursive: true })
fs.writeFileSync(outPath, `<!-- Generated by tools/build_docs.mjs. Do not edit by hand. -->\n${html}`, 'utf8')
fs.writeFileSync(cardOutPath, `<!-- Generated by tools/build_docs.mjs. Do not edit by hand. -->\n${cardTemplate}`, 'utf8')
fs.writeFileSync(duelOutPath, `<!-- Generated by tools/build_docs.mjs. Do not edit by hand. -->\n${duelTemplate}`, 'utf8')
await bundleClient('duel_client.ts', duelEngineOutPath, 'SideQuestDuel')
await bundleClient('share_client.ts', shareOutPath, 'SideQuestShare')
if (fs.existsSync(iconPath)) fs.copyFileSync(iconPath, iconOutPath)

const size = (fs.statSync(outPath).size / 1024).toFixed(1)
const cardSize = (fs.statSync(cardOutPath).size / 1024).toFixed(1)
const duelSize = (fs.statSync(duelOutPath).size / 1024).toFixed(1)
const duelEngineSize = (fs.statSync(duelEngineOutPath).size / 1024).toFixed(1)
const shareSize = (fs.statSync(shareOutPath).size / 1024).toFixed(1)
const failed = checks.items.filter(item => item.status !== 'pass')

console.log(`docs/index.html  ${size} kB`)
console.log(`docs/card.html   ${cardSize} kB`)
console.log(`docs/duel.html   ${duelSize} kB`)
console.log(`docs/duel-engine.js ${duelEngineSize} kB`)
console.log(`docs/share.js    ${shareSize} kB`)
console.log(`  tests ${tests.declared} · commits ${commits.length} · checks ${checks.items.length === 0 ? 'none recorded' : failed.length === 0 ? 'all pass' : `${failed.length} failed`}`)
console.log(`  built from ${payload.status.lastCommit.hash}${dirty ? ' (working tree dirty)' : ''}`)

if (failed.length > 0) {
  console.error(`\nFailing checks: ${failed.map(item => item.name).join(', ')}`)
  process.exitCode = 1
}
