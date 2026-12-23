import { describe, expect, test } from "vitest"

import { fitGrid, GRID_GAP, MIN_CELL_WIDTH } from "../../../src/lib/grid-fit"

function gridHeight(count: number, fit: ReturnType<typeof fitGrid>) {
  const rows = Math.ceil(count / fit.cols)
  return rows * fit.cellHeight + (rows - 1) * GRID_GAP
}

describe("fitGrid", () => {
  test("stacks three streams in a squarish area instead of making tall columns", () => {
    const fit = fitGrid(3, 770, 800)
    expect(fit.cols).toBe(1)
    expect(fit.cellWidth).toBeGreaterThan(400)
  })

  test("uses the width when the area is wide", () => {
    expect(fitGrid(2, 1400, 500).cols).toBe(2)
    expect(fitGrid(4, 1400, 800).cols).toBe(2)
  })

  test("cells are always 16:9, never overflow sideways, and never go below the minimum size", () => {
    for (const [width, height] of [[770, 800], [1420, 820], [1100, 500], [500, 900], [2500, 1300]]) {
      for (let count = 1; count <= 30; count++) {
        const fit = fitGrid(count, width, height)
        expect(Math.abs(fit.cellWidth / fit.cellHeight - 16 / 9)).toBeLessThan(0.02)
        expect(fit.cellWidth).toBeGreaterThanOrEqual(MIN_CELL_WIDTH)
        expect(fit.cols * fit.cellWidth + (fit.cols - 1) * GRID_GAP).toBeLessThanOrEqual(width)
      }
    }
  })

  test("one or two streams always fit without scrolling", () => {
    for (const [width, height] of [[770, 800], [1420, 820], [1100, 500], [500, 900]]) {
      for (const count of [1, 2]) {
        expect(gridHeight(count, fitGrid(count, width, height))).toBeLessThanOrEqual(height)
      }
    }
  })

  test("scrolls with readable cells when there are too many to fit", () => {
    const fit = fitGrid(20, 770, 800)
    expect(fit.cols).toBe(2)
    expect(fit.cellWidth).toBe(383)
    expect(gridHeight(20, fit)).toBeGreaterThan(800)
  })

  test("a very short area does not produce an oversized cell", () => {
    expect(fitGrid(1, 800, 150)).toEqual({ cols: 1, cellWidth: 320, cellHeight: 180 })
  })
})
