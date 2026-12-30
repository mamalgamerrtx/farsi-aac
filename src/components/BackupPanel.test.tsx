import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { readBackup } from '../lib/backup'
import { reloadHistory, remember } from '../lib/history'
import { getPersonal, reloadPersonal, saveButton, saveName, type PersonalButton } from '../lib/personal'

const water: PersonalButton = { kind: 'word', id: 'own-water', page: 'favorites', place: { row: 1, column_from_right: 1 }, item: 'food-water' }
const device = navigator as unknown as Record<string, unknown>

/** The files that were handed over. */
let given: File[]
beforeEach(() => {
  reloadPersonal()
  reloadHistory()
  given = []
  URL.createObjectURL = (file) => {
    given.push(file as File)
    return 'blob:x'
  }
  URL.revokeObjectURL = () => {}
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  for (const name of ['standalone', 'canShare', 'share']) delete device[name]
})

const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
async function open() {
  render(<App />)
  await press('تنظیمات')
  await press('پشتیبان')
}
const choose = (file: File) => userEvent.upload(screen.getByLabelText('فایل رو انتخاب کن'), file)

async function backupOf(withHistory: boolean) {
  saveButton(water)
  saveName({ text: 'مکس' })
  remember([{ kind: 'text', id: 'typed', text: 'راز' }], true, 1_700_000_000_000)
  await open()
  const history = screen.getByRole('switch', { name: 'تاریخچه هم توش باشه' })
  expect(history.getAttribute('aria-checked')).toBe('false')
  if (withHistory) await userEvent.click(history)
  await press('فایل پشتیبان بساز')
  await userEvent.click(await screen.findByRole('button', { name: 'فایل رو ذخیره کن' }))
}
function newDevice() {
  localStorage.clear()
  localStorage.setItem('farsi-aac:welcomed', 'true')
  reloadPersonal()
  reloadHistory()
  document.body.innerHTML = ''
}

it('saves a file without the history, and says so', async () => {
  await backupOf(false)
  expect(screen.getByText('بدون تاریخچه')).toBeTruthy()
  expect(document.querySelector('.backup .state')!.textContent).toContain('دانلودهات')
  expect(await given[0]!.text()).not.toContain('راز')
  expect((await readBackup(given[0]!)).buttons).toHaveLength(1)
})

it('says what will happen, and does it only after a second press', async () => {
  await backupOf(true)
  newDevice()
  await open()
  await choose(given[0]!)
  const list = await screen.findByText('کارت‌هایی که اضافه می‌شن: ۱')
  expect(within(list.parentElement!).getByText('پیام‌هایی که به تاریخچه اضافه می‌شن: ۱')).toBeTruthy()
  expect(within(list.parentElement!).getByText('اسمت می‌شه «مکس».')).toBeTruthy()
  expect(getPersonal().buttons).toEqual([])
  await press('برشون گردون')
  await screen.findByText('تموم شد. همه‌شون اینجان.')
  expect(getPersonal()).toMatchObject({ name: { text: 'مکس' }, buttons: [water] })
})

it('keeps the settings of someone who has their own cards, unless they want the file’s', async () => {
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ size: 'large' }))
  await backupOf(false)
  newDevice()
  saveButton({ ...water, id: 'own-2' })
  const saved = () => (JSON.parse(localStorage.getItem('farsi-aac:settings')!) as { size: string }).size
  await open()
  await choose(given[0]!)
  const settings = await screen.findByRole('switch', { name: 'تنظیمات هم مثل فایل بشه' })
  expect(settings.getAttribute('aria-checked')).toBe('false')
  await press('برشون گردون')
  await screen.findByText('تموم شد. همه‌شون اینجان.')
  expect(saved()).toBe('normal')
  await choose(given[0]!)
  await screen.findByText('همه‌ی چیزهای این فایل همین الان هم اینجان.')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'برشون گردون' }).disabled).toBe(true)
  await userEvent.click(screen.getByRole('switch', { name: 'تنظیمات هم مثل فایل بشه' }))
  await press('برشون گردون')
  await waitFor(() => expect(saved()).toBe('large'))
})

it('explains a wrong file, and changes nothing', async () => {
  saveButton(water)
  await open()
  await choose(new File(['hello'], 'photo.jpg'))
  expect((await screen.findByRole('alert')).textContent).toContain('پشتیبان این برنامه نیست')
  expect(getPersonal().buttons).toEqual([water])
})

it('uses the share sheet on an iPhone, and a download when that fails', async () => {
  device.standalone = true
  device.canShare = () => true
  const share = vi.fn<(data: { files: File[] }) => Promise<void>>()
  device.share = share
  share.mockRejectedValueOnce(new DOMException('No', 'AbortError'))
  await backupOf(false)
  // Only the file, because a title would be saved as a second one.
  expect(Object.keys(share.mock.calls[0]![0])).toEqual(['files'])
  expect(document.querySelector('.backup .state')!.textContent).toContain('هنوز ذخیره نشده')
  share.mockResolvedValueOnce()
  await press('فایل رو ذخیره کن')
  expect(document.querySelector('.backup .state')!.textContent).toContain('Files')
  share.mockRejectedValueOnce(new DOMException('No', 'NotAllowedError'))
  await press('فایل رو ذخیره کن')
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(given).toEqual([])
  await press('فایل رو ذخیره کن')
  expect(given).toHaveLength(1)
})
