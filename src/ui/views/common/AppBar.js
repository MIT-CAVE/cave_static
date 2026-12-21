import { Box, Divider, IconButton, Tab, Tabs, Tooltip } from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback, useRef, useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { sendCommand } from '../../../data/data'
import { deleteLocal, mutateLocal } from '../../../data/local'
import {
  selectCurrentPage,
  selectOpenModal,
  selectSync,
  selectSessionLoading,
  selectIgnoreLoading,
  selectDataLoading,
  selectLocalPanes,
  selectPanes,
  selectPanesData,
} from '../../../data/selectors'
import { APP_BAR_WIDTH } from '../../../utils/constants'
import { paneId } from '../../../utils/enums'

import { FetchedIcon } from '../../compound'

import { forceArray, includesPath } from '../../../utils'

const styles = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    width: `${APP_BAR_WIDTH}px`,
    borderColor: 'rgb(128 128 128)',
    bgcolor: 'background.paper',
  },
  rightRoot: {
    borderLeft: 1,
  },
  leftRoot: {
    borderRight: 1,
  },
  navSection: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    pt: 1,
    pb: 1,
  },
  divider: {
    height: '2px',
    mt: 1,
    mb: 1,
  },
  tab: {
    minWidth: `${APP_BAR_WIDTH}px`,
    mb: 1,
    '&:hover': (theme) => ({
      bgcolor: `color-mix(in srgb, ${theme.palette.action.active}, transparent 90%)`,
      // Reset on touch devices, it doesn't add specificity
      '@media (hover: none)': {
        bgcolor: 'transparent',
      },
    }),
  },
  // Keep the session button above the `Loader` backdrop (zIndex 2000) so users
  // can open the session pane and switch sessions during long-running commands
  sessionTab: {
    position: 'relative',
    zIndex: 2001,
  },
  tabBtn: {
    alignSelf: 'center',
  },
  navBtn: {
    my: 0.5,
    height: '2em',
    width: '2em',
  },
  navBtnActive: {
    border: 3,
    borderColor: 'text.primary',
    bgcolor: 'grey.600',
  },
}

const nonSx = {
  navIcon: {
    color: (theme) => theme.palette.text.primary,
  },
}

//Wrappers stop Tabs from passing props that cannot be read and cause errors
const ButtonInTabs = ({
  icon,
  color,
  disabled,
  onClick,
  label,
  placement,
  sx = [],
  ...props
}) => (
  // Disabled buttons cannot trigger tooltips, so hide it while loading
  <Tooltip title={disabled ? '' : label} {...{ placement }}>
    <IconButton
      size="large"
      aria-label={label}
      sx={[styles.tabBtn, ...forceArray(sx)]}
      {...{ onClick, disabled }}
      {...props}
    >
      <FetchedIcon size={35} color={color} iconName={icon} />
    </IconButton>
  </Tooltip>
)

// Tooltip passes the props injected by Tabs through to the Tab
const TabWithTooltip = ({ label, placement, ...props }) => (
  <Tooltip title={props.disabled ? '' : label} {...{ placement }}>
    <Tab aria-label={label} {...props} />
  </Tooltip>
)

