import {
  ClickAwayListener,
  Box,
  IconButton,
  Modal,
  useMediaQuery,
} from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback, useContext } from 'react'
import { createPortal } from 'react-dom'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { useDispatch, useSelector } from 'react-redux'

import AppBar from './AppBar'
import { ModalContainerContext } from './BaseModal'
import renderAppPane from './Pane'

import { deleteLocal, mutateLocal } from '../../../data/local'
import {
  selectDataLoading,
  selectIgnoreLoading,
  selectLeftAppBarData,
  selectLeftAppBarDisplay,
  selectLeftGroupedAppBar,
  selectLeftOpenPane,
  selectLeftOpenPanesData,
  selectLeftPinPane,
  selectMirrorMode,
  selectOpenModal,
  selectPanes,
  selectRightAppBarData,
  selectRightAppBarDisplay,
  selectRightGroupedAppBar,
  selectRightOpenPane,
  selectRightOpenPanesData,
  selectRightPinPane,
  selectSessionLoading,
  selectSync,
  selectVirtualKeyboard,
} from '../../../data/selectors'
import { APP_BAR_WIDTH, PANE_WIDTH } from '../../../utils/constants'
import { paneId } from '../../../utils/enums'
import { isVirtualKeyboardOpenOnPointerDown } from '../../../utils/hooks'

import { OverlayContainerContext } from '../../draggables'

import { includesPath } from '../../../utils'

import '../../../App.css'

const styles = {
  pane: {
    display: 'flex',
    position: 'absolute',
    // Relative to App.js's `workspace` box, which already excludes DockBar's
    // height, so the pane starts below the dock bar instead of behind it.
    height: '100%',
    top: 0,
  },
  // The overlay the session pane is portaled into is pass-through (see `App.js`)
  overlayPane: {
    pointerEvents: 'auto',
  },
  paneSlider: {
    position: 'fixed',
    top: '50%',
    transform: 'translateY(-50%)',
    zIndex: 1301,
    width: 36,
    height: 72,
    bgcolor: 'grey.800',
    color: '#fff',
    boxShadow: 2,
    '@media (hover: none)': {
      '&:hover': {
        bgcolor: 'grey.800',
      },
    },
  },
}

const getMobileGroups = (
  leftGroupedAppBar,
  rightGroupedAppBar,
  mirrorMode,
  leftPane,
  rightPane
) => {
  const leftSide = mirrorMode ? 'right' : 'left'
  const rightSide = mirrorMode ? 'left' : 'right'
  const paneState = { left: leftPane, right: rightPane }
  return [
    { key: 'upperLeft', items: leftGroupedAppBar.upperLeft, side: leftSide },
    {
      key: 'upperRight',
      items: rightGroupedAppBar.upperRight,
      side: rightSide,
    },
    { key: 'lowerLeft', items: leftGroupedAppBar.lowerLeft, side: leftSide },
    {
      key: 'lowerRight',
      items: rightGroupedAppBar.lowerRight,
      side: rightSide,
    },
  ].map((group) => ({ ...group, ...paneState[group.side] }))
}

const LeftAppBar = memo(
  ({
    isAppBarOpenMobile,
    onOpenAppBarMobile,
    onCloseAppBarMobile,
    isChartModalOpen,
  }) => {
    const leftBar = useSelector(selectLeftAppBarDisplay)
    const leftGroupedAppBar = useSelector(selectLeftGroupedAppBar)
    const leftOpen = useSelector(selectLeftOpenPane)
    const leftPin = useSelector(selectLeftPinPane)
    const rightBar = useSelector(selectRightAppBarDisplay)
    const rightGroupedAppBar = useSelector(selectRightGroupedAppBar)
    const rightOpen = useSelector(selectRightOpenPane)
    const rightPin = useSelector(selectRightPinPane)
    const mirrorMode = useSelector(selectMirrorMode)
    const openModal = useSelector(selectOpenModal)
    const isMobile = useMediaQuery('(max-width: 768px)')

    const mobileGroups = getMobileGroups(
      leftGroupedAppBar,
      rightGroupedAppBar,
      mirrorMode,
      { open: leftOpen, pin: leftPin },
      { open: rightOpen, pin: rightPin }
    )

    return (
      <>
        {(isMobile
          ? !mirrorMode && (leftBar || rightBar) && isAppBarOpenMobile
          : leftBar) && (
          <AppBar
            appBar={mirrorMode ? rightGroupedAppBar : leftGroupedAppBar}
            open={leftOpen}
            pin={leftPin}
            side="left"
            source={mirrorMode ? 'right' : 'left'}
            mobileGroups={isMobile ? mobileGroups : undefined}
            mobileExpanded={isMobile && isAppBarOpenMobile}
            onMobileItemSelected={isMobile ? onCloseAppBarMobile : undefined}
          />
        )}
        {(leftBar || rightBar) &&
          isMobile &&
          !mirrorMode &&
          R.isNil(leftOpen) &&
          R.isNil(rightOpen) &&
          !isAppBarOpenMobile &&
          R.isEmpty(openModal) &&
          !isChartModalOpen &&
          onOpenAppBarMobile && (
            <IconButton
              aria-label="Open app bar"
              sx={[
                styles.paneSlider,
                { left: 0, borderRadius: '0 36px 36px 0' },
              ]}
              onClick={onOpenAppBarMobile}
            >
              <MdChevronRight />
            </IconButton>
          )}
        {(leftBar || rightBar) &&
          isMobile &&
          !mirrorMode &&
          R.isNil(leftOpen) &&
          isAppBarOpenMobile &&
          onCloseAppBarMobile && (
            <IconButton
              aria-label="Close app bar"
              sx={[
                styles.paneSlider,
                { right: 0, borderRadius: '36px 0 0 36px' },
              ]}
              onClick={onCloseAppBarMobile}
            >
              <MdChevronLeft />
            </IconButton>
          )}
      </>
    )
  }
)
LeftAppBar.displayName = 'LeftAppBar'

