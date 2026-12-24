import { createTheme, Stack, ThemeProvider } from '@mui/material'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import { mutateLocal } from '../../data/local'
import { selectMirrorMode } from '../../data/selectors'
import NumberInput from '../../ui/compound/NumberInput'
import TextInput from '../../ui/compound/TextInput'
import BaseModal from '../../ui/views/common/BaseModal'
import { LeftAppBar, RightAppBar } from '../../ui/views/common/renderAppBar'

const mobileTheme = createTheme({
  components: {
    MuiUseMediaQuery: {
      defaultProps: {
        matchMedia: (query) =>
          window.matchMedia(
            query === '(max-width: 768px)' ? '(min-width: 0px)' : query
          ),
      },
    },
  },
})

const appBarData = {
  appBar: {
    order: { data: ['upperLeft', 'upperRight', 'lowerLeft', 'lowerRight'] },
    data: {
      upperLeft: { bar: 'upperLeft', icon: 'md/MdMap', type: 'page' },
      upperRight: { bar: 'upperRight', icon: 'md/MdMap', type: 'page' },
      lowerLeft: { bar: 'lowerLeft', icon: 'md/MdMap', type: 'page' },
      lowerRight: { bar: 'lowerRight', icon: 'md/MdMap', type: 'page' },
    },
  },
  pages: {
    currentPage: 'upperLeft',
    data: {
      upperLeft: { name: 'Upper Left' },
      upperRight: { name: 'Upper Right' },
      lowerLeft: { name: 'Lower Left' },
      lowerRight: { name: 'Lower Right' },
    },
  },
  settings: {
    iconUrl: 'https://react-icons.mitcave.com/5.4.0',
    time: { timeLength: 10, timeUnits: 'Days', looping: false },
  },
  draggables: {
    data: {
      session: { open: true, docked: true },
      time: { open: true, docked: true },
    },
  },
}

const MobileAppBar = () => {
  const [isOpen, setIsOpen] = useState(false)
  const mirrorMode = useSelector(selectMirrorMode)
  const dispatch = useDispatch()
  const appBarProps = {
    isAppBarOpenMobile: isOpen,
    onOpenAppBarMobile: () => setIsOpen(true),
    onCloseAppBarMobile: () => setIsOpen(false),
  }

  return (
    <ThemeProvider theme={mobileTheme}>
      <LeftAppBar {...appBarProps} />
      <RightAppBar {...appBarProps} />
      <button
        data-modal-toggle
        onClick={() =>
          dispatch(
            mutateLocal({
              path: ['settings', 'mirror'],
              value: !mirrorMode,
              sync: false,
            })
          )
        }
      >
        Toggle mirror mode
      </button>
    </ThemeProvider>
  )
}

const MobileNativeKeyboardInputs = () => (
  <ThemeProvider theme={mobileTheme}>
    <Stack spacing={2} sx={{ width: 320 }}>
      <TextInput label="Mobile text" value="" onClickAway={() => {}} />
      <NumberInput
        label="Mobile number"
        value={0}
        numberFormat={{ precision: 2 }}
        onClickAway={() => {}}
      />
    </Stack>
  </ThemeProvider>
)

const mobileAppBarStories = {
  title: 'Workspaces/MobileUI',
  parameters: {
    layout: 'fullscreen',
    layoutWidth: 'full',
  },
}

export default mobileAppBarStories

