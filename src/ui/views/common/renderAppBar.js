import { ClickAwayListener, Box } from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback, useContext } from 'react'
import { createPortal } from 'react-dom'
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
}

const LeftAppBar = memo(() => {
  const leftBar = useSelector(selectLeftAppBarDisplay)
  const leftGroupedAppBar = useSelector(selectLeftGroupedAppBar)
  const leftOpen = useSelector(selectLeftOpenPane)
  const leftPin = useSelector(selectLeftPinPane)
  const rightGroupedAppBar = useSelector(selectRightGroupedAppBar)
  const mirrorMode = useSelector(selectMirrorMode)
  return (
    <>
      {leftBar && (
        <AppBar
          appBar={mirrorMode ? rightGroupedAppBar : leftGroupedAppBar}
          open={leftOpen}
          pin={leftPin}
          side="left"
          source={mirrorMode ? 'right' : 'left'}
        />
      )}
    </>
  )
})
LeftAppBar.displayName = 'LeftAppBar'

const RightAppBar = memo(() => {
  const rightBar = useSelector(selectRightAppBarDisplay)
  const rightGroupedAppBar = useSelector(selectRightGroupedAppBar)
  const rightOpen = useSelector(selectRightOpenPane)
  const rightPin = useSelector(selectRightPinPane)
  const leftGroupedAppBar = useSelector(selectLeftGroupedAppBar)
  const mirrorMode = useSelector(selectMirrorMode)
  return (
    <>
      {rightBar && (
        <AppBar
          appBar={mirrorMode ? leftGroupedAppBar : rightGroupedAppBar}
          open={rightOpen}
          pin={rightPin}
          side="right"
          source={mirrorMode ? 'left' : 'right'}
        />
      )}
    </>
  )
})
RightAppBar.displayName = 'RightAppBar'

const Panes = memo(() => {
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
          if (!pin && R.isNotNil(open) && open !== '' && pageClick) {
            const path = ['panes', 'paneState', side]
            const isSynced = !includesPath(R.values(sync), path)
            if (open === paneId.SESSION) {
              const serverSideOpen = serverPanes?.paneState?.[side]?.open
              if (!isSynced) {
                dispatch(mutateLocal({ path, value: {}, sync: false }))
              } else if (isLoading && serverSideOpen) {
                dispatch(mutateLocal({ path, value: {}, sync: false }))
              } else {
                dispatch(deleteLocal({ path }))
                if (serverSideOpen) {
                  dispatch(mutateLocal({ path, value: {}, sync: true }))
                }
              }
            } else {
              if (isSynced) dispatch(deleteLocal({ path }))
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
        const isSynced = isSession ? false : !includesPath(R.values(sync), path)
        if (isSynced) {
          dispatch(deleteLocal({ path: ['panes', 'paneState', side] }))
        }
        dispatch(
          mutateLocal({
            path,
            value: side === 'right' ? !rightPin : !leftPin,
            sync: isSynced,
          })
        )
      },
    }
  }

  return (
    <ClickAwayListener onClickAway={handlePaneClickAway}>
      <Box>
        {R.map(
          ([side, open, pane, openPanesData]) => {
            if (!R.isNotEmpty(open)) return []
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
})
Panes.displayName = 'Panes'

export { LeftAppBar, RightAppBar, Panes }