const RightAppBar = memo(
  ({
    isAppBarOpenMobile,
    onOpenAppBarMobile,
    onCloseAppBarMobile,
    isChartModalOpen,
  }) => {
    const rightBar = useSelector(selectRightAppBarDisplay)
    const rightGroupedAppBar = useSelector(selectRightGroupedAppBar)
    const rightOpen = useSelector(selectRightOpenPane)
    const rightPin = useSelector(selectRightPinPane)
    const leftGroupedAppBar = useSelector(selectLeftGroupedAppBar)
    const leftBar = useSelector(selectLeftAppBarDisplay)
    const leftOpen = useSelector(selectLeftOpenPane)
    const leftPin = useSelector(selectLeftPinPane)
    const mirrorMode = useSelector(selectMirrorMode)
    const openModal = useSelector(selectOpenModal)
    const isMobile = useMediaQuery('(max-width: 768px)')

    const mobileGroups = getMobileGroups(
      leftGroupedAppBar,
      rightGroupedAppBar,
      mirrorMode,
      { open: leftOpen, pin: leftPin },
      { open: rightOpen, pin: rightPin }
    )

    return (
      <>
        {(isMobile
          ? mirrorMode && (leftBar || rightBar) && isAppBarOpenMobile
          : rightBar) && (
          <AppBar
            appBar={mirrorMode ? leftGroupedAppBar : rightGroupedAppBar}
            open={rightOpen}
            pin={rightPin}
            side="right"
            source={mirrorMode ? 'left' : 'right'}
            mobileGroups={isMobile ? mobileGroups : undefined}
            mobileExpanded={isMobile && isAppBarOpenMobile}
            onMobileItemSelected={isMobile ? onCloseAppBarMobile : undefined}
          />
        )}
        {(leftBar || rightBar) &&
          isMobile &&
          mirrorMode &&
          R.isNil(rightOpen) &&
          R.isNil(leftOpen) &&
          !isAppBarOpenMobile &&
          R.isEmpty(openModal) &&
          !isChartModalOpen &&
          onOpenAppBarMobile && (
            <IconButton
              aria-label="Open app bar"
              sx={[
                styles.paneSlider,
                { right: 0, borderRadius: '36px 0 0 36px' },
              ]}
              onClick={onOpenAppBarMobile}
            >
              <MdChevronLeft />
            </IconButton>
          )}
        {(leftBar || rightBar) &&
          isMobile &&
          mirrorMode &&
          R.isNil(rightOpen) &&
          isAppBarOpenMobile &&
          onCloseAppBarMobile && (
            <IconButton
              aria-label="Close app bar"
              sx={[
                styles.paneSlider,
                { left: 0, borderRadius: '0 36px 36px 0' },
              ]}
              onClick={onCloseAppBarMobile}
            >
              <MdChevronRight />
            </IconButton>
          )}
      </>
    )
  }
)
RightAppBar.displayName = 'RightAppBar'

