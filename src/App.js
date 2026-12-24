import './App.css'
import { ThemeProvider, Box, createTheme, useMediaQuery } from '@mui/material'
import { StyledEngineProvider } from '@mui/material/styles'
import { LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import * as R from 'ramda'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'

import { mutateLocal } from './data/local'
import {
  selectAnyDraggableDocked,
  selectAppBarData,
  selectCurrentPage,
  selectDemoMode,
  selectDemoSettings,
  selectDemoViews,
  selectHasData,
  selectSettingsIconUrl,
  selectSync,
} from './data/selectors'
import {
  setEnter,
  setIsOpen as setVirtualKeyboardOpen,
} from './data/utilities/virtualKeyboardSlice'
import { ErrorBoundary } from './ui/compound'
import { OverlayContainerContext } from './ui/draggables'
import DockBar from './ui/draggables/DockBar'
import Draggables from './ui/draggables/Draggables'
import { ModalContainerContext } from './ui/views/common/BaseModal'
import Loader from './ui/views/common/Loader'
import { AppModal } from './ui/views/common/Modal'
import renderAppPane from './ui/views/common/Pane'
import { LeftAppBar, RightAppBar, Panes } from './ui/views/common/renderAppBar'
import VirtualKeyboard from './ui/views/common/VirtualKeyboard'
import Dashboard from './ui/views/dashboard/Dashboard'
import { extractIconsFromState, includesPath, loadIconImages } from './utils'
import { paneId } from './utils/enums'

const styles = {
  root: {
    display: 'flex',
    height: '100vh',
    width: '100vw',
    bgcolor: 'background.paper',
    overflow: 'hidden',
  },
  page: {
    label: 'workspace',
    position: 'relative',
    flex: '1 1 auto',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
  },
  // Flex wrapper below `DockBar` holding `overlay` and `workspace` as siblings
  // without creating a stacking context, so `overlay` (zIndex 2001) paints
  // above the `Loader` backdrop (zIndex 2000) while still anchoring below
  // `DockBar`.
  workspaceArea: {
    position: 'relative',
    flex: '1 1 auto',
    minHeight: 0,
    minWidth: 0,
  },
  // Wraps everything below DockBar (Dashboard, Panes, AppModal, Draggables).
  // `contain: 'layout'` makes this box the containing block for every
  // `position: fixed` descendant (CSS Containment spec) — Drawer's paper
  // (wall panes), Modal's root, etc. — so they all anchor here, i.e. below
  // the dock bar, instead of to the viewport. This is one general fix
  // instead of a per-component `position`/`top` override.
  workspace: {
    position: 'relative',
    contain: 'layout',
    height: '100%',
    minHeight: 0,
    minWidth: 0,
  },
  // Pass-through layer above the `Loader` backdrop (zIndex 2000). `workspace`
  // is a stacking context painted below the backdrop, so anything that must
  // stay usable while loading (notifications and the session pane) is portaled
  // in here. `contain: 'layout'` keeps `position: fixed` descendants anchored
  // to this box (below `DockBar`), as they are to `workspace`.
  overlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 2001,
    pointerEvents: 'none',
    contain: 'layout',
  },
  content: {
    position: 'relative',
    height: '100%',
    minWidth: 0,
    overflow: 'hidden',
  },
  pane: {
    display: 'flex',
    position: 'absolute',
    height: '100vh',
    top: 0,
    zIndex: 2001,
  },
}

const caveTheme = createTheme({
  zIndex: {
    tooltip: 2100,
  },
  palette: {
    mode: 'dark',
    greyscale: {
      main: '#f2f4f9',
      light: '#99a0b4',
      dark: '#373b47',
      contrastText: '#000000',
    },
    background: {
      paper: '#4a4a4a',
    },
    DataGrid: {
      bg: '#4a4a4a',
      // headerBg: '#353535',
    },
  },
  components: {
    MuiDataGrid: {
      styleOverrides: {
        root: {
          borderColor: 'rgb(128 128 128 / .4)',
          '.MuiDataGrid-withBorderColor': {
            borderColor: 'rgb(128 128 128 / .4)',
          },
          // 'MuiDataGrid-filler': {
          //   backgroundColor: '#353535',
          // },
          // // Fixes MUI style bug in horizontal scroll bar
          // '.MuiDataGrid-scrollbar--horizontal': {
          //   display: 'block',
          // },
        },
      },
    },
  },
  typography: {
    fontFamily: 'inherit',
  },
})

// TODO: Handle when Session pane is not defined
const SessionPane = () => (
  <Box sx={styles.pane}>
    {renderAppPane({
      side: 'left',
      open: paneId.SESSION,
      pane: {
        icon: 'md/MdApi',
        name: 'Sessions Pane',
        variant: paneId.SESSION,
      },
    })}
  </Box>
)

