#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SITE } from './lib/site.js'
import { catalog } from './lib/affiliate.js'

const ROOT = dirname(fileURLToPath(import.meta.url))
const OUT = join(ROOT, 'docs')
const BASE = '/stackpick'

function parseMd(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  const meta = {}
  if (!m) return { meta, body: raw }
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':')
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return { meta, body: m[2] }
}

function md(s) {
  return s
    .replace(/^### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^## (.*)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/^\|(.+)\|$/gm, (row) => {
      const cells = row.slice(1, -1).split('|').map((c) => c.trim())
      if (cells.every((c) => /^[-:]+$/.test(c))) return ''
      const tag = cells[0] === 'Tool' || cells[0] === 'Job' ? 'th' : 'td'
      return '<tr>' + cells.map((c) => `<${tag}>${c}</${tag}>`).join('') + '</tr>'
    })
    .replace(/(<tr>.*<\/tr>\n?)+/g, (t) => `<table>${t}</table>`)
    .replace(/^(?!<[htd]|<tr|<table|<p|$)(.+)$/gm, '<p>$1</p>')
}

function layout(title, path, body) {
  const url = `${SITE.url}${path === '/' ? '/' : path}`
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} — ${SITE.name}</title>
  <meta name="description" content="${SITE.blurb}">
  <link rel="canonical" href="${url}">
  <style>
    :root { color: #e8e4dc; background: #12110f; font-family: Georgia, serif; }
    body { max-width: 740px; margin: 2rem auto; padding: 0 1rem 3rem; line-height: 1.55; }
    a { color: #c4b48a; }
    .fine { color: #9a9388; font-size: 0.92rem; }
    table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
    th, td { border: 1px solid #333; padding: 0.4rem 0.5rem; text-align: left; }
    nav { margin: 1.5rem 0; }
  </style>
</head>
<body>
<nav class="fine"><a href="${BASE}/">Home</a> · <a href="${BASE}/blog/">Blog</a> · <a href="${BASE}/disclosure/">Disclosure</a> · <a href="${BASE}/tools/">Tools</a></nav>
${body}
<p class="fine">${SITE.disclosure}</p>
</body></html>`
}

function posts() {
  return readdirSync(join(ROOT, 'content'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const { meta, body } = parseMd(readFileSync(join(ROOT, 'content', f), 'utf8'))
      return { ...meta, body, slug: meta.slug || f.replace(/\.md$/, '') }
    })
}

mkdirSync(OUT, { recursive: true })
mkdirSync(join(OUT, 'blog'), { recursive: true })
mkdirSync(join(OUT, 'disclosure'), { recursive: true })
mkdirSync(join(OUT, 'tools'), { recursive: true })

const all = posts()
for (const p of all) {
  mkdirSync(join(OUT, 'blog', p.slug), { recursive: true })
  writeFileSync(
    join(OUT, 'blog', p.slug, 'index.html'),
    layout(p.title, `/blog/${p.slug}/`, `<h1>${p.h1}</h1>${md(p.body)}`),
  )
}

writeFileSync(
  join(OUT, 'blog', 'index.html'),
  layout(
    'Blog',
    '/blog/',
    `<h1>Comparisons</h1><ul>${all.map((p) => `<li><a href="${BASE}/blog/${p.slug}/">${p.h1}</a></li>`).join('')}</ul>`,
  ),
)

const payers = catalog().programs.filter((p) => p.hasProgram && p.status === 'active').slice(0, 20)
writeFileSync(
  join(OUT, 'tools', 'index.html'),
  layout(
    'Tools',
    '/tools/',
    `<h1>Payers we will join</h1>
<p>ourLink is null until we are in the program. No one else's tags.</p>
<table><tr><th>Tool</th><th>Network</th><th>Recurring</th><th>Our link</th></tr>
${payers.map((p) => `<tr><td>${p.tool}</td><td>${p.network || ''}</td><td>${p.recurring || ''}</td><td>${p.ourLink || 'not joined'}</td></tr>`).join('')}
</table>`,
  ),
)

writeFileSync(
  join(OUT, 'disclosure', 'index.html'),
  layout(
    'Disclosure',
    '/disclosure/',
    `<h1>Affiliate disclosure</h1>
<p>${SITE.disclosure}</p>
<p>Catalog lives in our engine at <code>/home/g/affiliate-engine/data/programs.json</code>. Links stay plain text until we set our own <code>ourLink</code>.</p>`,
  ),
)

writeFileSync(
  join(OUT, 'index.html'),
  layout(
    SITE.name,
    '/',
    `<h1>${SITE.name}</h1>
<p><strong>${SITE.tagline}</strong> ${SITE.blurb}</p>
<ul>${all.map((p) => `<li><a href="${BASE}/blog/${p.slug}/">${p.h1}</a></li>`).join('')}</ul>
<p class="fine"><a href="${BASE}/tools/">Program list</a> · ours, not agenticincome.ai</p>`,
  ),
)

const locs = ['/', '/blog/', '/tools/', '/disclosure/', ...all.map((p) => `/blog/${p.slug}/`)]
writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs
    .map((u) => `<url><loc>${SITE.url}${u}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
)
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`)
console.log('built', all.length, 'posts →', OUT)
