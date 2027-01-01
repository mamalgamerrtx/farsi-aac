// Where each feeling stands on the map of bubbles. All four groups are on one map, so a finger
// can go from one to the next. Everything is counted in bubbles, and the screen decides their size.
import { groups, inGroup, type Group, type GroupId } from '../data/feelings'
import type { Item } from '../data/board'

export interface Spot {
  item: Item
  group: Group
  /** From the left and the top, both from 0. */
  x: number
  y: number
}

const columns = 6
const rows = 8
/** Rows lie in the gaps of the row above, so they are closer together than bubbles in a row. */
export const rowHeight = 0.9

/** The middle of each group, a little towards the middle of the map, so that the groups touch. */
const middles: Record<GroupId, [x: number, y: number]> = { highBad: [1.25, 1.5], highGood: [4.25, 1.5], lowBad: [1.25, 5.5], lowGood: [4.25, 5.5] }

function spotsOf(group: Group): Spot[] {
  const [middleX, middleY] = middles[group.id]
  const isLeft = middleX < columns / 2
  const isTop = middleY < rows / 2
  const places = Array.from({ length: columns * rows }, (_, i) => ({ column: i % columns, row: Math.floor(i / columns) }))
    .filter(({ column, row }) => column < columns / 2 === isLeft && row < rows / 2 === isTop)
    .map(({ column, row }) => ({ x: column + (row % 2) / 2, y: row * rowHeight }))
  const far = ({ x, y }: { x: number; y: number }, goalY: number) => Math.hypot(x - middleX, y - goalY * rowHeight)
  const items = inGroup(group.id)
  // The places nearest to the neighbors are filled first, so the map has no holes between its groups.
  const taken = places.sort((a, b) => far(a, middleY + (isTop ? 0.3 : -0.3)) - far(b, middleY + (isTop ? 0.3 : -0.3))).slice(0, items.length)
  // The first word of the group gets the place in its middle.
  const inside = [...taken].sort((a, b) => far(a, middleY) - far(b, middleY))
  return items.map((item, i) => ({ item, group, ...inside[i]! }))
}

export const spots: Spot[] = groups.flatMap(spotsOf)
export const firstOf = (group: GroupId) => spots.find((spot) => spot.group.id === group)!
export const spotOf = (id: string) => spots.find(({ item }) => item.id === id)

const edgeX = spots.map(({ x }) => x)
const edgeY = spots.map(({ y }) => y)
export const mapSize = { width: Math.max(...edgeX), height: Math.max(...edgeY) }

export interface Look { dx: number; dy: number; scale: number }
/** How much bigger the bubble in the middle is. */
const grows = 0.24
/**
 * What a bubble looks like at a distance from the middle of the screen, counted in bubbles.
 * The one in the middle is the biggest, and it pushes the others away as far as it grows.
 */
export function lookAt(x: number, y: number, flat = false): Look {
  if (flat) return { dx: 0, dy: 0, scale: 1 }
  const far = Math.hypot(x, y)
  const scale = 1 + grows * Math.max(0, 1 - far) - 0.1 * Math.min(1, Math.max(0, far - 1.3))
  const push = (grows / 2) * Math.min(1, far)
  return far === 0 ? { dx: 0, dy: 0, scale } : { dx: (x / far) * push, dy: (y / far) * push, scale }
}
