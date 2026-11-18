import {
  Box,
  Divider,
  IconButton,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
} from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback, useRef, useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { sendCommand } from '../../../data/data'
import { mutateLocal } from '../../../data/local'
import {
  selectCurrentPage,
  selectSync,
  selectSessionLoading,
  selectIgnoreLoading,
  selectDataLoading,
  selectPages,
  selectPanesData,
} from '../../../data/selectors'
import { APP_BAR_WIDTH } from '../../../utils/constants'
import { paneId } from '../../../utils/enums'
import { useMutateState } from '../../../utils/hooks'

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
  mobileExpandedRoot: {
    position: 'fixed',
    inset: 0,
    zIndex: 1301,
    width: '100vw',
    height: '100vh',
    boxSizing: 'border-box',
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
  mobileNavSection: {
    alignItems: 'stretch',
  },
  mobileTab: {
    width: '100%',
    minWidth: 0,
    minHeight: 56,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 2,
    px: 2,
    textAlign: 'left',
    '& .MuiTab-iconWrapper': {
      marginBottom: 0,
    },
  },
  tabBtn: {
    alignSelf: 'center',
  },
  mobileTabBtn: {
    alignSelf: 'stretch',
    width: '100%',
    minHeight: 56,
    justifyContent: 'flex-start',
    gap: 2,
    px: 2,
    borderRadius: 0,
    textAlign: 'left',
  },
  mobileLabel: {
    display: 'flex',
    alignItems: 'center',
    alignSelf: 'stretch',
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  mobileActionTypography: {
    color: 'text.secondary',
    fontFamily: 'Segoe UI',
  },
  mobilePageActive: {
    border: 3,
    borderColor: 'text.primary',
    bgcolor: 'grey.600',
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
  sx = [],
  label,
  mobileExpanded,
}) => (
  <IconButton
    size="large"
    sx={[
      styles.tabBtn,
      ...forceArray(sx),
      mobileExpanded && styles.mobileTabBtn,
    ]}
    {...{ onClick, disabled }}
  >
    <FetchedIcon size={35} color={color} iconName={icon} />
    {mobileExpanded && (
      <Box component="span" sx={styles.mobileLabel}>
        <Typography variant="button" sx={styles.mobileActionTypography}>
          {label}
        </Typography>
      </Box>
    )}
  </IconButton>
)

const getAppBarItem = ({
  obj,
  key,
  pin,
  currentPage,
  changePane,
  sync,
  loading,
  dispatch,
  onMobileItemSelected,
  mobileExpanded,
  side,
  pages,
  panesData,
}) => {
  const color = R.prop('color', obj)
  const type = R.prop('type', obj)
  const icon = R.prop('icon', obj)
  const variant = R.prop('variant', obj)
  const path = ['pages', 'currentPage']
  const label =
    type === 'pane' || key === paneId.SESSION || key === paneId.APP_SETTINGS
      ? R.propOr(key, 'name', panesData?.[key])
      : type === 'page'
        ? R.propOr(key, 'name', pages?.data?.[key])
        : R.propOr(key, 'name', obj)

  const onPageClick = () => {
    dispatch(
      mutateLocal({
        path,
        value: key,
        sync: !includesPath(R.values(sync), path),
      })
    )
    if (!pin && key !== currentPage) changePane()
    onMobileItemSelected?.()
  }

  return key === paneId.SESSION || key === paneId.APP_SETTINGS ? (
    <Tab
      sx={[styles.tab, mobileExpanded && styles.mobileTab]}
      key={key}
      value={key}
      disabled={key === paneId.SESSION ? false : loading}
      label={mobileExpanded ? label : undefined}
      iconPosition={mobileExpanded ? 'start' : 'top'}
      icon={
        <FetchedIcon
          className={nonSx.navIcon}
          size={25}
          color={color}
          iconName={icon}
        />
      }
      onClick={() => {
        changePane(key)
        onMobileItemSelected?.()
      }}
    />
  ) : type === 'pane' ? (
    variant === 'modal' ? (
      <ButtonInTabs
        key={key}
        {...{ icon, color, mobileExpanded }}
        label={label}
        disabled={loading}
        onClick={() => {
          dispatch(
            mutateLocal({
              path: ['panes', 'paneState', 'center'],
              value: {
                open: key,
                type: 'pane',
                returnToAppBarSide: mobileExpanded ? side : null,
              },
              sync: !includesPath(R.values(sync), [
                'panes',
                'paneState',
                'center',
              ]),
            })
          )
          onMobileItemSelected?.()
        }}
      />
    ) : (
      // default panes to wall
      <Tab
        sx={[styles.tab, mobileExpanded && styles.mobileTab]}
        key={key}
        value={key}
        disabled={loading}
        label={mobileExpanded ? label : undefined}
        iconPosition={mobileExpanded ? 'start' : 'top'}
        icon={
          <FetchedIcon
            className={nonSx.navIcon}
            size={25}
            color={color}
            iconName={icon}
          />
        }
        onClick={() => {
          changePane(key)
          onMobileItemSelected?.()
        }}
      />
    )
  ) : type === 'button' ? (
    <ButtonInTabs
      key={key}
      {...{ icon, color, mobileExpanded }}
      label={label}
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
        onMobileItemSelected?.()
      }}
    />
  ) : type === 'page' ? (
    mobileExpanded ? (
      <Tab
        sx={[
          styles.tab,
          styles.mobileTab,
          R.equals(currentPage, key) && styles.mobilePageActive,
        ]}
        key={key}
        value={key}
        disabled={loading}
        label={label}
        iconPosition="start"
        icon={
          <FetchedIcon
            className={nonSx.navIcon}
            size={25}
            color={color}
            iconName={icon}
          />
        }
        onClick={onPageClick}
      />
    ) : (
      <ButtonInTabs
        key={key}
        {...{ icon, color }}
        disabled={loading}
        sx={[
          styles.navBtn,
          R.equals(currentPage, key) ? styles.navBtnActive : {},
        ]}
        onClick={onPageClick}
      />
    )
  ) : (
    []
  )
}

