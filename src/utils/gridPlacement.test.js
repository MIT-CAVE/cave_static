import { describe, expect, it } from 'vitest'

import {
  getGridPlacement,
  getStyleLines,
  omitGridPlacement,
} from './gridPlacement'

describe('getStyleLines', () => {
  it('reads the longhands as one line each', () => {
    expect(
      getStyleLines({ gridColumnStart: 2, gridColumnEnd: 'span 2' })
    ).toEqual({ column: { start: 2, end: 'span 2' }, row: {} })
  })

  it('reads a two-line shorthand as both lines', () => {
    expect(getStyleLines({ gridRow: '2 / span 3' })).toEqual({
      column: {},
      row: { start: '2', end: 'span 3' },
    })
  })

  it('reads a bare span as the end line only', () => {
    expect(getStyleLines({ gridColumn: 'span 2' }).column).toEqual({
      end: 'span 2',
    })
    expect(getStyleLines({ gridColumn: '2 span' }).column).toEqual({
      end: '2 span',
    })
  })

  it('reads a single line as the start line only', () => {
    expect(getStyleLines({ gridColumn: '3' }).column).toEqual({ start: '3' })
    expect(getStyleLines({ gridColumn: 3 }).column).toEqual({ start: '3' })
    expect(getStyleLines({ gridColumn: 'auto' }).column).toEqual({
      start: 'auto',
    })
  })

  it('reads a single name as both lines', () => {
    expect(getStyleLines({ gridColumn: 'kpi' }).column).toEqual({
      start: 'kpi',
      end: 'kpi',
    })
  })

  it('reads all four lines from `gridArea`, completing them as CSS does', () => {
    expect(getStyleLines({ gridArea: 'kpi' })).toEqual({
      column: { start: 'kpi', end: 'kpi' },
      row: { start: 'kpi', end: 'kpi' },
    })
    expect(getStyleLines({ gridArea: '1 / 2 / 3 / 4' })).toEqual({
      column: { start: '2', end: '4' },
      row: { start: '1', end: '3' },
    })
    expect(getStyleLines({ gridArea: '2 / 3' })).toEqual({
      column: { start: '3', end: 'auto' },
      row: { start: '2', end: 'auto' },
    })
    expect(getStyleLines({ gridArea: 'a / b' })).toEqual({
      column: { start: 'b', end: 'b' },
      row: { start: 'a', end: 'a' },
    })
  })

  it('lets the more specific property win regardless of key order', () => {
    const lines = { column: { start: 3, end: 'span 2' }, row: {} }
    expect(
      getStyleLines({ gridColumnStart: 3, gridColumn: '2 / span 2' })
    ).toEqual(lines)
    expect(
      getStyleLines({ gridColumn: '2 / span 2', gridColumnStart: 3 })
    ).toEqual(lines)
    expect(
      getStyleLines({ gridColumn: '2 / span 1', gridArea: '1 / 1 / 2 / 4' })
        .column
    ).toEqual({ start: '2', end: 'span 1' })
  })

  it('ignores unset and malformed values', () => {
    const empty = { column: {}, row: {} }
    expect(getStyleLines(undefined)).toEqual(empty)
    expect(getStyleLines({ gridColumnStart: undefined })).toEqual(empty)
    expect(getStyleLines({ gridColumn: '' })).toEqual(empty)
    expect(getStyleLines({ gridColumn: '1 / 2 / 3' })).toEqual(empty)
    expect(getStyleLines({ gridArea: '1 / 2 / 3 / 4 / 5' })).toEqual(empty)
    expect(getStyleLines({ gridArea: '1 / / 3' })).toEqual(empty)
  })

  it('keeps line values it does not interpret', () => {
    expect(getStyleLines({ gridColumn: '-1 / kpi-end' }).column).toEqual({
      start: '-1',
      end: 'kpi-end',
    })
  })
})

describe('getGridPlacement', () => {
  it('places with the layout keys alone', () => {
    expect(getGridPlacement({ column: 2, row: 1 })).toEqual({
      gridColumnStart: 2,
      gridRowStart: 1,
    })
  })

  it('specifies nothing without keys or styles', () => {
    expect(getGridPlacement({})).toEqual({})
  })

  it('never lets undefined keys overwrite a style', () => {
    expect(
      getGridPlacement({
        column: undefined,
        style: { gridColumnStart: 2, gridColumnEnd: 'span 2' },
      })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 2' })
  })

  it('combines a key with a bare span', () => {
    expect(
      getGridPlacement({ column: 2, style: { gridColumn: 'span 2' } })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 2' })
  })

  it('lets a style override keys line by line', () => {
    expect(
      getGridPlacement({ column: 2, style: { gridColumn: '3 / span 1' } })
    ).toEqual({ gridColumnStart: '3', gridColumnEnd: 'span 1' })
    expect(
      getGridPlacement({ column: 2, style: { gridColumnEnd: 'span 3' } })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 3' })
  })

  it('keeps the axes independent', () => {
    expect(
      getGridPlacement({ row: 2, style: { gridColumn: '2 / span 2' } })
    ).toEqual({
      gridColumnStart: '2',
      gridColumnEnd: 'span 2',
      gridRowStart: 2,
    })
  })

  it('lets a named area override both axes', () => {
    expect(
      getGridPlacement({ column: 2, row: 1, style: { gridArea: 'kpi' } })
    ).toEqual({
      gridColumnStart: 'kpi',
      gridColumnEnd: 'kpi',
      gridRowStart: 'kpi',
      gridRowEnd: 'kpi',
    })
  })

  it('ranks a prop-level style below the keys', () => {
    expect(
      getGridPlacement({
        column: 2,
        propLevelStyle: { gridColumn: '3 / span 1' },
      })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 1' })
  })

  it('applies a prop-level style alone', () => {
    expect(
      getGridPlacement({ propLevelStyle: { gridColumn: '2 / span 2' } })
    ).toEqual({ gridColumnStart: '2', gridColumnEnd: 'span 2' })
  })

  it('ranks the item style above a prop-level style', () => {
    expect(
      getGridPlacement({
        propLevelStyle: { gridColumn: '3 / span 1' },
        style: { gridColumnEnd: 'span 2' },
      })
    ).toEqual({ gridColumnStart: '3', gridColumnEnd: 'span 2' })
  })
})

describe('omitGridPlacement', () => {
  it('removes only the placement keys', () => {
    expect(
      omitGridPlacement({
        gridArea: 'kpi',
        gridColumn: '1 / 3',
        gridRowEnd: 'span 2',
        width: 200,
        gridTemplateColumns: '1fr 1fr',
      })
    ).toEqual({ width: 200, gridTemplateColumns: '1fr 1fr' })
  })

  it('keeps a missing style missing', () => {
    expect(omitGridPlacement(undefined)).toBeUndefined()
    expect(omitGridPlacement(null)).toBeNull()
  })
})
