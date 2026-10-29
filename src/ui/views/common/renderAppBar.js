import { ClickAwayListener, Box, useMediaQuery } from '@mui/material'
import * as R from 'ramda'
import { memo, useCallback } from 'react'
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
}

const LeftAppBar = memo(() => {
  const leftBar = useSelector(selectLeftAppBarDisplay)
  const leftGroupedAppBar = useSelector(selectLeftGroupedAppBar)
  const leftOpen = useSelector(selectLeftOpenPane)
  const leftPin = useSelector(selectLeftPinPane)
  const rightGroupedAppBar = useSelector(selectRightGroupedAppBar)
  const mirrorMode = useSelector(selectMirrorMode)
  const isMobile = useMediaQuery('(max-width: 768px)')

  const isLeftOpen = R.isNotNil(leftOpen)
  return (
    <>
      {leftBar && (!isMobile || !isLeftOpen) && (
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
  const isMobile = useMediaQuery('(max-width: 768px)')

  const isRightOpen = R.isNotNil(rightOpen)
  return (
    <>
      {rightBar && (!isMobile || !isRightOpen) && (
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
  }

  return (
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
})
Panes.displayName = 'Panes'

export { LeftAppBar, RightAppBar, Panes }
