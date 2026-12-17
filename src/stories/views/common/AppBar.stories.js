import { Box } from '@mui/material'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { OverlayContainerContext } from '../../../ui/draggables'
import AppBar from '../../../ui/views/common/AppBar'
import { ModalContainerContext } from '../../../ui/views/common/BaseModal'
import Loader from '../../../ui/views/common/Loader'
import { LeftAppBar, Panes } from '../../../ui/views/common/renderAppBar'

const appBarStories = {
  title: 'Views/Common/AppBar',
  component: AppBar,
  parameters: {
    layoutWidth: '160px',
    layoutHeight: '520px',
  },
}

export default appBarStories

// One item of each type: built-in panes, a custom pane, a page, and a button
const appBar = {
  upperLeft: {
    session: { bar: 'upperLeft', icon: 'md/MdApi', type: 'session' },
    settings: {
      bar: 'upperLeft',
      icon: 'md/MdOutlineSettings',
      type: 'settings',
    },
    filterPane: { bar: 'upperLeft', icon: 'md/MdFilterAlt', type: 'pane' },
    mapPage: { bar: 'upperLeft', icon: 'md/MdMap', type: 'page' },
  },
  lowerLeft: {
    myCommandButton: {
      bar: 'lowerLeft',
      icon: 'md/MdBolt',
      type: 'button',
      apiCommand: 'myCommand',
    },
  },
}

