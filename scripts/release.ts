// Puts new versions on GitHub: `npm run release`. RELEASING.md has the steps.
// It tags every version in CHANGELOG.md that has no release yet, then opens a page with
// a link to GitHub's release form for each, already filled in. Nothing is published
// until someone presses "Publish release" there.
import { execFile, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const repo = 'mamalgamerrtx/farsi-aac'

export type Version = { number: string; title: string; notes: string; commit?: string }

/** The versions in the changelog, oldest first. */
export function readVersions(changelog: string): Version[] {
  return changelog
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [heading = '', ...lines] = part.split('\n')
      const [, number, title] = /^(\d+\.\d+\.\d+): (.+)$/.exec(heading.trim()) ?? []
      if (!number || !title) throw new Error(`CHANGELOG.md: "## ${heading}" should look like "## 1.2.3: A short title".`)
      const notes = lines.join('\n').trim()
      return { number, title, notes, commit: /\(commit ([0-9a-f]{7,40})\)/.exec(notes)?.[1] }
    })
    .reverse()
}

/** The address of GitHub's release form, filled in. */
export function formAddress({ number, title, notes }: Version) {
  const fields = new URLSearchParams({ tag: `v${number}`, title: `${number}: ${title}`, body: notes })
  return `https://github.com/${repo}/releases/new?${fields}`
}

function page(versions: Version[]) {
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  const rows = versions.map(
    (version) =>
      `<li><a href="${escape(formAddress(version))}" target="_blank" rel="noreferrer">${version.number}: ${escape(version.title)}</a></li>`,
  )
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Releases to publish</title>
<style>body{font:18px/1.6 system-ui;max-width:36rem;margin:3rem auto;padding:0 1rem;color-scheme:light dark}li{margin:.6rem 0}</style>
<h1>Releases to publish</h1>
<p>Go from top to bottom. Open one, look it over, and press <b>Publish release</b> at the end of GitHub's page.</p>
<ol>${rows.join('')}</ol></html>`
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()

/** The commit of a version: the one its notes name, or the one on GitHub that added its notes. */
function commitOf({ number, title, commit }: Version) {
  const found = commit ?? git('log', '--format=%H', '--reverse', `-S## ${number}: ${title}`, 'origin/main', '--', 'CHANGELOG.md').split('\n')[0]
  if (!found) throw new Error(`Version ${number} isn't on GitHub yet. Commit and push first, then run this again.`)
  return found
}

async function main() {
  const versions = readVersions(readFileSync(join(import.meta.dirname, '../CHANGELOG.md'), 'utf8'))
  const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`)
  if (!response.ok) throw new Error(`GitHub didn't answer (${response.status}). Try again in a while.`)
  const published = new Set(((await response.json()) as { tag_name: string }[]).map((release) => release.tag_name))
  const waiting = versions.filter(({ number }) => !published.has(`v${number}`))
  if (!waiting.length) return console.log('Every version is already on GitHub.')

  git('fetch', '--quiet', '--tags', 'origin', 'main')
  const commits = waiting.map(commitOf)
  const existing = new Set(git('tag', '--list').split('\n'))
  const tags = waiting.map(({ number }) => `v${number}`)
  tags.forEach((tag, index) => {
    if (!existing.has(tag)) git('tag', tag, commits[index]!)
  })
  git('push', '--quiet', 'origin', ...tags.map((tag) => `refs/tags/${tag}`))

  const file = join(tmpdir(), 'farsi-aac-releases.html')
  writeFileSync(file, page(waiting))
  console.log(`Tagged on GitHub: ${tags.join(', ')}\nNow publish them on this page: ${file}`)
  if (process.env.RELEASE_TEST) return
  const [open, ...before] =
    process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : [process.platform === 'darwin' ? 'open' : 'xdg-open']
  // If no browser opens, the file above still can be opened by hand.
  execFile(open!, [...before, file], () => {})
}

if (process.argv[1] === import.meta.filename)
  main().catch((error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  })
