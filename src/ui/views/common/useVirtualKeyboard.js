import { useMediaQuery } from '@mui/material'
import * as R from 'ramda'
import { useRef, useEffect, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { selectVirtualKeyboard } from '../../../data/selectors'
import {
  setIsOpen,
  setLayout,
  setCaretPosition,
  setEnter,
  setLastKeyPress,
} from '../../../data/utilities/virtualKeyboardSlice'

const DELAY = 10

export function useVirtualKeyboard({
  keyboardLayout = 'default',
  disabled = false,
  inputRef: inputRefProp,
  onBlur: onBlurProp,
  onFocus: onFocusProp,
  onTouchStart: onTouchStartProp,
  onTouchMove: onTouchMoveProp,
  onTouchEnd: onTouchEndProp,
}) {
  let inputRef = useRef(null)
  if (inputRefProp) {
    inputRef = inputRefProp
  }
  let focused = useRef(false)
  const isTouchDragging = useRef(false)
  const isInternalChange = useRef(false)

  const virtualKeyboard = useSelector(selectVirtualKeyboard)
  const dispatch = useDispatch()
  const isMobile = useMediaQuery('(max-width: 768px)')

  // Sync caret position between input and virtual keyboard
  useEffect(() => {
    if (!focused.current) return

    if (
      inputRef.current &&
      !isInternalChange.current &&
      !R.equals(virtualKeyboard.caretPosition)([
        inputRef.current.selectionStart,
        inputRef.current.selectionEnd,
      ])
    ) {
      inputRef.current.setSelectionRange(
        virtualKeyboard.caretPosition[0],
        virtualKeyboard.caretPosition[1]
      )
    }

    if (isInternalChange.current) {
      isInternalChange.current = false
    }
  }, [virtualKeyboard.caretPosition])

  const handleFocus = useCallback(
    (event) => {
      if (disabled) return
      // Display the keyboard in case the
      // focus shifted to another input field
      if (virtualKeyboard.isOpen && !isMobile) {
        setTimeout(() => {
          dispatch(setIsOpen(true))
          dispatch(setLayout(keyboardLayout))
        }, DELAY)
      }
      focused.current = true
      onFocusProp?.(event)
    },
    [
      disabled,
      isMobile,
      virtualKeyboard.isOpen,
      onFocusProp,
      dispatch,
      keyboardLayout,
    ]
  )

  const handleBlur = useCallback(
    (event) => {
      if (disabled) return
      // delay so that focusing to another input field keeps
      // the keyboard open
      if (virtualKeyboard.isOpen) {
        setTimeout(() => {
          dispatch(setIsOpen(false))
        }, DELAY)
      }
      focused.current = false
      onBlurProp?.(event)
      dispatch(setLastKeyPress('{blur}'))
    },
    [dispatch, disabled, onBlurProp, virtualKeyboard.isOpen]
  )

  // Touch handlers
  const handleTouchStart = useCallback(
    (event) => {
      if (disabled) return
      isTouchDragging.current = false
      onTouchStartProp?.(event)
    },
    [disabled, onTouchStartProp]
  )

  const handleTouchMove = useCallback(
    (event) => {
      if (disabled) return
      isTouchDragging.current = true
      onTouchMoveProp?.(event)
    },
    [disabled, onTouchMoveProp]
  )

  const handleTouchEnd = useCallback(
    (event) => {
      if (disabled) return
      // delay so that clicking on the keyboard button doesn't immediately
      // close the keyboard due to onClick event
      if (!isMobile && !isTouchDragging.current && !virtualKeyboard.isOpen) {
        setTimeout(() => {
          dispatch(setIsOpen(true))
          dispatch(setLayout(keyboardLayout))
        }, DELAY)
      }
      onTouchEndProp?.(event)
    },
    [
      disabled,
      isMobile,
      virtualKeyboard.isOpen,
      onTouchEndProp,
      dispatch,
      keyboardLayout,
    ]
  )

  // Handle virtual keyboard enter (blur on enter)
  useEffect(() => {
    if (!isMobile && focused.current && virtualKeyboard.enter) {
      inputRef.current?.blur()
      dispatch(setIsOpen(false))
      dispatch(setLastKeyPress('{blur}'))
      dispatch(setEnter(false))
    }
  }, [dispatch, isMobile, virtualKeyboard.enter])

  // Caret sync
  const handleSelectionChange = useCallback(() => {
    // Only sync caret if we have a position to sync
    if (inputRef.current?.selectionStart === inputRef.current?.selectionEnd) {
      dispatch(
        setCaretPosition([
          inputRef.current.selectionStart,
          inputRef.current.selectionStart,
        ])
      )
      isInternalChange.current = true // Mark this change as originating from the component
    }
  }, [dispatch])

  const handleKeyboardToggle = useCallback(() => {
    if (isMobile) return
    const nextOpen = !virtualKeyboard.isOpen
    if (!focused.current) {
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(
        inputRef.current.value.length,
        inputRef.current.value.length
      )
    } else if (nextOpen) {
      // Sync value if already focused and opening keyboard
      onFocusProp?.()
    }

    dispatch(setIsOpen(nextOpen))
    dispatch(setLayout(keyboardLayout))
    handleSelectionChange()
  }, [
    dispatch,
    handleSelectionChange,
    keyboardLayout,
    isMobile,
    virtualKeyboard.isOpen,
    onFocusProp,
  ])

  const handleKeyboardMouseDown = useCallback((event) => {
    if (focused.current) event.preventDefault()
  }, [])

  return {
    inputRef,
    focused,
    isInternalChange,
    isOpen: virtualKeyboard.isOpen,
    isMobile,
    virtualKeyboard, // REVIEW: Consider deprecating this and accessing it from `selectVirtualKeyboard` directly in the component
    handleFocus,
    handleBlur,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleKeyboardToggle,
    handleKeyboardMouseDown,
    handleSelectionChange,
  }
}