const getAppBarItem = ({
  obj,
  key,
  pin,
  currentPage,
  openModal,
  changePane,
  sync,
  loading,
  isLoading,
  dispatch,
  label,
  placement,
}) => {
  const color = R.prop('color', obj)
  const type = R.prop('type', obj)
  const icon = R.prop('icon', obj)
  const variant = R.prop('variant', obj)
  const path = ['pages', 'currentPage']

  return key === paneId.SESSION || key === paneId.APP_SETTINGS ? (
    <TabWithTooltip
      {...{ label, placement }}
      sx={[
        styles.tab,
        key === paneId.SESSION && isLoading && styles.sessionTab,
      ]}
      key={key}
      value={key}
      disabled={key === paneId.SESSION ? false : loading}
      icon={
        <FetchedIcon
          className={nonSx.navIcon}
          size={25}
          color={color}
          iconName={icon}
        />
      }
      onClick={() => changePane(key)}
    />
  ) : type === 'pane' ? (
    variant === 'modal' ? (
      <ButtonInTabs
        key={key}
        {...{ icon, color, label, placement }}
        // Opts out of `useModalClickAway`: this button owns the toggle, so
        // the click-away close and this handler can't race on one click
        data-modal-toggle="true"
        disabled={loading}
        onClick={() => {
          const modalPath = ['panes', 'paneState', 'center']
          const isModalSynced = !includesPath(R.values(sync), modalPath)
          if (isModalSynced) dispatch(deleteLocal({ path: modalPath }))
          dispatch(
            mutateLocal({
              path: modalPath,
              value: openModal === key ? {} : { open: key, type: 'pane' },
              sync: isModalSynced,
            })
          )
        }}
      />
    ) : (
      // default panes to wall
      <TabWithTooltip
        {...{ label, placement }}
        sx={styles.tab}
        key={key}
        value={key}
        disabled={loading}
        icon={
          <FetchedIcon
            className={nonSx.navIcon}
            size={25}
            color={color}
            iconName={icon}
          />
        }
        onClick={() => changePane(key)}
      />
    )
  ) : type === 'button' ? (
    <ButtonInTabs
      key={key}
      {...{ icon, color, label, placement }}
      disabled={loading}
      onClick={() => {
        dispatch(
          sendCommand({
            command: 'mutate_session',
            data: {
              api_command: R.prop('apiCommand')(obj),
              api_command_keys: R.prop('apiCommandKeys')(obj),
              data_name: R.prop('dataName')(obj),
              data_path: R.prop('dataPath')(obj),
              data_value: R.prop('dataValue')(obj),
            },
          })
        )
      }}
    />
  ) : type === 'page' ? (
    <ButtonInTabs
      key={key}
      {...{ icon, color, label, placement }}
      disabled={loading}
      sx={[
        styles.navBtn,
        R.equals(currentPage, key) ? styles.navBtnActive : {},
      ]}
      onClick={() => {
        dispatch(
          mutateLocal({
            path,
            value: key,
            sync: !includesPath(R.values(sync), path),
          })
        )
        // Automatically close an unpinned pane when switching
        // to a different page
        if (!pin && key !== currentPage) changePane()
      }}
    />
  ) : (
    []
  )
}

