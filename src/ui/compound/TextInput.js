import { InputAdornment, TextField, IconButton } from '@mui/material'
import PropTypes from 'prop-types'
import { useEffect, useState, useCallback } from 'react'
import { BiSolidKeyboard } from 'react-icons/bi'
import { useDispatch } from 'react-redux'

import RichLabel from './RichLabel'

import {
  setInputValue,
  setIsTextArea,
} from '../../data/utilities/virtualKeyboardSlice'
import { labelText } from '../../utils/richText'
import { useVirtualKeyboard } from '../views/common/useVirtualKeyboard'

import { getStatusIcon } from '../../utils'

// `controlled` allows to create a `TextInput` instance
// with `value` and `onChange` controlled by its parent.
// `controlled` and `onChange` should be used together.
const TextInput = ({
  controlled,
  disabled,
  readOnly,
  multiline,
  rows,
  label,
  placeholder,
  help,
  richText,
  value: defaultValue,
  color = 'default',
  statusIcon,
  size,
  autoFocus,
  fullWidth = true, // NOTE: This will change to `false` in `v4.0.0`
  forceClickAwayOnBlur,
  sx = [],
  slotProps,
  endAdornments,
  onKeyDown,
  onChange,
  onClickAway = () => {},
}) => {
  const [value, setValue] = useState(defaultValue)
  const dispatch = useDispatch()

  const {
    inputRef,
    virtualKeyboard,
    focused,
    isInternalChange,
    handleFocus,
    handleBlur,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleKeyboardToggle,
    handleKeyboardMouseDown,
    handleSelectionChange,
    isMobile,
  } = useVirtualKeyboard({
    keyboardLayout: 'default',
    disabled,
    onBlur: () => {
      // component-specific blur logic
      if (value === defaultValue && !forceClickAwayOnBlur) return
      dispatch(setIsTextArea(false))
      // setKeyboardValue(value)
      onClickAway(value)
    },
    onFocus: () => {
      // component-specific focus logic
      dispatch(setIsTextArea(multiline))
      setKeyboardValue(value)
    },
  })

  useEffect(() => {
    if (focused.current) return
    setValue(defaultValue)
  }, [defaultValue, focused, setValue])

  // Update virtual keyboard's value when this field's value changes
  // from anything besides the virtual keyboard
  const setKeyboardValue = useCallback(
    (inputValue) => {
      setValue(inputValue)
      dispatch(setInputValue(inputValue))
      isInternalChange.current = true
    },
    [dispatch, isInternalChange]
  )

  // Update this field's value or trigger onChange when user types on virtual keyboard
  useEffect(() => {
    if (disabled || !focused.current || virtualKeyboard.inputValue === value)
      return

    if (controlled) {
      onChange(virtualKeyboard.inputValue)
    } else {
      setValue(virtualKeyboard.inputValue)
    }
  }, [
    controlled,
    defaultValue,
    disabled,
    focused,
    onChange,
    value,
    virtualKeyboard.inputValue,
    virtualKeyboard.lastKeyPress,
  ])

  const handleChange = useCallback(
    (event) => {
      controlled
        ? onChange(event.target.value)
        : setKeyboardValue(event.target.value)
    },
    [controlled, onChange, setKeyboardValue]
  )

  // Keep cursor position synced with virtual keyboard's
  return (
    <TextField
      {...{
        disabled,
        inputRef,
        multiline,
        rows,
        sx,
        size,
        autoFocus,
        fullWidth,
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        // Single-line: match the virtual keyboard's submit (commit via blur).
        // Multiline keeps Enter as a newline.
        if (
          !multiline &&
          e.key === 'Enter' &&
          !e.nativeEvent?.isComposing &&
          !e.defaultPrevented
        ) {
          e.target.blur()
        }
      }}
      label={label && <RichLabel text={label} rich={richText === true} />}
      placeholder={labelText(placeholder, richText)}
      name={multiline ? 'cave-textarea-input' : 'cave-text-input'}
      color={color === 'default' ? 'primary' : color}
      focused={color !== 'default'}
      value={controlled ? defaultValue : value}
      onChange={handleChange}
      onSelect={handleSelectionChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      helperText={help && <RichLabel text={help} rich={richText === true} />}
      slotProps={{
        ...slotProps,
        input: {
          readOnly,
          ...(!(disabled || readOnly) && {
            endAdornment: (
              <InputAdornment position="end">
                {endAdornments}
                {!isMobile && (
                  <IconButton
                    size="small"
                    onClick={handleKeyboardToggle}
                    onMouseDown={handleKeyboardMouseDown}
                  >
                    <BiSolidKeyboard />
                  </IconButton>
                )}
                {color !== 'default' && statusIcon && getStatusIcon(color)}
              </InputAdornment>
            ),
          }),
          ...slotProps?.input,
        },
      }}
    />
  )
}
TextInput.propTypes = {
  color: PropTypes.string,
  statusIcon: PropTypes.bool,
  disabled: PropTypes.bool,
  readOnly: PropTypes.bool,
  help: PropTypes.string,
  richText: PropTypes.bool,
  placeholder: PropTypes.string,
  value: PropTypes.string,
  sx: PropTypes.oneOfType([
    PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.func, PropTypes.object, PropTypes.bool])
    ),
    PropTypes.func,
    PropTypes.object,
  ]),
  onClickAway: PropTypes.func,
}

export default TextInput
