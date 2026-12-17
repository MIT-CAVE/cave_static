import { ClickAwayListener, Box } from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback, useContext } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'

import AppBar from './AppBar'
import { ModalContainerContext } from './BaseModal'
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
  const sync = useSelector(selectSync)
  const virtualKeyboard = useSelector(selectVirtualKeyboard)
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

  return (
    <ClickAwayListener onClickAway={handlePaneClickAway}>
      <Box>
        {R.map(
          ([side, open, pane, openPanesData]) => {
            if (!R.isNotEmpty(open)) return []
            const isSessionPane = open === paneId.SESSION
            const paneElement = (
              <Box
                key={side}
                sx={[styles.pane, isSessionPane && styles.overlayPane]}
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
            // Session pane must stay usable while the Loader overlay is shown
            return isSessionPane && overlay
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