export const Default = {
  render: () => (
    <AppBar
      {...{ appBar }}
      open={false}
      pin={false}
      side="left"
      source="left"
    />
  ),
  parameters: {
    initData: {
      panes: { data: { filterPane: { name: 'Filters', props: {} } } },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Pane items use the pane name, other items fall back to their key
    await expect(canvas.getByRole('tab', { name: 'Session' })).toBeVisible()
    await expect(canvas.getByRole('tab', { name: 'Settings' })).toBeVisible()
    await expect(canvas.getByRole('tab', { name: 'Filters' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'mapPage' })).toBeVisible()
    const button = canvas.getByRole('button', { name: 'myCommandButton' })
    await expect(button).toBeVisible()

    await userEvent.hover(button)
    await waitFor(() =>
      expect(
        within(document.body).getByRole('tooltip', { name: 'myCommandButton' })
      ).toBeVisible()
    )
  },
}

// An explicit `name` wins over the pane name, which wins over the item key
const namedAppBar = {
  upperLeft: {
    filterPane: {
      bar: 'upperLeft',
      icon: 'md/MdFilterAlt',
      type: 'pane',
      name: 'Filter the data',
    },
    mapPage: { bar: 'upperLeft', icon: 'md/MdMap', type: 'page', name: 'Map' },
  },
  lowerLeft: {
    myCommandButton: {
      bar: 'lowerLeft',
      icon: 'md/MdBolt',
      type: 'button',
      apiCommand: 'myCommand',
      name: 'Run the model',
    },
  },
}

export const WithNames = {
  render: () => (
    <AppBar
      appBar={namedAppBar}
      open={false}
      pin={false}
      side="left"
      source="left"
    />
  ),
  parameters: {
    initData: {
      panes: { data: { filterPane: { name: 'Filters', props: {} } } },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('tab', { name: 'Filter the data' })
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Map' })).toBeVisible()
    const button = canvas.getByRole('button', { name: 'Run the model' })
    await expect(button).toBeVisible()

    await userEvent.hover(button)
    await waitFor(() =>
      expect(
        within(document.body).getByRole('tooltip', { name: 'Run the model' })
      ).toBeVisible()
    )
  },
}

// Mirrors the layout in `App.js`: LeftAppBar beside the page column containing
// the Loader backdrop, the pass-through overlay above it, and the `contain:
// 'layout'` workspace holding Panes and the rest of the app.
const AppBarLoadingLayout = () => {
  const [workspace, setWorkspace] = useState(null)
  const [overlay, setOverlay] = useState(null)
  return (
    <Box sx={{ display: 'flex', height: '100vh', width: '100vw' }}>
      <LeftAppBar />
      <Box
        sx={{
          position: 'relative',
          flex: '1 1 auto',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: 0,
        }}
      >
        <Loader />
        <Box
          sx={{
            position: 'relative',
            flex: '1 1 auto',
            minHeight: 0,
            minWidth: 0,
          }}
        >
          <Box
            ref={setOverlay}
            sx={{
              position: 'absolute',
              inset: 0,
              zIndex: 2001,
              pointerEvents: 'none',
              contain: 'layout',
            }}
          />
          <Box
            ref={setWorkspace}
            sx={{
              position: 'relative',
              contain: 'layout',
              height: '100%',
            }}
          >
            <ModalContainerContext value={workspace}>
              <OverlayContainerContext value={overlay}>
                <Box data-testid="dashboard" sx={{ height: '100%' }} />
                <Panes />
              </OverlayContainerContext>
            </ModalContainerContext>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

const mockSessions = {
  session_id: 1,
  data: {
    team1: {
      teamId: 'team1',
      teamName: 'Team Alpha',
      teamCountSessions: 2,
      teamLimitSessions: 10,
      sessions: {
        1: {
          sessionId: '1',
          sessionName: 'Locked Session',
          sessionDescription: 'Currently running a long command',
        },
        2: {
          sessionId: '2',
          sessionName: 'Other Session',
          sessionDescription: 'Available session to jump to',
        },
      },
    },
  },
}

const hitAtCenter = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return document.elementFromPoint(left + width / 2, top + height / 2)
}

// The session button and session pane must stay reachable while the Loader
// overlay blocks the rest of the app
export const SessionUsableWhileLoading = {
  render: () => <AppBarLoadingLayout />,
  parameters: {
    layoutWidth: 'full',
    initData: {
      appBar: {
        data: {
          session: { bar: 'upperLeft', icon: 'md/MdApi', type: 'session' },
          settings: {
            bar: 'upperLeft',
            icon: 'md/MdOutlineSettings',
            type: 'settings',
          },
        },
        order: ['session', 'settings'],
      },
    },
    preloadedState: {
      utilities: {
        loading: {
          session_loading: true,
          data_loading: false,
        },
        sessions: mockSessions,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // The Loader opens after a short delay
    const backdrop = await waitFor(() => {
      const element = document.querySelector('.MuiBackdrop-root')
      expect(element).not.toBeNull()
      expect(getComputedStyle(element).visibility).toBe('visible')
      return element
    })

    // The session button is above the backdrop and enabled...
    const sessionTab = canvas.getByRole('tab', { name: 'Session' })
    expect(sessionTab).toBeEnabled()
    expect(sessionTab.contains(hitAtCenter(sessionTab))).toBe(true)

    // ...while other app bar buttons and the dashboard remain blocked
    const settingsTab = canvas.getByRole('tab', { name: 'Settings' })
    expect(settingsTab).toBeDisabled()
    expect(backdrop.contains(hitAtCenter(settingsTab))).toBe(true)
    expect(
      backdrop.contains(hitAtCenter(canvas.getByTestId('dashboard')))
    ).toBe(true)

    // Opening the session pane while loading keeps it interactive above the backdrop
    await userEvent.click(sessionTab)
    const otherSession = await canvas.findByText('Other Session')
    expect(otherSession).toBeVisible()
    expect(backdrop.contains(hitAtCenter(otherSession))).toBe(false)

    // Clicking away on the backdrop outside the pane closes the session pane
    const dashboard = canvas.getByTestId('dashboard')
    const { right, top, height } = dashboard.getBoundingClientRect()
    await userEvent.pointer({
      keys: '[MouseLeft]',
      coords: { x: right - 20, y: top + height / 2 },
    })
    await waitFor(() => expect(canvas.queryByText('Other Session')).toBeNull())
  },
}

// If the session button is not shown in the app bar, loading must not reveal it
export const SessionHiddenWhileLoading = {
  render: () => <AppBarLoadingLayout />,
  parameters: {
    layoutWidth: 'full',
    initData: {
      appBar: {
        data: {
          session: { bar: 'hidden' },
          settings: {
            bar: 'upperLeft',
            icon: 'md/MdOutlineSettings',
            type: 'settings',
          },
        },
        order: ['settings'],
      },
    },
    preloadedState: {
      utilities: {
        loading: {
          session_loading: true,
          data_loading: false,
        },
        sessions: mockSessions,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      const element = document.querySelector('.MuiBackdrop-root')
      expect(element).not.toBeNull()
      expect(getComputedStyle(element).visibility).toBe('visible')
    })

    expect(canvas.queryByRole('tab', { name: 'Session' })).toBeNull()
  },
}

// When session data has not arrived yet, the Session pane opens locally (even
// when paneState is synced) and shows a loading spinner instead of a blank pane
export const SessionPaneShowsSpinnerWhileFetching = {
  render: () => <AppBarLoadingLayout />,
  parameters: {
    layoutWidth: 'full',
    initData: {
      appBar: {
        data: {
          session: { bar: 'upperLeft', icon: 'md/MdApi', type: 'session' },
        },
        order: ['session'],
      },
    },
    preloadedState: {
      utilities: {
        loading: {
          session_loading: false,
          data_loading: false,
        },
        sessions: {
          session_id: 99,
          data: {},
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const sessionTab = canvas.getByRole('tab', { name: 'Session' })
    await userEvent.click(sessionTab)

    await expect(await canvas.findByRole('progressbar')).toBeVisible()

    // Clicking the Session tab again closes it cleanly
    await userEvent.click(sessionTab)
    await waitFor(() => expect(canvas.queryByRole('progressbar')).toBeNull())

    // Opening again and clicking away outside the pane closes it too
    await userEvent.click(sessionTab)
    await expect(await canvas.findByRole('progressbar')).toBeVisible()
    const dashboard = canvas.getByTestId('dashboard')
    const { right, top, height } = dashboard.getBoundingClientRect()
    await userEvent.pointer({
      keys: '[MouseLeft]',
      coords: { x: right - 20, y: top + height / 2 },
    })
    await waitFor(() => expect(canvas.queryByRole('progressbar')).toBeNull())
  },
}

// If a server pane (e.g. settings) was already open before opening the session
// pane during loading, closing the session pane must not uncover it
export const SessionCloseDoesNotUncoverPreviousPane = {
  render: () => <AppBarLoadingLayout />,
  parameters: {
    layoutWidth: 'full',
    initData: {
      appBar: {
        data: {
          session: { bar: 'upperLeft', icon: 'md/MdApi', type: 'session' },
          settings: {
            bar: 'upperLeft',
            icon: 'md/MdOutlineSettings',
            type: 'settings',
          },
        },
        order: ['session', 'settings'],
      },
      panes: {
        paneState: {
          left: { open: 'settings', pin: false },
        },
      },
    },
    preloadedState: {
      utilities: {
        loading: {
          session_loading: true,
          data_loading: false,
        },
        sessions: mockSessions,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      const element = document.querySelector('.MuiBackdrop-root')
      expect(element).not.toBeNull()
      expect(getComputedStyle(element).visibility).toBe('visible')
    })

    const sessionTab = canvas.getByRole('tab', { name: 'Session' })
    await userEvent.click(sessionTab)
    await expect(await canvas.findByText('Other Session')).toBeVisible()

    // Closing the session pane does not uncover the settings pane underneath
    await userEvent.click(sessionTab)
    await waitFor(() => expect(canvas.queryByText('Other Session')).toBeNull())
    expect(canvas.queryByText('Settings')).toBeNull()
  },
}
