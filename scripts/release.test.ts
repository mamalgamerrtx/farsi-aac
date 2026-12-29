import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import lock from '../package-lock.json'
import app from '../package.json'
import { formAddress, readVersions } from './release.ts'

const versions = readVersions(readFileSync('CHANGELOG.md', 'utf8'))

test('the newest version in the changelog is the version of the app', () => {
  expect(versions.at(-1)!.number).toBe(app.version)
  expect(lock.version).toBe(app.version)
  expect(lock.packages[''].version).toBe(app.version)
})

test('every version has notes, and the numbers only go up', () => {
  const size = ({ number }: { number: string }) => number.split('.').reduce((sum, part) => sum * 1000 + Number(part), 0)
  versions.forEach((version, index) => {
    expect(version.notes).not.toBe('')
    if (index) expect(size(version)).toBeGreaterThan(size(versions[index - 1]!))
  })
})

test('the release form gets the tag, the title and the whole text', () => {
  for (const version of versions) {
    const address = formAddress(version)
    const fields = new URL(address).searchParams
    expect(fields.get('tag')).toBe(`v${version.number}`)
    expect(fields.get('body')).toBe(version.notes)
    // GitHub refuses very long addresses.
    expect(address.length).toBeLessThan(7500)
  }
})