const App = () => {
  const [isMobileAppBarOpen, setIsMobileAppBarOpen] = useState(false)
  const [isChartModalOpen, setIsChartModalOpen] = useState(false)
  const dispatch = useDispatch()
  // The element `BaseModal`s are portaled into (see `ModalContainerContext`)
  const [workspace, setWorkspace] = useState(null)
  // The element notifications are portaled into (see `OverlayContainerContext`)
  const [overlay, setOverlay] = useState(null)
  const currentPage = useSelector(selectCurrentPage)
  const appBarData = useSelector(selectAppBarData)
  const appBarViews = useSelector(selectDemoViews)
  const demoMode = useSelector(selectDemoMode)
  const demoSettings = useSelector(selectDemoSettings)
  const anyDraggableDocked = useSelector(selectAnyDraggableDocked)
  const sync = useSelector(selectSync)
  const hasData = useSelector(selectHasData)
  const iconUrl = useSelector(selectSettingsIconUrl)
  const store = useStore()
  const hasPreloadedIcons = useRef(false)

  const demoTimeout = useRef(-1)

  const isMobile = useMediaQuery('(max-width: 768px)')

  useEffect(() => {
    if (!isMobile) return
    dispatch(setVirtualKeyboardOpen(false))
    dispatch(setEnter(false))
  }, [dispatch, isMobile])

  useEffect(() => {
    if (!hasData) {
      hasPreloadedIcons.current = false
      return
    }
    if (hasPreloadedIcons.current) return
    hasPreloadedIcons.current = true

    const state = store.getState()
    const icons = extractIconsFromState(state?.data)
    const iconsToPreload = [...new Set([...icons, 'md/MdDownloading'])]
    loadIconImages(iconsToPreload, iconUrl)
  }, [hasData, iconUrl, store])

  useEffect(() => {
    if (demoMode && demoTimeout.current === -1) {
      const nextViewIndex =
        (R.findIndex(R.equals(currentPage), appBarViews) + 1) %
        R.length(appBarViews)
      demoTimeout.current = setTimeout(
        () => {
          demoTimeout.current = -1
          dispatch(
            mutateLocal({
              path: ['pages', 'currentPage'],
              value: appBarViews[isNaN(nextViewIndex) ? 0 : nextViewIndex],
              sync: !includesPath(R.values(sync), ['pages', 'currentPage']),
            })
          )
        },
        R.pathOr(15, [currentPage, 'displayTime'], demoSettings) * 1000
      )
    } else if (demoTimeout.current !== -1 && !demoMode) {
      clearTimeout(demoTimeout.current)
      demoTimeout.current = -1
    }
    return () => {
      if (demoTimeout.current !== -1) {
        clearTimeout(demoTimeout.current)
        demoTimeout.current = -1
      }
    }
  }, [
    appBarData,
    currentPage,
    appBarViews,
    demoMode,
    demoSettings,
    dispatch,
    sync,
  ])

  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={caveTheme}>
        <Box sx={styles.root}>
          <LeftAppBar
            isAppBarOpenMobile={isMobileAppBarOpen}
            onOpenAppBarMobile={() => setIsMobileAppBarOpen(true)}
            onCloseAppBarMobile={() => setIsMobileAppBarOpen(false)}
            isChartModalOpen={isChartModalOpen}
          />
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <Box sx={styles.page}>
              <Loader />

              <ErrorBoundary fallback={<SessionPane />}>
                {!isMobile && anyDraggableDocked && <DockBar />}
                <Box sx={styles.workspaceArea}>
                  <Box ref={setOverlay} sx={styles.overlay} />
                  <Box ref={setWorkspace} sx={styles.workspace}>
                    <ModalContainerContext value={workspace}>
                      <OverlayContainerContext value={overlay}>
                        <Box sx={styles.content}>
                          <Dashboard
                            setIsChartModalOpen={setIsChartModalOpen}
                          />
                        </Box>
                        <Panes
                          onBackToAppBar={() => setIsMobileAppBarOpen(true)}
                        />
                        <AppModal
                          onBackToAppBar={() => setIsMobileAppBarOpen(true)}
                        />
                        <Draggables />
                      </OverlayContainerContext>
                    </ModalContainerContext>
                  </Box>
                </Box>
              </ErrorBoundary>
            </Box>
          </LocalizationProvider>
          <RightAppBar
            isAppBarOpenMobile={isMobileAppBarOpen}
            onOpenAppBarMobile={() => setIsMobileAppBarOpen(true)}
            onCloseAppBarMobile={() => setIsMobileAppBarOpen(false)}
            isChartModalOpen={isChartModalOpen}
          />
        </Box>
        {!isMobile && <VirtualKeyboard />}
      </ThemeProvider>
    </StyledEngineProvider>
  )
}

export default App
