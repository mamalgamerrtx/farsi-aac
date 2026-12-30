import { statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { manaFiles, manaMegabytes } from './mana'

it('knows the real size of every file, or a download would never be whole', () => {
  for (const { name, size } of Object.values(manaFiles)) expect(statSync(`public/mana/${name}`).size, name).toBe(size)
  expect(manaMegabytes).toBe(40)
})
