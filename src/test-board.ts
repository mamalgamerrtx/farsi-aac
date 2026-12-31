import { screen, within } from '@testing-library/react'

/** What can be pressed under the row that is always there: the words, or a panel in their place, and the steps below. */
export function onBoard(name: string | RegExp) {
  const steps = screen.queryByRole('navigation', { name: /^(قدم‌ها|Steps)$/ })
  const step = steps && within(steps).queryByRole('button', { name })
  return step ?? within(screen.getByRole('main')).getByRole('button', { name })
}
