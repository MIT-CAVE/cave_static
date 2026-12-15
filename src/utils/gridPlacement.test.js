import { describe, expect, it, vi } from 'vitest'

import {
  getGridPlacement,
  getIgnoredPlacement,
  getStyleLines,
  getTrackExtent,
  hasGridPlacement,
  omitGridPlacement,
  warnIfPlacementIgnored,
  warnIfPlacementOverflows,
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
    expect(getStyleLines({ gridColumn: '2 /' })).toEqual(empty)
    expect(getStyleLines({ gridColumnStart: '1 / 3' })).toEqual(empty)
  })

  it('keeps lower-priority lines when a value is malformed', () => {
    expect(
      getGridPlacement({
        column: 2,
        columnSpan: 2,
        style: { gridColumn: '3 /' },
      })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 2' })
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

describe('getGridPlacement with span keys', () => {
  it('spans from the start keys', () => {
    expect(
      getGridPlacement({ column: 2, row: 1, columnSpan: 2, rowSpan: 3 })
    ).toEqual({
      gridColumnStart: 2,
      gridColumnEnd: 'span 2',
      gridRowStart: 1,
      gridRowEnd: 'span 3',
    })
  })

  it('auto-places a span without a start', () => {
    expect(getGridPlacement({ columnSpan: 2 })).toEqual({
      gridColumnEnd: 'span 2',
    })
    expect(getGridPlacement({ rowSpan: 2 })).toEqual({ gridRowEnd: 'span 2' })
  })

  it('keeps the axes independent', () => {
    expect(
      getGridPlacement({
        rowSpan: 2,
        style: { gridColumn: '2 / span 2' },
      })
    ).toEqual({
      gridColumnStart: '2',
      gridColumnEnd: 'span 2',
      gridRowEnd: 'span 2',
    })
  })

  it('lets a style override the span keys line by line', () => {
    const keys = { column: 2, columnSpan: 2 }
    expect(
      getGridPlacement({ ...keys, style: { gridColumn: '3 / span 1' } })
    ).toEqual({ gridColumnStart: '3', gridColumnEnd: 'span 1' })
    expect(
      getGridPlacement({ ...keys, style: { gridColumnEnd: 'span 3' } })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 3' })
    expect(getGridPlacement({ ...keys, style: { gridColumn: '3' } })).toEqual({
      gridColumnStart: '3',
      gridColumnEnd: 'span 2',
    })
    expect(getGridPlacement({ ...keys, style: { gridArea: 'kpi' } })).toEqual({
      gridColumnStart: 'kpi',
      gridColumnEnd: 'kpi',
      gridRowStart: 'kpi',
      gridRowEnd: 'kpi',
    })
  })

  it('ranks the span keys above a prop-level style', () => {
    expect(
      getGridPlacement({
        column: 2,
        columnSpan: 2,
        propLevelStyle: { gridColumn: '3 / span 1' },
      })
    ).toEqual({ gridColumnStart: 2, gridColumnEnd: 'span 2' })
    expect(
      getGridPlacement({
        columnSpan: 2,
        propLevelStyle: { gridColumn: '3 / span 1' },
      })
    ).toEqual({ gridColumnStart: '3', gridColumnEnd: 'span 2' })
  })

  it('ignores spans that are not positive integers', () => {
    for (const columnSpan of [0, -1, 1.5, '2', null, Number.NaN])
      expect(getGridPlacement({ column: 2, columnSpan })).toEqual({
        gridColumnStart: 2,
      })
  })

  it('keeps an explicit span of 1', () => {
    expect(
      getGridPlacement({
        columnSpan: 1,
        propLevelStyle: { gridColumn: '2 / span 2' },
      })
    ).toEqual({ gridColumnStart: '2', gridColumnEnd: 'span 1' })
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

describe('getTrackExtent', () => {
  const extent = (column) =>
    getTrackExtent(
      getGridPlacement({ style: { gridColumn: column } }),
      'column'
    )

  it('fixes the last track from a start and a span', () => {
    expect(extent('2 / span 2')).toEqual({ last: 3, size: 2 })
    expect(extent('2 / 2 span')).toEqual({ last: 3, size: 2 })
    expect(
      getTrackExtent(getGridPlacement({ column: 2, columnSpan: 3 }), 'column')
    ).toEqual({ last: 4, size: 3 })
  })

  it('fixes the last track from a start and an end line', () => {
    expect(extent('2 / 4')).toEqual({ last: 3, size: 2 })
    expect(extent('3')).toEqual({ last: 3, size: 1 })
  })

  it('fixes the last track from an end line alone', () => {
    expect(getTrackExtent({ gridColumnEnd: 4 }, 'column')).toEqual({
      last: 3,
      size: 1,
    })
    expect(
      getTrackExtent({ gridColumnStart: 'span 2', gridColumnEnd: 4 }, 'column')
    ).toEqual({ last: 3, size: 2 })
  })

  it('sizes auto-placed spans without fixing a track', () => {
    expect(
      getTrackExtent(getGridPlacement({ columnSpan: 2 }), 'column')
    ).toEqual({ last: 0, size: 2 })
    expect(getTrackExtent({}, 'column')).toEqual({ last: 0, size: 1 })
  })

  it('counts unresolvable lines as a single auto-placed track', () => {
    expect(extent('kpi')).toEqual({ last: 0, size: 1 })
    expect(extent('-1 / 1')).toEqual({ last: 0, size: 1 })
    expect(extent('auto / span kpi')).toEqual({ last: 0, size: 1 })
  })

  it('reads each axis separately', () => {
    const placement = getGridPlacement({ column: 1, row: 2, rowSpan: 2 })
    expect(getTrackExtent(placement, 'column')).toEqual({ last: 1, size: 1 })
    expect(getTrackExtent(placement, 'row')).toEqual({ last: 3, size: 2 })
  })
})

describe('getIgnoredPlacement', () => {
  it('lists invalid span keys', () => {
    expect(getIgnoredPlacement({ columnSpan: 0, rowSpan: '2' })).toEqual([
      ['columnSpan', 0],
      ['rowSpan', '2'],
    ])
    expect(getIgnoredPlacement({ columnSpan: 2 })).toEqual([])
  })

  it('lists malformed style values', () => {
    expect(
      getIgnoredPlacement({
        style: {
          gridColumn: '1 / 2 / 3',
          gridRowStart: '1 / 2',
          gridArea: '1 / 2',
          width: '1 / 2',
        },
      })
    ).toEqual([
      ['gridColumn', '1 / 2 / 3'],
      ['gridRowStart', '1 / 2'],
    ])
  })

  it('lists nothing without keys or styles', () => {
    expect(getIgnoredPlacement()).toEqual([])
    expect(getIgnoredPlacement({ style: { gridColumn: '' } })).toEqual([])
  })
})

describe('hasGridPlacement', () => {
  it('detects any placement property', () => {
    expect(hasGridPlacement({ gridRowEnd: 'span 2' })).toBe(true)
    expect(hasGridPlacement({ gridArea: 'kpi', width: 1 })).toBe(true)
    expect(hasGridPlacement({ width: 1, gridColumn: undefined })).toBe(false)
    expect(hasGridPlacement(undefined)).toBe(false)
  })
})

describe('warnIfPlacementIgnored', () => {
  it('warns once about invalid placement', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const args = { columnSpan: 0, style: { gridColumn: '1 / 2 / 3' } }
    warnIfPlacementIgnored('invalidItem', args)
    warnIfPlacementIgnored('invalidItem', args)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('"invalidItem"')
    expect(warn.mock.calls[0][0]).toContain('columnSpan: 0')
    expect(warn.mock.calls[0][0]).toContain('gridColumn: "1 / 2 / 3"')
    warn.mockRestore()
  })

  it('warns about malformed prop-level placement', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementIgnored('propLevelItem', {
      propLevelStyle: { gridRow: '1 / 2 / 3' },
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('gridRow: "1 / 2 / 3"')
    warn.mockRestore()
  })

  it('warns about placement in a style that is not the grid child', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementIgnored('inertItem', {
      inertStyles: { '`propStyle`': { gridColumn: '2 / span 2' } },
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('in `propStyle`')
    warn.mockRestore()
  })

  it('stays silent for valid placement', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementIgnored('validItem', {
      columnSpan: 2,
      style: { gridColumn: '2 / span 2' },
      propLevelStyle: { gridArea: 'kpi' },
      inertStyles: { '`propStyle`': { width: 200 } },
    })
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('warnIfPlacementOverflows', () => {
  const extent = (column, row) => ({
    column: getTrackExtent(getGridPlacement(column), 'column'),
    row: getTrackExtent(getGridPlacement(row), 'row'),
  })

  it('warns once when children reach past the declared columns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const args = {
      tracks: { column: 1, row: 2 },
      extents: [
        extent({ column: 1 }, {}),
        extent({ column: 2, columnSpan: 2 }, {}),
      ],
    }
    warnIfPlacementOverflows(undefined, args)
    warnIfPlacementOverflows(undefined, args)
    expect(warn).toHaveBeenCalledTimes(1)
    const [message] = warn.mock.calls[0]
    expect(message).toContain('The root layout declares 1 column')
    expect(message).toContain('need 3')
    expect(message).toContain('panes and modals use `numColumns: 1`')
    warn.mockRestore()
  })

  it('warns about auto-placed spans wider than the grid', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementOverflows('wideSpan', {
      tracks: { column: 2, row: 1 },
      extents: [extent({ columnSpan: 3 }, {})],
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain(
      'Layout "wideSpan" declares 2 columns, but its children need 3'
    )
    expect(warn.mock.calls[0][0]).not.toContain('panes and modals')
    warn.mockRestore()
  })

  it('warns about rows', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementOverflows('tallGrid', {
      tracks: { column: 1, row: 2 },
      extents: [extent({}, { row: 2, rowSpan: 2 })],
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('declares 2 rows')
    expect(warn.mock.calls[0][0]).toContain('`numRows`')
    warn.mockRestore()
  })

  it('stays silent when every child fits', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementOverflows('fits', {
      tracks: { column: 3, row: 2 },
      extents: [
        extent({ column: 2, columnSpan: 2 }, { row: 1, rowSpan: 2 }),
        extent({ columnSpan: 3 }, {}),
        extent({ style: { gridColumn: 'kpi' } }, {}),
      ],
    })
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('warnIfPlacementIgnored on the root layout', () => {
  it('names the root layout when it has no id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPlacementIgnored(undefined, { columnSpan: -2 })
    expect(warn.mock.calls[0][0]).toContain('The root layout has invalid')
    warn.mockRestore()
  })
})
