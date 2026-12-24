import { StrictMode } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { expect, fireEvent, waitFor } from 'storybook/test'

import { mutateLocal } from '../../../data/local'
import { selectCharts } from '../../../data/selectors'
import Dashboard from '../../../ui/views/dashboard/Dashboard'

// The size of the container of the dashboard, and so of the grid
const WIDTH = 816
const HEIGHT = 616
const setIsChartModalOpen = () => {}

const dashboardStories = {
  title: 'Views/Dashboard/Dashboard',
  component: Dashboard,
  parameters: {
    layoutWidth: 'full',
    initData: {
      pages: {
        currentPage: 'page',
        data: {
          page: {
            charts: {
              a: { type: 'groupedOutput' },
              b: { type: 'groupedOutput' },
            },
            pageLayout: ['a', null, 'b', null],
          },
        },
      },
    },
    preloadedState: { local: { settings: { editLayout: true, sync: {} } } },
  },
}

export default dashboardStories

// Stand-ins for the controls of the app that change what the grid shows
const Controls = () => {
  const dispatch = useDispatch()
  const charts = useSelector(selectCharts)
  const mutate = (path, value) =>
    dispatch(mutateLocal({ path, value, sync: false }))
  return (
    <>
      <button
        data-testid="edit"
        onClick={() => mutate(['settings', 'editLayout'], false)}
      />
      <button
        data-testid="maximize"
        onClick={() =>
          mutate(
            ['pages', 'data', 'page', 'charts', 'a', 'maximized'],
            !charts.a.maximized
          )
        }
      />
    </>
  )
}

const render = () => (
  <StrictMode>
    <Controls />
    <div style={{ width: WIDTH, height: HEIGHT, display: 'flex' }}>
      <Dashboard {...{ setIsChartModalOpen }} />
    </div>
  </StrictMode>
)

// What a user sees of a chart: where it is and which resize handles it has
// (the handles are visible without hovering over the chart)
const getItems = (canvasElement) => {
  const grid = canvasElement.querySelector('.react-grid-layout')
  const origin = grid.getBoundingClientRect()
  return [...grid.querySelectorAll(':scope > .react-grid-item')]
    .filter((item) => item.querySelector('.MuiPaper-root'))
    .map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return {
        element,
        rect: [x - origin.x, y - origin.y, width, height].map(Math.round),
        handles: [
          ...element.querySelectorAll(':scope > .react-resizable-handle'),
        ]
          .filter((handle) => {
            const { display, opacity } = getComputedStyle(handle)
            return display !== 'none' && opacity !== '0'
          })
          .map((handle) => handle.className.match(/handle-(\w+)/)[1])
          .sort()
          .join(''),
      }
    })
}

const waitForItems = async (canvasElement) => {
  await waitFor(() => expect(getItems(canvasElement)).toHaveLength(2))
  // Let the items finish moving to where they are
  await new Promise((resolve) => setTimeout(resolve, 400))
}

const drag = async (element, to) => {
  const { x, y, width, height } = element.getBoundingClientRect()
  const start = { clientX: x + width / 2, clientY: y + height / 2, button: 0 }
  fireEvent.mouseDown(element, start)
  for (let step = 1; step <= 10; step++) {
    fireEvent.mouseMove(document, {
      ...start,
      clientX: start.clientX + ((to.x - start.clientX) * step) / 10,
      clientY: start.clientY + ((to.y - start.clientY) * step) / 10,
    })
    await new Promise((resolve) => setTimeout(resolve, 16))
  }
  fireEvent.mouseUp(document, { ...start, clientX: to.x, clientY: to.y })
}

export const HandlesFollowTheLayout = {
  render,
  play: async ({ canvasElement }) => {
    await waitForItems(canvasElement)
    const [a, b] = getItems(canvasElement)
    expect([a.handles, b.handles]).toEqual(['e', 'e'])
    // Move `a` to the bottom-right cell: both charts now only grow upwards
    const { x, y } = canvasElement
      .querySelector('.react-grid-layout')
      .getBoundingClientRect()
    await drag(a.element, { x: x + WIDTH * 0.75, y: y + HEIGHT * 0.75 })
    await waitFor(() =>
      expect(getItems(canvasElement).map(({ handles }) => handles)).toEqual([
        'n',
        'n',
      ])
    )
  },
}

export const MaximizeAndEditMode = {
  render,
  play: async ({ canvasElement, canvas }) => {
    await waitForItems(canvasElement)
    expect(getItems(canvasElement).map(({ handles }) => handles)).toEqual([
      'e',
      'e',
    ])

    // Maximizing fills the grid and takes the handles away
    fireEvent.click(canvas.getByTestId('maximize'))
    await waitFor(() => {
      const items = getItems(canvasElement)
      expect(items).toHaveLength(1)
      expect(items[0].rect).toEqual([0, 0, WIDTH, HEIGHT])
      expect(items[0].handles).toBe('')
    })

    // Minimizing brings both charts and their handles back
    fireEvent.click(canvas.getByTestId('maximize'))
    await waitFor(() => {
      const items = getItems(canvasElement)
      expect(items).toHaveLength(2)
      expect(items.map(({ handles }) => handles)).toEqual(['e', 'e'])
    })

    // Leaving Edit Mode takes them away again
    fireEvent.click(canvas.getByTestId('edit'))
    await waitFor(() =>
      expect(getItems(canvasElement).map(({ handles }) => handles)).toEqual([
        '',
        '',
      ])
    )
  },
}
