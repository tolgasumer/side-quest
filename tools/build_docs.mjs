#!/usr/bin/env node
/**
 * Build the single living docs page at docs/index.html.
 *
 * Everything on the page is read at build time: the species catalog, sprite
 * tiles, manifest, test inventory, git log, and (with --check) the three
 * project checks. The template lives beside this script.
 *
 *   node tools/build_docs.mjs            # use the last recorded checks
 *   node tools/build_docs.mjs --check    # run typecheck, tests and validate first
 */

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..')
const pluginDir = path.join(repo, 'plugins', 'vibe-pets')
const docsDir = path.join(repo, 'docs')
const templatePath = path.join(here, 'docs', 'template.html')
const cardTemplatePath = path.join(here, 'docs', 'card-template.html')
const checksPath = path.join(docsDir, 'checks.json')
const outPath = path.join(docsDir, 'index.html')
const cardOutPath = path.join(docsDir, 'card.html')
const iconOutPath = path.join(docsDir, 'icon.png')
const wantCheck = process.argv.includes('--check')

function load(relative) {
  return import(pathToFileURL(path.join(repo, relative)).href)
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
    const tsc = run('npx -y -p typescript@5.9.3 tsc -p tsconfig.json', pluginDir)
    const tests = run('npx -y @anthropic-ai/claude-code@2.1.337 plugin test .', pluginDir)
    const validate = run('npx -y @anthropic-ai/claude-code@2.1.337 plugin validate .', pluginDir)
    const pass = tests.output.match(/(\d+) pass/)
    const fail = tests.output.match(/(\d+) fail/)
    const record = {
      checkedAt: new Date().toISOString(),
      commit: git('rev-parse --short HEAD'),
      items: [
        {
          name: 'TypeScript',
          status: tsc.ok ? 'pass' : 'fail',
          summary: tsc.ok ? 'clean' : 'errors',
          command: 'tsc -p tsconfig.json',
        },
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
  const raw = git('log -25 --date=short --pretty=format:%h%x1f%ad%x1f%s')

  if (raw === '') return []

  return raw.split('\n').map(line => {
    const [hash, date, subject] = line.split('\x1f')

    return { hash: hash ?? '', date: date ?? '', subject: subject ?? '' }
  })
}

const [{ SPECIES, RARITY_WEIGHTS, AFFINITY_LABELS, RARITY_LABELS }, constants, { TILE_SPRITES }, { STAGE_PALETTES }] = await Promise.all([
  load('plugins/vibe-pets/hooks/pets/catalog.ts'),
  load('plugins/vibe-pets/hooks/pets/constants.ts'),
  load('plugins/vibe-pets/hooks/pets/tile_sprites.ts'),
  load('plugins/vibe-pets/hooks/pets/stage.ts'),
])

/**
 * names.ts imports './rng' without an extension, which Node's type stripping
 * will not resolve. The epithet list is plain string literals, so read it.
 */
function epithetsOf() {
  const source = fs.readFileSync(path.join(pluginDir, 'hooks', 'pets', 'names.ts'), 'utf8')
  const start = source.indexOf('= [', source.indexOf('export const EPITHETS'))
  const end = source.indexOf(']', start)

  if (start < 0 || end < 0) return []

  return [...source.slice(start, end).matchAll(/'([^']+)'/g)].map(match => match[1])
}

const EPITHETS = epithetsOf()

if (EPITHETS.length === 0) {
  console.error('Could not read the epithet list from names.ts; docs would show one title for every familiar.')
  process.exit(1)
}

const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'), 'utf8'))
const opencodeManifest = JSON.parse(fs.readFileSync(path.join(repo, 'opencode', 'package.json'), 'utf8'))
const iconPath = path.join(pluginDir, '.claude-plugin', 'icon.png')
const icon = fs.existsSync(iconPath) ? `data:image/png;base64,${fs.readFileSync(iconPath).toString('base64')}` : ''
const commits = commitsOf()
const tests = testInventory()
const checks = checksOf()
// Building the page itself touches docs/, so only count changes outside it.
const dirty = git('status --porcelain')
  .split(/\r?\n/)
  .map(line => line.replace(/^..\s*/, '').trim())
  .filter(path => path !== '' && !path.startsWith('docs/'))
  .length > 0

const payload = {
  generatedAt: new Date().toISOString(),
  icon,
  species: SPECIES,
  rarityWeights: RARITY_WEIGHTS,
  affinityLabels: AFFINITY_LABELS,
  tileSprites: TILE_SPRITES,
  stagePalettes: STAGE_PALETTES,
  epithets: EPITHETS,
  constants: {
    hatchCost: constants.HATCH_COST,
    maxStars: constants.MAX_STARS,
    logLimit: constants.LOG_LIMIT,
    saveSchema: constants.SAVE_SCHEMA,
  },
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
      { name: 'Claude Code', version: manifest.version, note: 'Hooks, band, pane, /pets and /card' },
      { name: 'OpenCode', version: opencodeManifest.version, note: 'Server, TUI and Desktop GUI' },
    ],
  },
  commits,
}

const template = fs.readFileSync(templatePath, 'utf8')
const json = JSON.stringify(payload).replaceAll('<', '\\u003c')
const html = template.replace('__VIBE_PETS_DATA__', json)

const cardPayload = {
  icon,
  species: SPECIES,
  affinityLabels: AFFINITY_LABELS,
  rarityLabels: RARITY_LABELS,
  tileSprites: TILE_SPRITES,
  stagePalettes: STAGE_PALETTES,
}
const cardTemplate = fs.readFileSync(cardTemplatePath, 'utf8')
const cardJson = JSON.stringify(cardPayload).replaceAll('<', '\\u003c')
const cardHtml = cardTemplate.replace('__VIBE_PETS_CARD_DATA__', cardJson)

fs.mkdirSync(docsDir, { recursive: true })
fs.writeFileSync(outPath, `<!-- Generated by tools/build_docs.mjs. Do not edit by hand. -->\n${html}`, 'utf8')
fs.writeFileSync(cardOutPath, `<!-- Generated by tools/build_docs.mjs. Do not edit by hand. -->\n${cardHtml}`, 'utf8')

if (fs.existsSync(iconPath)) fs.copyFileSync(iconPath, iconOutPath)

const size = (fs.statSync(outPath).size / 1024).toFixed(1)
const cardSize = (fs.statSync(cardOutPath).size / 1024).toFixed(1)
const failed = checks.items.filter(item => item.status !== 'pass')

console.log(`docs/index.html  ${size} kB`)
console.log(`docs/card.html   ${cardSize} kB`)
console.log(`  pets ${SPECIES.length} · tests ${tests.declared} · commits ${commits.length} · checks ${checks.items.length === 0 ? 'none recorded' : failed.length === 0 ? 'all pass' : `${failed.length} failed`}`)
console.log(`  built from ${payload.status.lastCommit.hash}${dirty ? ' (working tree dirty)' : ''}`)

if (failed.length > 0) {
  console.error(`\nFailing checks: ${failed.map(item => item.name).join(', ')}`)
  process.exitCode = 1
}
