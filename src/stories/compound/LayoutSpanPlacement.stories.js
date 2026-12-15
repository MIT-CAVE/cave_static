import { expect, spyOn, within } from 'storybook/test'

import { renderPropsLayout } from '../../ui/views/common/renderLayout'

const layoutSpanPlacementStories = {
  title: 'Compound/LayoutSpanPlacement',
  parameters: { layoutWidth: 'full' },
}

export default layoutSpanPlacementStories

const COLUMN_WIDTH = 250

const toggle = (id, extra = {}) => ({
  id,
  name: id,
  type: 'toggle',
  enabled: true,
  value: true,
  ...extra,
})

// Where the placement styles live: the grid child is the container, the prop
// itself (no container), or a nested grid
const locations = {
  container: ({ keys, style, propLevel }) => ({
    items: { x: toggle('x', propLevel && { containerStyle: propLevel }) },
    data: {
      x: { type: 'item', itemId: 'x', ...keys, containerStyle: style },
    },
  }),
  prop: ({ keys, style, propLevel }) => ({
    items: {
      x: toggle('x', { container: 'none', propStyle: propLevel }),
    },
    data: { x: { type: 'item', itemId: 'x', ...keys, propStyle: style } },
  }),
  grid: ({ keys, style }) => ({
    items: { x: toggle('x') },
    data: {
      sub: {
        type: 'grid',
        ...keys,
        style,
        data: { x: { type: 'item', itemId: 'x' } },
      },
    },
  }),
}

// Each variant places one grid child in a 4-column grid. `expected` is the
// column it should start at and the number of columns it should span.
const variants = {
  // Canonical keys
  keysOnly: {
    keys: { column: 2, columnSpan: 2 },
    expected: [2, 2],
  },
  spanKeyOnly: { keys: { columnSpan: 2 }, expected: [1, 2] },
  // Escape hatches alone
  shorthand: {
    style: { gridColumn: '2 / span 2' },
    expected: [2, 2],
  },
  longhands: {
    style: { gridColumnStart: 2, gridColumnEnd: 'span 2' },
    expected: [2, 2],
  },
  gridArea: { style: { gridArea: 'wide' }, expected: [2, 2] },
  // A key on one axis, an escape hatch on the other
  mixedAxes: {
    keys: { row: 1 },
    style: { gridColumn: '2 / span 2' },
    expected: [2, 2],
  },
  // A key and an escape hatch on the same axis: line by line
  keyBareSpan: {
    keys: { column: 2 },
    style: { gridColumn: 'span 2' },
    expected: [2, 2],
  },
  styleOverridesKeys: {
    keys: { column: 2, columnSpan: 2 },
    style: { gridColumn: '3 / span 1' },
    expected: [3, 1],
  },
  styleOverridesEnd: {
    keys: { column: 2, columnSpan: 2 },
    style: { gridColumnEnd: 'span 3' },
    expected: [2, 3],
  },
  // Within one style, the more specific property wins regardless of key order
  longhandBeatsShorthand: {
    style: { gridColumnStart: 3, gridColumn: '2 / span 2' },
    expected: [3, 2],
  },
  // Prop-level styles: they apply alone, and layout keys override them
  propLevelOnly: {
    propLevel: { gridColumn: '2 / span 2' },
    expected: [2, 2],
    locations: ['container', 'prop'],
  },
  keysOverridePropLevel: {
    keys: { column: 2, columnSpan: 2 },
    propLevel: { gridColumn: '3 / span 1' },
    expected: [2, 2],
    locations: ['container', 'prop'],
  },
}

const cases = Object.entries(variants).flatMap(([variant, spec]) =>
  (spec.locations ?? Object.keys(locations)).map((location) => ({
    id: `${location}-${variant}`,
    ...spec,
    ...locations[location](spec),
  }))
)

const rootLayout = (data) => ({
  type: 'grid',
  numColumns: 4,
  numRows: 1,
  style: {
    gridTemplateColumns: `repeat(4, ${COLUMN_WIDTH}px)`,
    gridTemplateAreas: '". wide wide ."',
    gap: 0,
    outline: '1px dashed gray',
  },
  data,
})

const measure = (grid, child) => {
  const gridRect = grid.getBoundingClientRect()
  const rect = child.getBoundingClientRect()
  return [
    Math.round((rect.left - gridRect.left) / COLUMN_WIDTH) + 1,
    Math.round(rect.width / COLUMN_WIDTH),
  ]
}

