import { expect, within } from 'storybook/test'

import { renderPropsLayout } from '../../ui/views/common/renderLayout'

const layoutFillStories = {
  title: 'Compound/LayoutFill',
  parameters: { layoutWidth: 'full' },
}

export default layoutFillStories

const toggle = (id, extra = {}) => ({
  id,
  name: `Prop ${id.toUpperCase()}`,
  type: 'toggle',
  enabled: true,
  value: true,
  ...extra,
})

// `a` is placed by the layout, `d` is hidden, and `b`, `c` and `e` are left
// out of it, so they fill the grids without `data`
const items = {
  a: toggle('a'),
  b: toggle('b'),
  c: toggle('c'),
  d: toggle('d', { display: false }),
  e: toggle('e'),
}

const cases = {
  // The first grid fits one prop, so the second one takes the rest
  split: {
    first: { numColumns: 1, numRows: 1 },
    second: { numColumns: 1 },
    expected: [['a'], ['b'], ['c', 'e']],
  },
  // Props that no grid without `data` has room for are not shown
  allFixed: {
    first: { numColumns: 1, numRows: 1 },
    second: { numColumns: 1, numRows: 1 },
    expected: [['a'], ['b'], ['c']],
  },
  // An `auto` grid takes every prop left, so the next one stays empty
  takeAll: {
    first: { numColumns: 1 },
    second: { numColumns: 1 },
    expected: [['a'], ['b', 'c', 'e'], []],
  },
}

// Ids of the props rendered in a grid cell, from their names
const getPropIds = (cell) =>
  Object.keys(items).filter((id) =>
    cell.textContent.includes(`Prop ${id.toUpperCase()}`)
  )

export const SiblingGrids = {
  render: () => (
    <div style={{ padding: 16 }}>
      {Object.entries(cases).map(([caseId, { first, second }]) => (
        <div key={caseId} data-testid={caseId}>
          {renderPropsLayout({
            layout: {
              type: 'grid',
              numColumns: 3,
              data: {
                a: { type: 'item', itemId: 'a' },
                g1: { type: 'grid', ...first },
                g2: { type: 'grid', ...second },
              },
            },
            items,
            onChangeProp: () => () => {},
          })}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const [caseId, { expected }] of Object.entries(cases)) {
      const grid = within(canvasElement).getByTestId(caseId).firstElementChild
      await expect([...grid.children].map(getPropIds)).toEqual(expected)
    }
  },
}
