import { beforeEach, expect, it, vi } from 'vitest'
import { folders, items } from '../data/board'
import { deleteMedia } from './media'
import {
  deleteButton, favorites, freePlaces, getPersonal, interests, reloadPersonal, saveButton, type OwnButton,
} from './personal'

vi.mock('./media', () => ({ deleteMedia: vi.fn(async () => {}) }))
beforeEach(() => {
  reloadPersonal()
  vi.mocked(deleteMedia).mockClear()
})

const button: OwnButton = {
  kind: 'own', id: 'own-1', page: 'food', place: { row: 1, column_from_right: 6 }, label: 'سوشی', type: 'thing',
  picture: { photo: 'photo-1' }, sound: 'sound-1',
}

it('offers only places that no word, folder or other button has', () => {
  for (const page of ['home', favorites, ...folders.map(({ id }) => id)]) {
    const taken = new Set([
      ...items.filter((item) => item.folder === page).map(({ tablet }) => `${tablet.row} ${tablet.column_from_right}`),
      ...folders.map(({ position }) => `${position.row} ${position.column_from_right}`),
    ])
    const free = freePlaces(page, [])
    expect(free.filter((place) => taken.has(`${place.row} ${place.column_from_right}`)), page).toEqual([])
    if (page !== 'home') expect(free.length, page).toBeGreaterThan(5)
  }
  expect(freePlaces('home', [])).toEqual([])
  expect(freePlaces(interests, [])).toHaveLength(69)
  expect(freePlaces('food', [button])).toHaveLength(freePlaces('food', []).length - 1)
})

it('is still there after a reload', () => {
  expect(saveButton(button)).toBe(true)
  reloadPersonal()
  expect(getPersonal().buttons).toEqual([button])
})

it('keeps what another tab saved in the meantime', () => {
  saveButton(button)
  const other = { ...button, id: 'own-2', place: { row: 2, column_from_right: 6 } }
  localStorage.setItem('farsi-aac:personal', JSON.stringify({ version: 1, buttons: [button, other] }))
  saveButton({ ...button, label: 'سوشی تازه' })
  expect(getPersonal().buttons.map(({ id }) => id)).toEqual(['own-1', 'own-2'])
})

it('deletes a photo or recording only when nothing uses it any more', () => {
  saveButton(button)
  saveButton({ ...button, sound: 'sound-2' })
  expect(vi.mocked(deleteMedia).mock.calls).toEqual([['sound-1']])
  deleteButton({ ...button, sound: 'sound-2' })
  expect(vi.mocked(deleteMedia).mock.calls.slice(1)).toEqual([['sound-2'], ['photo-1']])
  expect(getPersonal().buttons).toEqual([])
})

it('says so when the device is full, and deletes nothing', () => {
  saveButton(button)
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Full')
  })
  expect(saveButton({ ...button, sound: 'sound-2' })).toBe(false)
  expect(deleteButton(button)).toBe(false)
  full.mockRestore()
  expect(getPersonal().buttons).toEqual([button])
  expect(deleteMedia).not.toHaveBeenCalled()
})