export const MobileAppBarAndDockBar = {
  render: () => <MobileAppBar />,
  parameters: {
    initData: appBarData,
    preloadedState: {
      local: { settings: { currentTimeContinuous: 2 } },
      utilities: {
        sessions: {
          session_id: 'session_1',
          data: {
            team_1: {
              teamId: 'team_1',
              teamName: 'Team Alpha',
              sessions: {
                session_1: {
                  sessionId: 'session_1',
                  sessionName: 'Production Run A',
                },
              },
            },
          },
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const checkAppBar = async (mirror) => {
      const open = await canvas.findByRole('button', { name: 'Open app bar' })
      await expect(getComputedStyle(open)[mirror ? 'right' : 'left']).toBe(
        '0px'
      )
      await userEvent.click(open)

      const close = await canvas.findByRole('button', { name: 'Close app bar' })
      await expect(getComputedStyle(close)[mirror ? 'left' : 'right']).toBe(
        '0px'
      )
      const expectedGroups = [
        'upper left',
        'upper right',
        'lower left',
        'lower right',
      ]
      const pageTabs = Array.from(
        canvasElement.querySelectorAll('[role="tab"]')
      ).filter((tab) =>
        expectedGroups.some((group) =>
          tab.textContent.toLowerCase().includes(group)
        )
      )
      await expect(
        pageTabs.map((tab) =>
          expectedGroups.find((group) =>
            tab.textContent.toLowerCase().includes(group)
          )
        )
      ).toEqual(expectedGroups)

      const toolbar = canvasElement.querySelector('.MuiToolbar-root')
      await expect(getComputedStyle(toolbar).flexDirection).toBe('column')
      const dockDivider = toolbar.querySelector('.MuiDivider-root')
      await expect(
        Number.parseFloat(getComputedStyle(dockDivider).borderBottomWidth)
      ).toBeGreaterThan(0)
      await expect(getComputedStyle(dockDivider).borderRightWidth).toBe('0px')
      await expect(body.getByText('Production Run A')).toBeVisible()
      await userEvent.click(close)
      await waitFor(() =>
        expect(
          canvas.queryByRole('button', { name: 'Close app bar' })
        ).toBeNull()
      )
    }

    await checkAppBar(false)
    await userEvent.click(canvas.getByText('Toggle mirror mode'))
    await checkAppBar(true)
  },
}

export const MobileInputsUseNativeKeyboard = {
  render: () => <MobileNativeKeyboardInputs />,
  parameters: {
    layoutWidth: '390px',
    layoutHeight: '300px',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const textInput = canvas.getByRole('textbox', { name: 'Mobile text' })
    await userEvent.click(textInput)
    await expect(textInput).toHaveFocus()
    await userEvent.type(textInput, 'native')
    await expect(textInput).toHaveValue('native')

    fireEvent.touchStart(textInput)
    fireEvent.touchEnd(textInput)
    const virtualKeyboard = canvasElement.ownerDocument.body.querySelector(
      '[data-virtual-keyboard]'
    )
    await waitFor(() =>
      expect(getComputedStyle(virtualKeyboard).visibility).toBe('hidden')
    )

    const numberInput = canvas.getByRole('textbox', {
      name: 'Mobile number',
    })
    await expect(numberInput).toHaveAttribute('inputmode', 'decimal')
    await expect(canvas.queryByRole('button', { name: 'Open keyboard' })).toBe(
      null
    )
  },
}

const MobileModal = () => {
  const [open, setOpen] = useState(true)

  return (
    <ThemeProvider theme={mobileTheme}>
      {open ? (
        <BaseModal
          open
          label="Mobile modal"
          slotProps={{}}
          onClose={() => setOpen(false)}
        >
          <div>Modal content</div>
        </BaseModal>
      ) : (
        <button onClick={() => setOpen(true)}>Reopen modal</button>
      )}
    </ThemeProvider>
  )
}

const testMobileModalBackButton = async ({ canvasElement, parameters }) => {
  const body = within(canvasElement.ownerDocument.body)
  const mirror = Boolean(parameters.preloadedState.local.settings.mirror)
  const back = await body.findByRole('button', {
    name: 'Back to previous view',
  })

  await expect(getComputedStyle(back)[mirror ? 'left' : 'right']).toBe('0px')
  await expect(back).toBeVisible()
  await userEvent.click(back)
  await waitFor(() => expect(body.queryByText('Modal content')).toBeNull())
  await userEvent.click(body.getByRole('button', { name: 'Reopen modal' }))
  await expect(
    await body.findByRole('button', { name: 'Back to previous view' })
  ).toBeVisible()
}

export const MobileModalBackButton = {
  render: () => <MobileModal />,
  parameters: {
    initData: {},
    preloadedState: { local: { settings: { mirror: false } } },
  },
  play: testMobileModalBackButton,
}

export const MirroredMobileModalBackButton = {
  render: () => <MobileModal />,
  parameters: {
    initData: {},
    preloadedState: { local: { settings: { mirror: true } } },
  },
  play: testMobileModalBackButton,
}
