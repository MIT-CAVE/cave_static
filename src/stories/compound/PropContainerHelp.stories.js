import { expect, within } from 'storybook/test'

import PropContainer from '../../ui/compound/PropContainer'
import PropNumberField from '../../ui/compound/PropNumberField'

const propContainerHelpStories = {
  title: 'Compound/PropContainerHelp',
  component: PropContainer,
}

export default propContainerHelpStories

const numProp = {
  enabled: true,
  label: 'Volume',
  value: 125,
  minValue: 0,
  maxValue: 1000,
  step: 10,
}

const help = 'Sets the output volume.'
const types = ['untitled', 'minimal', 'horizontal', 'vertical', 'titled']

const Field = () => (
  <PropNumberField prop={numProp} currentVal={125} onChange={() => {}} />
)

// The bounds that clip `el`: its nearest ancestor with non-visible overflow
const getClipRect = (el, root) => {
  for (let node = el.parentElement; node && node !== root;) {
    if (getComputedStyle(node).overflow !== 'visible')
      return node.getBoundingClientRect()
    node = node.parentElement
  }
  return root.getBoundingClientRect()
}

const stretchedTypes = ['untitled', 'minimal', 'horizontal']

const centerY = (el) => {
  const { top, bottom } = el.getBoundingClientRect()
  return (top + bottom) / 2
}

// Distances from the container's edges to the field's visible border
const getInsets = (wrapper) => {
  const outer = wrapper.firstElementChild.getBoundingClientRect()
  const inner = wrapper
    .querySelector('.MuiOutlinedInput-root')
    .getBoundingClientRect()
  return {
    top: inner.top - outer.top,
    left: inner.left - outer.left,
    right: outer.right - inner.right,
  }
}

const overlaps = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

export const AllContainers = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {types.flatMap((type) =>
        [undefined, help].map((tooltipContent) => (
          <div
            key={`${type}-${!!tooltipContent}`}
            data-testid={`${type}-${tooltipContent ? 'help' : 'nohelp'}`}
          >
            <PropContainer
              title={`${type}${tooltipContent ? ' + help' : ''}`}
              {...{ type, tooltipContent }}
            >
              <Field />
            </PropContainer>
          </div>
        ))
      )}
      {/* Stretched by a taller sibling, as in a row of a layout grid */}
      {stretchedTypes.map((type) => (
        <div
          key={`${type}-stretched`}
          data-testid={`${type}-stretched`}
          style={{ height: 200 }}
        >
          <PropContainer
            title={`${type} + help (stretched)`}
            tooltipContent={help}
            style={{ height: '100%' }}
            {...{ type }}
          >
            <Field />
          </PropContainer>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const type of types) {
      // The help button never overlaps the field's outline
      const withHelp = canvas.getByTestId(`${type}-help`)
      const button = within(withHelp).getByRole('button', { name: 'info' })
      const outline = withHelp.querySelector('fieldset')
      await expect(
        overlaps(
          button.getBoundingClientRect(),
          outline.getBoundingClientRect()
        )
      ).toBe(false)
    }
    for (const type of types.filter((type) => type !== 'minimal')) {
      for (const suffix of ['help', 'nohelp']) {
        // The floating label and the keyboard toggler sit above the outline,
        // so the container must neither clip them nor let them stick out
        const wrapper = canvas.getByTestId(`${type}-${suffix}`)
        const container = wrapper.firstElementChild
        const label = wrapper.querySelector('label')
        const toggle = within(wrapper).getByRole('button', {
          name: 'Open keyboard',
        })
        for (const el of [label, toggle]) {
          const { top } = el.getBoundingClientRect()
          await expect(top).toBeGreaterThanOrEqual(
            getClipRect(el, container).top
          )
          await expect(top).toBeGreaterThanOrEqual(
            container.getBoundingClientRect().top
          )
        }
      }
    }
    for (const type of stretchedTypes) {
      // The help button stays centered on the field, not on the container
      const wrapper = canvas.getByTestId(`${type}-stretched`)
      const button = within(wrapper).getByRole('button', { name: 'info' })
      // Not the `fieldset`, which starts above the visible border (MUI notch)
      const input = wrapper.querySelector('.MuiOutlinedInput-root')
      await expect(
        Math.abs(centerY(button) - centerY(input))
      ).toBeLessThanOrEqual(1)
    }
    // Untitled is a vertical container without a header: same side paddings,
    // and the header's room above the content is down to the side padding
    const untitled = getInsets(canvas.getByTestId('untitled-nohelp'))
    const vertical = getInsets(canvas.getByTestId('vertical-nohelp'))
    await expect(untitled.left).toBeCloseTo(vertical.left, 0)
    await expect(untitled.right).toBeCloseTo(vertical.right, 0)
    await expect(untitled.top).toBeCloseTo(vertical.left, 0)
    // Horizontal keeps the same gap to the right of the prop
    const horizontal = getInsets(canvas.getByTestId('horizontal-nohelp'))
    await expect(horizontal.right).toBeCloseTo(vertical.right, 0)
    // Inline help buttons sit at the same distance from the container's edge
    const helpGap = (type) => {
      const wrapper = canvas.getByTestId(`${type}-help`)
      const button = within(wrapper).getByRole('button', { name: 'info' })
      return (
        wrapper.firstElementChild.getBoundingClientRect().right -
        button.getBoundingClientRect().right
      )
    }
    await expect(helpGap('horizontal')).toBeCloseTo(helpGap('untitled'), 0)
  },
}