const AppBar = ({
  appBar,
  open,
  pin,
  side,
  source,
  mobileExpanded = false,
  onMobileItemSelected,
}) => {
  const dispatch = useDispatch()
  const currentPage = useSelector(selectCurrentPage)
  const sessionLoading = useSelector(selectSessionLoading)
  const dataLoading = useSelector(selectDataLoading)
  const ignoreLoading = useSelector(selectIgnoreLoading)
  const sync = useSelector(selectSync)
  const pages = useSelector(selectPages)
  const panesData = useSelector(selectPanesData)

  const waitTimeout = useRef(0)
  const [loading, setLoading] = useState(false)
  const isMobile = useMediaQuery('(max-width: 768px)')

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

  const changePane = useMutateState(
    (pane) => ({
      path: ['panes', 'paneState', side],
      value: {
        pin, // Preserves state of a pinned pane
        ...(open === pane ? {} : { open: pane }),
      },
      sync: !includesPath(R.values(sync), ['panes', 'paneState', side]),
    }),
    [sync, open, pin, side]
  )

  const mapAppBarItems = R.pipe(
    R.mapObjIndexed((obj, key) =>
      getAppBarItem({
        key,
        pin,
        obj,
        currentPage,
        changePane,
        sync,
        loading,
        dispatch,
        onMobileItemSelected,
        mobileExpanded,
        side,
        pages,
        panesData,
      })
    ),
    R.values
  )
  const capitalizedSide = R.replace(source[0], R.toUpper(source[0]), source)
  const lowerKey = `lower${capitalizedSide}`
  const upperKey = `upper${capitalizedSide}`
  return (
    <Box
      sx={[
        side === 'right' ? styles.rightRoot : styles.leftRoot,
        styles.root,
        mobileExpanded && styles.mobileExpandedRoot,
      ]}
    >
      <Tabs
        sx={[
          styles.navSection,
          { flexGrow: 1 },
          mobileExpanded && styles.mobileNavSection,
          side === 'right' && {
            '.MuiTabs-indicator': {
              left: 0,
            },
          },
        ]}
        value={isMobile ? false : getValue(upperKey)}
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
        sx={[styles.navSection, mobileExpanded && styles.mobileNavSection]}
        value={isMobile ? false : getValue(lowerKey)}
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
