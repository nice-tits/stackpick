import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const CATALOG = join(dirname(fileURLToPath(import.meta.url)), '../../affiliate-engine/data/programs.json')

let cached
export function catalog() {
  if (!cached) cached = JSON.parse(readFileSync(CATALOG, 'utf8'))
  return cached
}

export function getProgram(name) {
  const n = String(name).toLowerCase()
  return catalog().programs.find((p) => p.tool.toLowerCase() === n || (p.aliases || []).some((a) => a.toLowerCase() === n)) || null
}

/** ourLink or null. Never return someone else's tag. */
export function getLink(name) {
  const p = getProgram(name)
  return p?.ourLink || null
}

export function hrefOrText(name) {
  const p = getProgram(name)
  if (!p) return { kind: 'text', label: name }
  if (p.ourLink) return { kind: 'aff', href: p.ourLink, label: p.tool }
  return { kind: 'text', label: p.tool, signup: p.signupUrl || null }
}
