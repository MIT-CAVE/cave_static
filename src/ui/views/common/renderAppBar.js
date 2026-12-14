import {
  ClickAwayListener,
  Box,
  IconButton,
  Modal,
  useMediaQuery,
} from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback } from 'react'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { useDispatch, useSelector } from 'react-redux'

import AppBar from './AppBar'
import renderAppPane from './Pane'

import { mutateLocal } from '../../../data/local'
import {
  selectLeftAppBarData,
  selectLeftAppBarDisplay,
  selectLeftGroupedAppBar,
  selectLeftOpenPane,
  selectLeftOpenPanesData,
  selectLeftPinPane,
  selectMirrorMode,
  selectOpenModal,
  selectRightAppBarData,
  selectRightAppBarDisplay,
  selectRightGroupedAppBar,
  selectRightOpenPane,
  selectRightOpenPanesData,
  selectRightPinPane,
  selectSync,
  selectVirtualKeyboard,
} from '../../../data/selectors'
import { APP_BAR_WIDTH, PANE_WIDTH } from '../../../utils/constants'
import { isVirtualKeyboardOpenOnPointerDown } from '../../../utils/hooks'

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
  const sync = useSelector(selectSync)
  const virtualKeyboard = useSelector(selectVirtualKeyboard)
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
            dispatch(
              mutateLocal({
                path: ['panes', 'paneState', side],
                value: {},
                sync: !includesPath(R.values(sync), [
                  'panes',
                  'paneState',
                  side,
                ]),
              })
            )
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
    ]
  )

  const getPinObj = (side) => {
    return {
      pin: side === 'right' ? rightPin : leftPin,
      onPin: () => {
        dispatch(
          mutateLocal({
            path: ['panes', 'paneState', side, 'pin'],
            value: side === 'right' ? !rightPin : !leftPin,
            sync: !includesPath(R.values(sync), [
              'panes',
              'paneState',
              side,
              'pin',
            ]),
          })
        )
      },
    }
  }

  const onBack = (side) => {
    dispatch(
      mutateLocal({
        path: ['panes', 'paneState', side],
        value: {},
        sync: !includesPath(R.values(sync), ['panes', 'paneState', side]),
      })
    )
    onBackToAppBar?.(side)
  }

  const panes = (
    <ClickAwayListener onClickAway={handlePaneClickAway}>
      <Box>
        {R.map(
          ([side, open, pane, openPanesData]) =>
            R.isNotNil(open) ? (
              <Box key={side} sx={styles.pane}>
                {renderAppPane({
                  open,
                  openPanesData,
                  pane,
                  side,
                  ...getPinObj(side),
                  onBack,
                })}
              </Box>
            ) : (
              []
            ),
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
