// A narrow screen, or bigger buttons, show a few of the ten columns at a time.
// Rows and columns keep their order, so a button is always in the same place for
// the size that a person uses.
import type { ButtonSize } from './storage'

export const allColumns = 10
const onPhone: Record<ButtonSize, number> = { normal: 5, large: 4, largest: 3 }
const onTablet: Record<ButtonSize, number> = { normal: 10, large: 5, largest: 4 }

export const columnsAtOnce = (size: ButtonSize, isPhone: boolean) => (isPhone ? onPhone : onTablet)[size]
export const screenCount = (columns: number) => Math.ceil(allColumns / columns)
/** Which screen a column is on, from 1. */
export const screenOf = (column: number, columns: number) => Math.ceil(column / columns)
