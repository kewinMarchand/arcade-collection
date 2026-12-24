import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

test('la page d’accueil existe', () => {
  assert.ok(existsSync(join(ROOT, 'index.html')), 'index.html manquant à la racine')
})

test('site.config.json est valide', () => {
  const configPath = join(ROOT, 'site.config.json')
  assert.ok(existsSync(configPath), 'site.config.json manquant')
  const config = readJson(configPath)
  assert.equal(typeof config.name, 'string')
})

test('chaque app déclarée a un index.html', () => {
  const configPath = join(ROOT, 'site.config.json')
  if (!existsSync(configPath)) return
  const config = readJson(configPath)
  const apps = Array.isArray(config.apps) ? config.apps : []
  for (const app of apps) {
    const slug = typeof app === 'string' ? app : app?.slug || app?.id
    if (!slug) continue
    assert.ok(
      existsSync(join(ROOT, 'apps', slug, 'index.html')),
      `apps/${slug}/index.html manquant`,
    )
  }
})

test('les dossiers apps/* contiennent un index.html', () => {
  const appsDir = join(ROOT, 'apps')
  if (!existsSync(appsDir)) return
  for (const entry of readdirSync(appsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    assert.ok(
      existsSync(join(appsDir, entry.name, 'index.html')),
      `apps/${entry.name}/index.html manquant`,
    )
  }
})

test('les sources des jeux sont en UTF-8, sans caractère perdu', () => {
  const textFiles = new Set(['.js', '.css', '.html', '.svg', '.md', '.json'])
  for (const dir of ['apps', 'packages']) {
    for (const file of readdirSync(join(ROOT, dir), { recursive: true })) {
      if (!textFiles.has(extname(file))) continue
      const content = readFileSync(join(ROOT, dir, file), 'utf8')
      assert.ok(!content.includes('\uFFFD'), `${dir}/${file} contient un caractère illisible`)
    }
  }
})
