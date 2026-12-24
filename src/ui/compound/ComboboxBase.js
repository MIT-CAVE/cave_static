import {
  Autocomplete,
  IconButton,
  Stack,
  TextField,
  autocompleteClasses,
} from '@mui/material'
import PropTypes from 'prop-types'
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  Children,
  cloneElement,
} from 'react'
import { BiSolidKeyboard } from 'react-icons/bi'
import { GiEmptyChessboard } from 'react-icons/gi'
import { IoSquareSharp } from 'react-icons/io5'
import { useDispatch } from 'react-redux'

import FetchedIcon from './FetchedIcon'
import RichLabel from './RichLabel'

import { setInputValue } from '../../data/utilities/virtualKeyboardSlice'
import { useVirtualKeyboard } from '../views/common/useVirtualKeyboard'

import { getActiveDefaults, getOrDefault } from '../../utils'

const DEFAULT_SIZE = '18px'

const ComboboxBase = ({
  disabled,
  readOnly,
  placeholder,
  helperText,
  options,
  indexedOptions,
  value: defaultValue,
  labelPlacement,
  fullWidth = true, // NOTE: This will change to `false` in `v4.0.0`
  sx = [],
  slotProps,
  endAdornments,
  startAdornments,
  propAttrs = {},
  getOptionLabel,
  onChange,
}) => {
  const activeDefaults = useMemo(
    () => getActiveDefaults(propAttrs),
    [propAttrs]
  )
  const [value, setValue] = useState(defaultValue ?? '')
  const [justFocused, setJustFocused] = useState(false)
  const valueName = getOptionLabel(value)
  const [valueText, setValueText] = useState(valueName)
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
    disabled: disabled || readOnly,
    onBlur: () => {
      // component-specific blur logic
      setKeyboardValue(valueName)
    },
    onFocus: () => {
      // component-specific focus logic
      setJustFocused(true)
    },
  })

  // Update virtual keyboard's value when this field's value changes
  // from anything besides the virtual keyboard
  const setKeyboardValue = useCallback(
    (inputValue) => {
      setValueText(inputValue)
      dispatch(setInputValue(inputValue))
      isInternalChange.current = true
    },
    [dispatch, isInternalChange]
  )

  // Update this field's value when user types on virtual keyboard
  useEffect(() => {
    if (
      disabled ||
      !focused.current ||
      virtualKeyboard.inputValue === valueText
    )
      return

    if (virtualKeyboard.inputValue === '') {
      setValue('')
    }

    setValueText(virtualKeyboard.inputValue)
  }, [disabled, focused, valueText, virtualKeyboard.inputValue])

  // Delay update from focus to here so that focusing via
  // clicking the clear button can correctly clear text
  useEffect(() => {
    if (justFocused) {
      setJustFocused(false)
      setKeyboardValue(valueName)
    }
  }, [justFocused, setKeyboardValue, valueName])

  // NOTE: Need this workaround as duplicate combobox props
  // aren't re-rendered when `value`|`defaultValue` changes
  useEffect(() => {
    setValue(defaultValue)
    setKeyboardValue(valueName)
  }, [defaultValue, setKeyboardValue, valueName])

  const addEndAdornment = useCallback(
    (adornment) => {
      const children = Children.toArray(adornment.props.children)
      if (isMobile) {
        children.unshift(endAdornments)
      } else {
        children.unshift(
          endAdornments,
          <IconButton
            key="virtual-kb"
            size="small"
            onClick={handleKeyboardToggle}
            onMouseDown={handleKeyboardMouseDown}
          >
            <BiSolidKeyboard />
          </IconButton>
        )
      }
      return cloneElement(adornment, {}, children)
    },
    [endAdornments, handleKeyboardMouseDown, handleKeyboardToggle, isMobile]
  )

  const renderOption = useCallback(
    (props, option) => {
      const { key, ...optionProps } = props
      const {
        icon,
        name,
        color,
        size,
        activeIcon,
        activeName,
        activeColor,
        activeSize,
      } = indexedOptions[option] ?? {}

      const direction =
        labelPlacement === 'start'
          ? 'row-reverse'
          : labelPlacement === 'end'
            ? 'row'
            : ''

      const selected = option === value
      const currentLabel = selected ? getOrDefault(activeName, name) : name
      const currentIcon = selected
        ? (getOrDefault(activeIcon, icon) ?? activeDefaults.icon)
        : icon
      const currentColor = selected
        ? (getOrDefault(activeColor, color) ?? activeDefaults.color)
        : color
      const currentSize = selected
        ? (getOrDefault(activeSize, size) ?? activeDefaults.size)
        : size

      const markerStyle = {
        verticalAlign: 'middle',
        margin: '0 4px',
        ...(activeIcon && { border: '1px outset #fff' }),
        ...(labelPlacement === 'start' && { margin: '0 8px' }),
      }

      return (
        <Stack
          key={key}
          useFlexGap
          spacing={1}
          {...{ direction }}
          sx={{
            borderRadius: '8px',
            margin: '5px',
            [`&.${autocompleteClasses.option}`]: {
              padding: '8px',
            },
          }}
          component="li"
          {...optionProps}
        >
          {currentIcon ? (
            <FetchedIcon
              iconName={currentIcon}
              color={currentColor}
              size={currentSize ?? DEFAULT_SIZE}
              style={markerStyle}
            />
          ) : currentColor ? (
            <IoSquareSharp
              color={currentColor}
              size={currentSize ?? DEFAULT_SIZE}
              style={markerStyle}
            />
          ) : currentSize ? (
            <GiEmptyChessboard
              size={currentSize ?? DEFAULT_SIZE}
              style={markerStyle}
            />
          ) : null}
          <RichLabel
            text={currentLabel ?? option}
            rich={propAttrs.richText === true}
          />
        </Stack>
      )
    },
    [activeDefaults, indexedOptions, labelPlacement, propAttrs.richText, value]
  )

  const getOptionDisabled = useCallback(
    (option) => !getOrDefault(indexedOptions[option]?.enabled, true),
    [indexedOptions]
  )

  const renderInput = useCallback(
    (params) => (
      // The placeholder in the API serves as a label in the context of the MUI component.
      <TextField
        label={
          placeholder && (
            <RichLabel text={placeholder} rich={propAttrs.richText === true} />
          )
        }
        helperText={
          helperText && (
            <RichLabel text={helperText} rich={propAttrs.richText === true} />
          )
        }
        {...{ inputRef, fullWidth, ...params }}
        onSelect={handleSelectionChange}
        slotProps={{
          ...params.slotProps,
          ...slotProps,
          input: {
            ...params.slotProps.input,
            ...(!disabled && {
              startAdornment: (
                <>
                  {startAdornments}
                  {params.slotProps.input.startAdornment}
                </>
              ),
            }),
            ...(!(disabled || readOnly) && {
              endAdornment: addEndAdornment(
                params.slotProps.input.endAdornment
              ),
            }),
            ...slotProps?.input,
          },
        }}
      />
    ),
    [
      addEndAdornment,
      disabled,
      fullWidth,
      handleSelectionChange,
      helperText,
      inputRef,
      placeholder,
      propAttrs.richText,
      readOnly,
      slotProps,
      startAdornments,
    ]
  )

  const handleInputChange = useCallback(
    (event, newInputValue, reason) => {
      if (reason === 'input' || reason === 'clear') {
        // avoid infinite loop when loading component
        setKeyboardValue(newInputValue)
      }
    },
    [setKeyboardValue]
  )

  const handleChange = useCallback(
    (event, newValue) => {
      if (disabled) return
      onChange([newValue])
      setValue(newValue)
      setKeyboardValue(getOptionLabel(newValue))
    },
    [disabled, getOptionLabel, onChange, setKeyboardValue]
  )

  return (
    <Autocomplete
      disablePortal
      // Prevents issues when the clear button is clicked and
      // `valueText` is temporarily `null` (since `setValueText`
      // is async and hasn't updated yet)
      inputValue={valueText ?? ''}
      {...{
        disabled,
        readOnly,
        options,
        value,
        fullWidth,
        sx,
        getOptionLabel,
        getOptionDisabled,
        renderOption,
        renderInput,
      }}
      onInputChange={handleInputChange}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    />
  )
}
ComboboxBase.propTypes = {
  helperText: PropTypes.string,
  propAttrs: PropTypes.object,
  sx: PropTypes.oneOfType([
    PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.func, PropTypes.object, PropTypes.bool])
    ),
    PropTypes.func,
    PropTypes.object,
  ]),
  onChange: PropTypes.func,
}

export default ComboboxBase