const Panes = memo(({ onBackToAppBar }) => {
  const leftAppBarData = useSelector(selectLeftAppBarData)
  const leftBar = useSelector(selectLeftAppBarDisplay)
  const leftOpen = useSelector(selectLeftOpenPane)
  const leftOpenPanesData = useSelector(selectLeftOpenPanesData)
  const leftPin = useSelector(selectLeftPinPane)
  const rightAppBarData = useSelector(selectRightAppBarData)
  const rightBar = useSelector(selectRightAppBarDisplay)
  const rightOpen = useSelector(selectRightOpenPane)
  const rightOpenPanesData = useSelector(selectRightOpenPanesData)
  const rightPin = useSelector(selectRightPinPane)
  const mirrorMode = useSelector(selectMirrorMode)
  const serverPanes = useSelector(selectPanes)
  const sync = useSelector(selectSync)
  const virtualKeyboard = useSelector(selectVirtualKeyboard)
  const sessionLoading = useSelector(selectSessionLoading)
  const dataLoading = useSelector(selectDataLoading)
  const ignoreLoading = useSelector(selectIgnoreLoading)
  const isLoading = Boolean(dataLoading || sessionLoading || ignoreLoading)
  const overlay = useContext(OverlayContainerContext)
  const isMobile = useMediaQuery('(max-width: 768px)')
  const dispatch = useDispatch()

  const leftPane = R.assoc(
    'icon',
    R.path([leftOpen, 'icon'], mirrorMode ? rightAppBarData : leftAppBarData),
    leftOpenPanesData
  )
  const rightPane = R.assoc(
    'icon',
    R.path([rightOpen, 'icon'], mirrorMode ? leftAppBarData : rightAppBarData),
    rightOpenPanesData
  )

  const handlePaneClickAway = useCallback(
    (e) => {
      if (virtualKeyboard.isOpen || isVirtualKeyboardOpenOnPointerDown()) {
        return
      }
      const xPosition = R.propOr(0, 'x', e)

      const overMin = xPosition > APP_BAR_WIDTH + PANE_WIDTH
      const underMax =
        xPosition < window.innerWidth - (APP_BAR_WIDTH + PANE_WIDTH)
      R.forEach(
        ([side, open, pin, pageClick]) => {
          if (!pin && R.isNotNil(open) && pageClick) {
            const path = ['panes', 'paneState', side]
            const isSynced = !includesPath(R.values(sync), path)
            if (open === paneId.SESSION) {
              const serverSideOpen = serverPanes?.paneState?.[side]?.open
              if (!isSynced) {
                dispatch(mutateLocal({ path, value: {}, sync: false }))
              } else if (isLoading && R.isNotNil(serverSideOpen)) {
                dispatch(mutateLocal({ path, value: {}, sync: false }))
              } else {
                dispatch(deleteLocal({ path }))
                if (R.isNotNil(serverSideOpen)) {
                  dispatch(mutateLocal({ path, value: {}, sync: true }))
                }
              }
            } else {
              dispatch(
                mutateLocal({
                  path,
                  value: {},
                  sync: isSynced,
                })
              )
            }
          }
        },
        [
          [
            'left',
            leftOpen,
            leftPin,
            overMin && (!rightBar || underMax) && !virtualKeyboard.isOpen,
          ],
          [
            'right',
            rightOpen,
            rightPin,
            (!leftBar || overMin) && underMax && !virtualKeyboard.isOpen,
          ],
        ]
      )
    },
    [
      dispatch,
      sync,
      leftBar,
      leftOpen,
      leftPin,
      rightBar,
      rightOpen,
      rightPin,
      virtualKeyboard.isOpen,
      isLoading,
      serverPanes,
    ]
  )

  const getPinObj = (side) => {
    const isSession =
      (side === 'right' ? rightOpen : leftOpen) === paneId.SESSION
    return {
      pin: side === 'right' ? rightPin : leftPin,
      onPin: () => {
        const path = ['panes', 'paneState', side, 'pin']
        dispatch(
          mutateLocal({
            path,
            value: side === 'right' ? !rightPin : !leftPin,
            sync: isSession ? false : !includesPath(R.values(sync), path),
          })
        )
      },
    }
  }

  const onBack = (side) => {
    const path = ['panes', 'paneState', side]
    const open = side === 'right' ? rightOpen : leftOpen
    const isSynced = !includesPath(R.values(sync), path)
    if (open === paneId.SESSION) {
      const serverSideOpen = serverPanes?.paneState?.[side]?.open
      if (!isSynced || (isLoading && R.isNotNil(serverSideOpen))) {
        dispatch(mutateLocal({ path, value: {}, sync: false }))
      } else {
        dispatch(deleteLocal({ path }))
        if (R.isNotNil(serverSideOpen)) {
          dispatch(mutateLocal({ path, value: {}, sync: true }))
        }
      }
    } else {
      dispatch(mutateLocal({ path, value: {}, sync: isSynced }))
    }
    onBackToAppBar?.(side)
  }

  const panes = (
    <ClickAwayListener onClickAway={handlePaneClickAway}>
      <Box>
        {R.map(
          ([side, open, pane, openPanesData]) => {
            if (R.isNil(open)) return []
            const portalToOverlay =
              open === paneId.SESSION && isLoading && Boolean(overlay)
            const paneElement = (
              <Box
                key={side}
                sx={[styles.pane, portalToOverlay && styles.overlayPane]}
              >
                {renderAppPane({
                  open,
                  openPanesData,
                  pane,
                  side,
                  ...getPinObj(side),
                  onBack,
                })}
              </Box>
            )
            // Portal the session pane above the Loader backdrop only while
            // loading so it stays below modals during normal use.
            return portalToOverlay
              ? createPortal(
                  <ModalContainerContext key={side} value={overlay}>
                    {paneElement}
                  </ModalContainerContext>,
                  overlay
                )
              : paneElement
          },
          [
            ['left', leftOpen, leftPane, leftOpenPanesData],
            ['right', rightOpen, rightPane, rightOpenPanesData],
          ]
        )}
      </Box>
    </ClickAwayListener>
  )

  if (isMobile && (R.isNotNil(leftOpen) || R.isNotNil(rightOpen))) {
    return (
      <Modal open hideBackdrop disableEnforceFocus>
        <Box>{panes}</Box>
      </Modal>
    )
  }

  return panes
})
Panes.displayName = 'Panes'

export { LeftAppBar, RightAppBar, Panes }
