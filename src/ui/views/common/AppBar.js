import {
  Box,
  Divider,
  IconButton,
  Tab,
  Tabs,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material'
import * as R from 'ramda'
import { Fragment, memo, useCallback, useRef, useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { sendCommand } from '../../../data/data'
import { mutateLocal } from '../../../data/local'
import {
  selectCurrentPage,
  selectOpenModal,
  selectSync,
  selectSessionLoading,
  selectIgnoreLoading,
  selectDataLoading,
  selectPages,
  selectPanesData,
  selectAnyDraggableDocked,
} from '../../../data/selectors'
import { APP_BAR_WIDTH } from '../../../utils/constants'
import { paneId } from '../../../utils/enums'
import { useMutateState } from '../../../utils/hooks'
import DockBar from '../../draggables/DockBar'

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
    zIndex: 1300,
    width: '100vw',
    height: '100vh',
    boxSizing: 'border-box',
    overflowX: 'hidden',
    overflowY: 'auto',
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
    flexShrink: 0,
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
  label,
  labelMobile,
  placement,
  mobileExpanded,
  sx = [],
  ...props
}) => (
  // Disabled buttons cannot trigger tooltips, so hide it while loading
  <Tooltip title={disabled ? '' : label} {...{ placement }}>
    <IconButton
      size="large"
      aria-label={label}
      sx={[
        styles.tabBtn,
        ...forceArray(sx),
        mobileExpanded && styles.mobileTabBtn,
      ]}
      {...{ onClick, disabled }}
      {...props}
    >
      <FetchedIcon size={35} color={color} iconName={icon} />
      {mobileExpanded && (
        <Box component="span" sx={styles.mobileLabel}>
          <Typography variant="button" sx={styles.mobileActionTypography}>
            {labelMobile}
          </Typography>
        </Box>
      )}
    </IconButton>
  </Tooltip>
)

// Tooltip passes the props injected by Tabs through to the Tab
const TabWithTooltip = ({ label, labelMobile, placement, ...props }) => (
  <Tooltip title={props.disabled ? '' : label} {...{ placement }}>
    <Tab aria-label={label} label={labelMobile} {...props} />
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
  dispatch,
  onMobileItemSelected,
  mobileExpanded,
  side,
  pages,
  panesData,
  label,
  placement,
}) => {
  const color = R.prop('color', obj)
  const type = R.prop('type', obj)
  const icon = R.prop('icon', obj)
  const variant = R.prop('variant', obj)
  const path = ['pages', 'currentPage']
  // Fetches names of panes, pages, and buttons to display on mobile view of the app bar
  const labelMobile =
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
    <TabWithTooltip
      {...{ label, placement }}
      sx={[styles.tab, mobileExpanded && styles.mobileTab]}
      key={key}
      value={key}
      disabled={key === paneId.SESSION ? false : loading}
      labelMobile={mobileExpanded ? labelMobile : undefined}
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
        {...{ icon, color, label, labelMobile, placement, mobileExpanded }}
        // Opts out of `useModalClickAway`: this button owns the toggle, so
        // the click-away close and this handler can't race on one click
        data-modal-toggle="true"
        disabled={loading}
        onClick={() => {
          dispatch(
            mutateLocal({
              path: ['panes', 'paneState', 'center'],
              value:
                openModal === key
                  ? {}
                  : {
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
      <TabWithTooltip
        {...{ label, placement }}
        sx={[styles.tab, mobileExpanded && styles.mobileTab]}
        key={key}
        value={key}
        disabled={loading}
        labelMobile={mobileExpanded ? labelMobile : undefined}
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
      {...{ icon, color, label, labelMobile, placement, mobileExpanded }}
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
      <TabWithTooltip
        {...{ label, labelMobile, placement }}
        sx={[
          styles.tab,
          styles.mobileTab,
          R.equals(currentPage, key) && styles.mobilePageActive,
        ]}
        key={key}
        value={key}
        disabled={loading}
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
        {...{ icon, color, label, placement }}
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
  mobileGroups,
  mobileExpanded = false,
  onMobileItemSelected,
}) => {
  const dispatch = useDispatch()
  const currentPage = useSelector(selectCurrentPage)
  const openModal = useSelector(selectOpenModal)
  const sessionLoading = useSelector(selectSessionLoading)
  const dataLoading = useSelector(selectDataLoading)
  const ignoreLoading = useSelector(selectIgnoreLoading)
  const sync = useSelector(selectSync)
  const pages = useSelector(selectPages)
  const panesData = useSelector(selectPanesData)
  const anyDraggableDocked = useSelector(selectAnyDraggableDocked)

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
    ({ pane, open, pin, side }) => ({
      path: ['panes', 'paneState', side],
      value: {
        pin, // Preserves state of a pinned pane
        ...(open === pane ? {} : { open: pane }),
      },
      sync: !includesPath(R.values(sync), ['panes', 'paneState', side]),
    }),
    [sync]
  )

  const mapAppBarItems = (items, state = { open, pin, side }) =>
    R.pipe(
      R.mapObjIndexed((obj, key) =>
        getAppBarItem({
          key,
          pin: state.pin,
          obj,
          currentPage,
          openModal,
          changePane: (pane) => changePane({ ...state, pane }),
          sync,
          loading,
          dispatch,
          // Use the item name, then the linked pane name, otherwise the item key
          label:
            R.propOr('', 'name', obj) ||
            R.pathOr(key, [key, 'name'], panesData),
          placement: mobileExpanded
            ? 'top'
            : state.side === 'right'
              ? 'left'
              : 'right',
          onMobileItemSelected,
          mobileExpanded,
          side: state.side,
          pages,
          panesData,
        })
      ),
      R.values
    )(items)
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
      {isMobile && anyDraggableDocked && <DockBar />}
      {mobileExpanded && mobileGroups ? (
        mobileGroups
          .filter((group) => !R.isEmpty(group.items))
          .map((group, index) => (
            <Fragment key={group.key}>
              {index > 0 && (
                <Divider sx={[styles.divider, { flexShrink: 0 }]} />
              )}
              <Tabs
                sx={[styles.navSection, styles.mobileNavSection]}
                value={false}
                orientation="vertical"
                variant="fullWidth"
                aria-label={`${group.key} app bar`}
              >
                {mapAppBarItems(group.items, group)}
              </Tabs>
            </Fragment>
          ))
      ) : (
        <>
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
        </>
      )}
    </Box>
  )
}

export default memo(AppBar)