const AppBar = ({ appBar, open, pin, side, source }) => {
  const dispatch = useDispatch()
  const currentPage = useSelector(selectCurrentPage)
  const openModal = useSelector(selectOpenModal)
  const sessionLoading = useSelector(selectSessionLoading)
  const dataLoading = useSelector(selectDataLoading)
  const ignoreLoading = useSelector(selectIgnoreLoading)
  const sync = useSelector(selectSync)
  const panesData = useSelector(selectPanesData)
  const serverPanes = useSelector(selectPanes)
  const localPanes = useSelector(selectLocalPanes)

  const waitTimeout = useRef(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // show for ignoreloading
    if (ignoreLoading) setLoading(true)
    // start a timer if other loadings
    else if (dataLoading || sessionLoading) {
      if (waitTimeout.current === 0)
        waitTimeout.current = setTimeout(() => setLoading(true), 250)
    } else {
      // if loadings false, clear timer
      if (waitTimeout.current !== 0) {
        clearTimeout(waitTimeout.current)
        waitTimeout.current = 0
      }
      // and close loader
      if (loading) setLoading(false)
    }
    // cleanup timer on unmount
    return () => {
      if (waitTimeout.current !== 0) {
        clearTimeout(waitTimeout.current)
        waitTimeout.current = 0
      }
    }
  }, [dataLoading, ignoreLoading, loading, sessionLoading])

  const getValue = useCallback(
    (key) =>
      R.pipe(
        R.prop(key),
        R.keys,
        R.ifElse(R.includes(open), R.always(open), R.F)
      )(appBar),
    [appBar, open]
  )

  const isLoading = Boolean(dataLoading || sessionLoading || ignoreLoading)
  const serverSideOpen = serverPanes?.paneState?.[side]?.open
  const hasLocalSideState = localPanes?.paneState?.[side] !== undefined

  const changePane = useCallback(
    (pane) => {
      const path = ['panes', 'paneState', side]
      const isSynced = !includesPath(R.values(sync), path)
      const isClosing = pane == null || open === pane

      // Keep the session pane local-only so it works while the session is
      // locked and never races with synced modal mutations.
      if (pane === paneId.SESSION && !isClosing) {
        dispatch(
          mutateLocal({
            path,
            value: { pin, open: paneId.SESSION },
            sync: false,
          })
        )
        // If another synced pane is open on this side, close it on the server
        // so closing the session pane later does not uncover it.
        if (isSynced && !isLoading && serverSideOpen) {
          dispatch(mutateLocal({ path, value: { pin }, sync: true }))
        }
        return
      }

      if (open === paneId.SESSION) {
        if (isSynced) {
          if (isClosing) {
            if (isLoading && serverSideOpen) {
              dispatch(mutateLocal({ path, value: {}, sync: false }))
            } else {
              dispatch(deleteLocal({ path }))
              if (serverSideOpen) {
                dispatch(mutateLocal({ path, value: { pin }, sync: true }))
              }
            }
            return
          }
          dispatch(deleteLocal({ path }))
        } else if (isClosing) {
          dispatch(mutateLocal({ path, value: { pin }, sync: false }))
          return
        }
      } else if (isSynced && hasLocalSideState) {
        // Clear any lingering local override before mutating a synced pane
        dispatch(deleteLocal({ path }))
      }

      dispatch(
        mutateLocal({
          path,
          value: {
            pin, // Preserves state of a pinned pane
            ...(isClosing ? {} : { open: pane }),
          },
          sync: isSynced,
        })
      )
    },
    [
      dispatch,
      sync,
      open,
      pin,
      side,
      isLoading,
      serverSideOpen,
      hasLocalSideState,
    ]
  )

  const mapAppBarItems = R.pipe(
    R.mapObjIndexed((obj, key) =>
      getAppBarItem({
        key,
        pin,
        obj,
        currentPage,
        openModal,
        changePane,
        sync,
        loading,
        isLoading,
        dispatch,
        // Use the item name, then the linked pane name, otherwise the item key
        label:
          R.propOr('', 'name', obj) || R.pathOr(key, [key, 'name'], panesData),
        placement: side === 'right' ? 'left' : 'right',
      })
    ),
    R.values
  )
  const capitalizedSide = R.replace(source[0], R.toUpper(source[0]), source)
  const lowerKey = `lower${capitalizedSide}`
  const upperKey = `upper${capitalizedSide}`
  return (
    <Box
      sx={[side === 'right' ? styles.rightRoot : styles.leftRoot, styles.root]}
    >
      <Tabs
        sx={[
          styles.navSection,
          { flexGrow: 1 },
          side === 'right' && {
            '.MuiTabs-indicator': {
              left: 0,
            },
          },
        ]}
        value={getValue(upperKey)}
        orientation="vertical"
        variant="fullWidth"
        aria-label="Upper App Bar"
      >
        {/* Upper Bar */}
        {mapAppBarItems(R.propOr({}, upperKey, appBar))}
      </Tabs>

      {/* Lower Bar */}
      {!R.isEmpty(R.propOr({}, lowerKey, appBar)) && (
        <Divider sx={styles.divider} />
      )}
      <Tabs
        sx={styles.navSection}
        value={getValue(lowerKey)}
        orientation="vertical"
        variant="fullWidth"
        aria-label="Lower App Bar"
      >
        {mapAppBarItems(R.propOr({}, lowerKey, appBar))}
      </Tabs>
    </Box>
  )
}

export default memo(AppBar)