export const SpanMatrix = {
  render: () => (
    <div style={{ display: 'grid', gap: 24, padding: 16 }}>
      {cases.map(({ id, items, data }) => (
        <div key={id} data-testid={id}>
          {renderPropsLayout({
            layout: rootLayout(data),
            items,
            onChangeProp: () => () => {},
          })}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const { id, expected } of cases) {
      const grid = canvas.getByTestId(id).firstElementChild
      const actual = measure(grid, grid.firstElementChild)
      await expect({ id, actual }).toEqual({ id, actual: expected })
    }
  },
}

const ROW_HEIGHT = 150

// The row axis, in a 1-column grid with 4 rows. `expected` is the row the
// grid child should start at and the number of rows it should span.
const rowVariants = {
  keys: { keys: { row: 2, rowSpan: 2 }, expected: [2, 2] },
  shorthand: { style: { gridRow: '2 / span 2' }, expected: [2, 2] },
  longhands: {
    style: { gridRowStart: 2, gridRowEnd: 'span 2' },
    expected: [2, 2],
  },
  keyBareSpan: {
    keys: { row: 2 },
    style: { gridRow: 'span 2' },
    expected: [2, 2],
  },
  styleOverridesKeys: {
    keys: { row: 2, rowSpan: 2 },
    style: { gridRow: '3 / span 1' },
    expected: [3, 1],
  },
  mixedAxes: {
    keys: { column: 1 },
    style: { gridRow: '2 / span 2' },
    expected: [2, 2],
  },
}

const rowCases = Object.entries(rowVariants).flatMap(([variant, spec]) =>
  Object.entries(locations).map(([location, build]) => ({
    id: `${location}-row-${variant}`,
    expected: spec.expected,
    ...build(spec),
  }))
)

export const RowMatrix = {
  render: () => (
    <div style={{ display: 'grid', gap: 24, padding: 16 }}>
      {rowCases.map(({ id, items, data }) => (
        <div key={id} data-testid={id}>
          {renderPropsLayout({
            layout: {
              type: 'grid',
              numColumns: 1,
              numRows: 4,
              style: {
                gridTemplateColumns: `${COLUMN_WIDTH}px`,
                gridTemplateRows: `repeat(4, ${ROW_HEIGHT}px)`,
                gap: 0,
                outline: '1px dashed gray',
              },
              data,
            },
            items,
            onChangeProp: () => () => {},
          })}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const { id, expected } of rowCases) {
      const grid = canvas.getByTestId(id).firstElementChild
      const gridRect = grid.getBoundingClientRect()
      const rect = grid.firstElementChild.getBoundingClientRect()
      const actual = [
        Math.round((rect.top - gridRect.top) / ROW_HEIGHT) + 1,
        Math.round(rect.height / ROW_HEIGHT),
      ]
      await expect({ id, actual }).toEqual({ id, actual: expected })
    }
  },
}

// With `numColumns`/`numRows` set to `"auto"`, the grid must declare enough
// tracks for every span, whether it comes from keys or escape hatches
const autoSizeCases = {
  escapeHatch: {
    data: {
      a: { type: 'item', itemId: 'a', column: 1, row: 1 },
      b: {
        type: 'item',
        itemId: 'b',
        row: 1,
        containerStyle: { gridColumn: '2 / span 2' },
      },
    },
    expected: { columns: 3, rows: 1 },
  },
  columnSpanKey: {
    data: {
      a: { type: 'item', itemId: 'a', column: 1, row: 1 },
      b: { type: 'item', itemId: 'b', column: 2, row: 1, columnSpan: 2 },
    },
    expected: { columns: 3, rows: 1 },
  },
  rowSpanKey: {
    data: {
      a: { type: 'item', itemId: 'a', column: 1, row: 1 },
      b: { type: 'item', itemId: 'b', column: 1, row: 2, rowSpan: 2 },
    },
    expected: { columns: 1, rows: 3 },
  },
  autoPlacedSpan: {
    data: {
      a: { type: 'item', itemId: 'a' },
      b: { type: 'item', itemId: 'b', columnSpan: 3 },
    },
    expected: { columns: 3, rows: 2 },
  },
  noSpans: {
    data: {
      a: { type: 'item', itemId: 'a' },
      b: { type: 'item', itemId: 'b' },
      c: { type: 'item', itemId: 'c' },
      d: { type: 'item', itemId: 'd' },
    },
    expected: { columns: 2, rows: 2 },
  },
}

// The track count the grid declares. The computed value also lists implicit
// tracks, so the declared one is read from the grid's own style rule.
const getDeclaredTracks = (grid, property) => {
  const template = [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .find(
      (rule) =>
        rule.selectorText &&
        rule.style?.[property] &&
        grid.matches(rule.selectorText)
    )?.style[property]
  return Number(template?.match(/repeat\((\d+)/)?.[1])
}

const getComputedTracks = (grid, property) =>
  getComputedStyle(grid)[property].split(' ').filter(Boolean).length

export const AutoSize = {
  render: () => (
    <div style={{ display: 'grid', gap: 24, padding: 16 }}>
      {Object.entries(autoSizeCases).map(([id, { data }]) => (
        <div key={id} data-testid={id}>
          {renderPropsLayout({
            layout: { type: 'grid', data },
            items: {
              a: toggle('a'),
              b: toggle('b'),
              c: toggle('c'),
              d: toggle('d'),
            },
            onChangeProp: () => () => {},
          })}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const [id, { expected }] of Object.entries(autoSizeCases)) {
      const grid = canvas.getByTestId(id).firstElementChild
      const declared = {
        columns: getDeclaredTracks(grid, 'gridTemplateColumns'),
        rows: getDeclaredTracks(grid, 'gridTemplateRows'),
      }
      await expect({ id, declared }).toEqual({ id, declared: expected })
      // No child falls into implicit tracks
      const computed = {
        columns: getComputedTracks(grid, 'gridTemplateColumns'),
        rows: getComputedTracks(grid, 'gridTemplateRows'),
      }
      await expect({ id, computed }).toEqual({ id, computed: expected })
    }
  },
}

// Placement in `propStyle` has no effect when the prop has a container,
// because the container is the grid child. The renderer should warn.
export const PropStyleOnContainer = {
  beforeEach: () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    return () => warn.mockRestore()
  },
  render: () => (
    <div data-testid="propStyleOnContainer" style={{ padding: 16 }}>
      {renderPropsLayout({
        layout: rootLayout({
          x: {
            type: 'item',
            itemId: 'x',
            propStyle: { gridColumn: '2 / span 2' },
          },
        }),
        items: { x: toggle('x') },
        onChangeProp: () => () => {},
      })}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const grid = within(canvasElement).getByTestId(
      'propStyleOnContainer'
    ).firstElementChild
    // The container is auto-placed at column 1 without spanning
    await expect(measure(grid, grid.firstElementChild)).toEqual([1, 1])
    const warnings = console.warn.mock.calls.map(([message]) => String(message))
    await expect(warnings).toContainEqual(
      expect.stringContaining('sets grid placement in `propStyle`')
    )
  },
}

// Children that reach past a fixed `numColumns`, as in a pane whose root grid
// leaves `numColumns` unset (panes and modals then use 1). The renderer should
// warn instead of letting them fall into implicit tracks silently.
export const Overflow = {
  beforeEach: () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    return () => warn.mockRestore()
  },
  render: () => (
    <div data-testid="overflow" style={{ padding: 16 }}>
      {renderPropsLayout({
        layout: {
          type: 'grid',
          numColumns: 1,
          data: {
            a: { type: 'item', itemId: 'a', column: 1, row: 1 },
            b: { type: 'item', itemId: 'b', row: 2, columnSpan: 2 },
          },
        },
        items: { a: toggle('a'), b: toggle('b') },
        onChangeProp: () => () => {},
      })}
    </div>
  ),
  play: async () => {
    const warnings = console.warn.mock.calls.map(([message]) => String(message))
    await expect(warnings).toContainEqual(
      expect.stringContaining(
        'The root layout declares 1 column, but its children need 2'
      )
    )
  },
}

// Invalid span keys and malformed placement values are ignored, and the
// renderer should warn about them, for items and nested grids alike
export const IgnoredPlacement = {
  beforeEach: () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    return () => warn.mockRestore()
  },
  render: () => (
    <div data-testid="ignoredPlacement" style={{ padding: 16 }}>
      {renderPropsLayout({
        layout: rootLayout({
          invalidSpan: {
            type: 'item',
            itemId: 'a',
            column: 2,
            row: 1,
            columnSpan: 0,
          },
          malformedGrid: {
            type: 'grid',
            style: { gridColumn: '1 / 2 / 3' },
            data: { b: { type: 'item', itemId: 'b' } },
          },
        }),
        items: { a: toggle('a', { name: 'Invalid span' }), b: toggle('b') },
        onChangeProp: () => () => {},
      })}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const warnings = console.warn.mock.calls.map(([message]) => String(message))
    await expect(warnings).toContainEqual(
      expect.stringMatching(/Layout "invalidSpan" .*columnSpan: 0/)
    )
    await expect(warnings).toContainEqual(
      expect.stringMatching(
        /Layout "malformedGrid" .*gridColumn: "1 \/ 2 \/ 3"/
      )
    )
    // The invalid span is ignored: the item keeps its column, without spanning
    const grid =
      within(canvasElement).getByTestId('ignoredPlacement').firstElementChild
    const [label] = within(grid).getAllByText('Invalid span')
    const item = [...grid.children].find((child) => child.contains(label))
    await expect(measure(grid, item)).toEqual([2, 1])
  },
}
