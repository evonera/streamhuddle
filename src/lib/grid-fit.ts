const ASPECT = 16 / 9

/** Gap between grid cells in px; matches Tailwind's `gap-1`. */
export const GRID_GAP = 4

/** Below this width a player is too small to follow, so the grid scrolls instead. */
export const MIN_CELL_WIDTH = 320

export interface GridFit {
  cols: number
  cellWidth: number
  cellHeight: number
}

/**
 * Pick the column count that gives `count` cells the largest 16:9 size inside a
 * `width` × `height` area. When even the best fit is narrower than
 * MIN_CELL_WIDTH, cells keep a readable size and the rows overflow vertically.
 */
export function fitGrid(count: number, width: number, height: number): GridFit {
  const widthFor = (cols: number) => (width - GRID_GAP * (cols - 1)) / cols

  let cols = 1
  let cellWidth = 0
  for (let c = 1; c <= count; c++) {
    const rows = Math.ceil(count / c)
    const rowHeight = (height - GRID_GAP * (rows - 1)) / rows
    const candidate = Math.min(widthFor(c), rowHeight * ASPECT)
    if (candidate > cellWidth) {
      cols = c
      cellWidth = candidate
    }
  }

  const minWidth = Math.min(MIN_CELL_WIDTH, width)
  if (cellWidth < minWidth) {
    cols = Math.max(1, Math.min(count, Math.floor((width + GRID_GAP) / (MIN_CELL_WIDTH + GRID_GAP))))
    // Fill the row, but never make a single cell taller than the visible area.
    cellWidth = Math.max(minWidth, Math.min(widthFor(cols), height * ASPECT))
  }

  const rounded = Math.floor(cellWidth)
  return { cols, cellWidth: rounded, cellHeight: Math.floor(rounded / ASPECT) }
}
