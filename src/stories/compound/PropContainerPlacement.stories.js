import { expect, within } from 'storybook/test'

import PropContainer from '../../ui/compound/PropContainer'
import Prop from '../../ui/views/common/renderProp'

const propContainerPlacementStories = {
  title: 'Compound/PropContainerPlacement',
  component: PropContainer,
  parameters: { layoutWidth: 'full' },
}

export default propContainerPlacementStories

const help = 'Turns the feature on or off.'
const types = [
  'vertical',
  'titled',
  'untitled',
  'minimal',
  'horizontal',
  'none',
]
const placements = ['topLeft', 'center', 'bottomRight']
// Containers without a box (`none`) have no room for a help button
const helpCases = (type) => (type === 'none' ? [false] : [false, true])

const getId = (type, withHelp, placement) =>
  `${type}-${withHelp ? 'help' : 'nohelp'}-${placement}`

// A layout grid cell taller and wider than the prop, as when taller siblings
// stretch a row: there is room for `placement` to move the prop
const Cell = ({ type, withHelp, placement }) => (
  <div
    data-testid={getId(type, withHelp, placement)}
    style={{ display: 'grid', height: 200 }}
  >
    <Prop
      prop={{
        id: getId(type, withHelp, placement),
        name: `${type} ${placement}`,
        type: 'toggle',
        container: type,
        enabled: true,
        value: true,
        placement,
        ...(withHelp && { help }),
      }}
      currentVal={true}
      onChange={() => {}}
    />
  </div>
)

const center = (rect) => ({
  x: (rect.left + rect.right) / 2,
  y: (rect.top + rect.bottom) / 2,
})

export const StretchedCells = {
  render: () => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 320px)',
        gap: 16,
        padding: 16,
      }}
    >
      {types.flatMap((type) =>
        helpCases(type).flatMap((withHelp) =>
          placements.map((placement) => (
            <Cell
              key={getId(type, withHelp, placement)}
              {...{ type, withHelp, placement }}
            />
          ))
        )
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const getProp = (id) =>
      canvas.getByTestId(id).querySelector('.MuiFormControl-root')
    for (const type of types) {
      for (const withHelp of helpCases(type)) {
        const [first, middle, last] = placements.map((placement) =>
          center(
            getProp(getId(type, withHelp, placement)).getBoundingClientRect()
          )
        )
        // The prop moves down and right from `topLeft` to `bottomRight`
        await expect(middle.y - first.y).toBeGreaterThan(10)
        await expect(last.y - middle.y).toBeGreaterThan(10)
        await expect(middle.x - first.x).toBeGreaterThan(10)
        await expect(last.x - middle.x).toBeGreaterThan(10)
        // The help button stays centered on the prop (it sits in the top-right
        // corner of vertical containers, which have a header)
        if (!withHelp || type === 'vertical' || type === 'titled') continue
        for (const placement of placements) {
          const id = getId(type, withHelp, placement)
          const button = within(canvas.getByTestId(id)).getByRole('button', {
            name: 'info',
          })
          const offset =
            center(button.getBoundingClientRect()).y -
            center(getProp(id).getBoundingClientRect()).y
          await expect(Math.abs(offset)).toBeLessThanOrEqual(1)
        }
      }
    }
  },
}
