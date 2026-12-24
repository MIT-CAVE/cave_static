// Hybrid prototype (Base UI + MUI) for CAVE's next Design System,
// intended to be built purely on Base UI (release target: v5+)
import { Field } from '@base-ui/react/field'
import { NumberField as BaseNumberField } from '@base-ui/react/number-field'
import {
  FormControl,
  FormHelperText,
  InputAdornment,
  InputLabel,
  OutlinedInput,
  useMediaQuery,
} from '@mui/material'
import PropTypes from 'prop-types'
import * as R from 'ramda'
import { useCallback, useId, useRef, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import Spinner, {
  SpinnerDecreaseButton,
  SpinnerIncreaseButton,
} from './Spinner'

import { selectVirtualKeyboard } from '../../data/selectors'
import { setInputValue as SetKeyboardInputValue } from '../../data/utilities/virtualKeyboardSlice'
import { labelText } from '../../utils/richText'
import KeyboardToggle from '../compound/KeyboardToggle'
import OverflowText from '../compound/OverflowText'
import RichLabel from '../compound/RichLabel'

import { forceArray, getStatusIcon, NumberFormat } from '../../utils'

const styles = {
  inputComponent: {
    position: 'relative',
  },
  notched: {
    '& .MuiOutlinedInput-notchedOutline > legend': {
      maxWidth: 'calc(100% - 64px)',
    },
  },
  notchedAlt: {
    '& .MuiOutlinedInput-notchedOutline > legend': {
      maxWidth: 'calc(100% - 32px)',
    },
  },
  adornment: {
    maxHeight: 'unset',
    alignSelf: 'stretch',
  },
  spinnerButton: {
    // borderColor: 'divider',
    bgcolor: 'grey.700',
  },
}

// const setRef = (ref, node) => {
//   if (typeof ref === 'function') {
//     ref(node)
//   } else if (ref) {
//     ref.current = node
//   }
// }

const NumberField = ({
  id: idProp,
  name,
  disabled = false,
  error,
  readOnly = false,
  label,
  placeholder,
  value,
  defaultValue,
  min = -Infinity,
  max = Infinity,
  // Actual value stays raw, while the displayed/typed text is in scaled space.
  scale = R.identity,
  inverseScale = R.identity,
  numberFormat: numberFormatRaw,
  step,
  smallStep = 1 / 10 ** (numberFormatRaw?.precision ?? 3),
  largeStep,
  color = 'default',
  helperText,
  richText,
  marqueeLabel = true,
  sx = [],
  fullWidth = true, // NOTE: This will change to `false` in `v4.0.0`
  size = 'medium',
  spinner = 'right',
  decreaseIcon,
  increaseIcon,
  statusIcon,
  hideKeyboardToggle = false,
  endAdornments,
  slotProps,
  onChange,
  onChangeCommitted,
  ...rest
}) => {
  let id = useId()
  if (idProp) {
    id = idProp
  }
  const kbRef = useRef(null)
  const localInputRef = useRef(null)
  const dispatch = useDispatch()
  const virtualKeyboard = useSelector(selectVirtualKeyboard)
  const isMobile = useMediaQuery('(max-width: 768px)')

  const commitTimeoutRef = useRef(-1)

  // The Base UI field operates in scaled (display) space
  const scaledValue = value == null ? value : scale(value)
  const scaledDefaultValue =
    defaultValue === undefined ? undefined : scale(defaultValue)
  const scaledMin = scale(min)
  const scaledMax = scale(max)

  useEffect(() => {
    if (commitTimeoutRef.current !== -1) {
      clearTimeout(commitTimeoutRef.current)
      commitTimeoutRef.current = -1
    }
  }, [value])

  useEffect(() => {
    return () => {
      if (commitTimeoutRef.current !== -1)
        clearTimeout(commitTimeoutRef.current)
    }
  }, [])

  const getCombinedRef = useCallback(
    (baseInputRef) => (node) => {
      localInputRef.current = node
      baseInputRef(node)
    },
    []
  )

  const handleValueChange = (newValue, event) => {
    // if (disabled || readOnly) return // REVIEW: Is this check necessary?

    // Workaround to update virtual keyboard's value when this field changes from virtual keyboard input
    if (event?.type === 'onvirtualkeydown') {
      // console.log('Virtual keyboard change', { value, newValue, event })
      dispatch(SetKeyboardInputValue(`${newValue}`))
    }
    const parsedValue =
      typeof newValue === 'string' ? NumberFormat.parse(newValue) : newValue
    if (scaledValue === parsedValue) return
    // Guard against null (VK close) and NaN (invalid input like 'fish') during typing
    if (parsedValue == null || !Number.isFinite(parsedValue)) return

    onChange?.(event, inverseScale(parsedValue))
  }

  const handleValueCommitted = (newValue, event) => {
    // Base UI's committed `newValue` can trail the last character because its
    // internal state hasn't settled by the time blur fires. Read the live
    // buffer instead: the VK's Redux value when the VK is open, otherwise the
    // input DOM node's current value — both are synchronously up-to-date.
    const fallback = isFinite(scaledMin)
      ? scaledMin
      : isFinite(scaledMax)
        ? scaledMax
        : 0
    const liveText = kbRef.current?.isOpen
      ? virtualKeyboard.inputValue
      : localInputRef.current?.value
    const fromLive =
      liveText != null && liveText !== '' ? NumberFormat.parse(liveText) : NaN
    const safe = Number.isFinite(fromLive)
      ? R.clamp(scaledMin, scaledMax, fromLive)
      : (newValue ?? scaledValue)
    const committedValue = Number.isFinite(safe) ? safe : fallback

    if (commitTimeoutRef.current !== -1) clearTimeout(commitTimeoutRef.current)

    // For blur or Enter events, commit immediately so that any subsequent interactions
    // (e.g. moving a slider or clicking another control) are not overridden by a delayed timer.
    const isBlurOrEnter =
      event?.reason === 'input-blur' ||
      event?.reason === 'keyboard' ||
      event?.type === 'blur' ||
      event?.type === 'focusout' ||
      event?.key === 'Enter' ||
      event?.event?.type === 'blur' ||
      event?.event?.type === 'focusout' ||
      event?.event?.key === 'Enter'

    if (isBlurOrEnter) {
      commitTimeoutRef.current = -1
      onChangeCommitted?.(event, inverseScale(committedValue))
    } else {
      commitTimeoutRef.current = setTimeout(() => {
        onChangeCommitted?.(event, inverseScale(committedValue))
        commitTimeoutRef.current = -1
      }, 500)
    }
  }

  const showKeyboardToggle = !(
    isMobile ||
    hideKeyboardToggle ||
    readOnly ||
    disabled
  )
  const shouldShiftKeyboardToggle =
    showKeyboardToggle && (!spinner || spinner === 'left')
  const controlled = defaultValue === undefined
  return (
    <Field.Root
      {...{ name }}
      render={(props, state) => (
        <FormControl
          ref={props.ref}
          {...{ disabled, error, size, fullWidth, sx }}
          // `focused` is required to apply color to the input.
          // Otherwise, it remains uncolored when blurred.
          focused={
            color !== 'default' || (state.focused && kbRef.current?.isOpen)
          }
          variant="outlined"
        >
          {props.children}
        </FormControl>
      )}
    >
      <BaseNumberField.Root
        onValueChange={controlled ? handleValueChange : undefined}
        onValueCommitted={onChangeCommitted ? handleValueCommitted : undefined}
        {...{
          value: scaledValue,
          defaultValue: scaledDefaultValue,
          min: scaledMin,
          max: scaledMax,
          step,
          smallStep,
          largeStep,
          readOnly,
          // Without an explicit `format`, Base UI's `NumberField` falls back
          // to `Intl.NumberFormat`'s own default of at most 3 fraction
          // digits for the focused/live input buffer, silently truncating
          // any configured `precision` greater than 3.
          format: { maximumFractionDigits: numberFormatRaw.precision ?? 3 },
          ...rest,
        }}
        style={{ width: fullWidth ? '100%' : 'auto' }}
      >
        <InputLabel
          htmlFor={id}
          {...{ color, ...slotProps?.label }}
          sx={[
            // Leave room for keyboard toggler
            showKeyboardToggle && spinner && { maxWidth: 'calc(133% - 118px)' },
            shouldShiftKeyboardToggle && { maxWidth: 'calc(133% - 72px)' },
            ...forceArray(slotProps?.label?.sx),
          ]}
        >
          {marqueeLabel ? (
            <OverflowText text={label}>
              {richText === true && <RichLabel text={label} />}
            </OverflowText>
          ) : (
            <RichLabel text={label} rich={richText === true} />
          )}
        </InputLabel>
        <BaseNumberField.Input
          id={id}
          render={(props, state) => {
            // Here, units are excluded from `format` as
            // they are rendered in the prop container
            // eslint-disable-next-line no-unused-vars
            const { unit, unitPlacement, ...numberFormat } = numberFormatRaw
            return (
              <>
                <OutlinedInput
                  inputRef={getCombinedRef(props.ref)}
                  color={
                    color === 'default' &&
                    state.focused &&
                    kbRef.current?.isOpen
                      ? 'primary'
                      : color
                  }
                  {...{
                    readOnly,
                    fullWidth,
                  }}
                  // The notched outline needs the label as plain text
                  label={labelText(label, richText)}
                  placeholder={labelText(placeholder, richText)}
                  value={state.inputValue}
                  sx={[
                    styles.inputComponent,
                    showKeyboardToggle && spinner && styles.notched,
                    shouldShiftKeyboardToggle && styles.notchedAlt,
                    spinner === 'left' && { pl: 0 },
                    spinner === 'right' && { pr: 0 },
                    spinner === 'leftAndRight' && { px: 0 },
                  ]}
                  slotProps={{
                    ...slotProps,
                    input: {
                      ...props,
                      disabled,
                      inputMode: props.inputMode ?? 'decimal',
                      value: state.focused
                        ? state.inputValue
                        : // Show formatted value when input is blurred
                          NumberFormat.format(state.value, numberFormat),
                      // Match the virtual keyboard's submit: Enter commits (via
                      // the blur path) and releases focus. Base UI treats Enter
                      // as a navigation key and otherwise does nothing.
                      onKeyDown: (e) => {
                        props.onKeyDown?.(e)
                        if (
                          e.key === 'Enter' &&
                          !e.nativeEvent?.isComposing &&
                          !e.defaultPrevented
                        ) {
                          localInputRef.current?.blur()
                        }
                      },
                      ...slotProps?.input,
                      sx: [
                        spinner === 'leftAndRight' && { textAlign: 'center' },
                        ...forceArray(slotProps?.input?.sx),
                      ],
                    },
                  }}
                  startAdornment={
                    spinner &&
                    !disabled && (
                      <InputAdornment
                        position="start"
                        sx={[
                          spinner && styles.adornment,
                          spinner === 'left' && { mr: '14px' },
                        ]}
                      >
                        {spinner === 'left' ? (
                          <Spinner
                            side="left"
                            {...{ disabled, decreaseIcon, increaseIcon }}
                          />
                        ) : spinner === 'leftAndRight' ? (
                          <SpinnerDecreaseButton
                            {...{ disabled }}
                            icon={decreaseIcon}
                            // {...{ size }}
                            sx={[
                              {
                                // borderRight: '1px solid',
                                boxShadow:
                                  'inset -1px 0 0 rgb(255 255 255 / .12)',
                              },
                              size === 'medium' && { px: 1.5 },
                              styles.spinnerButton,
                            ]}
                          />
                        ) : null}
                      </InputAdornment>
                    )
                  }
                  endAdornment={
                    <InputAdornment
                      position="end"
                      sx={[
                        spinner && !disabled && styles.adornment,
                        spinner === 'right' && !disabled && { ml: '14px' },
                      ]}
                    >
                      {endAdornments}
                      {!disabled &&
                        (spinner === 'right' || spinner === true ? (
                          <Spinner
                            side="right"
                            {...{ decreaseIcon, increaseIcon }}
                          />
                        ) : spinner === 'leftAndRight' ? (
                          <SpinnerIncreaseButton
                            icon={increaseIcon}
                            // {...{ size }}
                            sx={[
                              {
                                // borderLeft: '1px solid',
                                boxShadow:
                                  'inset 1px 0 0 rgb(255 255 255 / .12)',
                              },
                              size === 'medium' && { px: 1.5 },
                              styles.spinnerButton,
                            ]}
                          />
                        ) : null)}
                      {color !== 'default' &&
                        statusIcon &&
                        getStatusIcon(color)}
                    </InputAdornment>
                  }
                  onChange={(e) => {
                    if (kbRef.current) {
                      kbRef.current.handleChange(e)
                    } else {
                      props.onChange?.(e)
                    }
                  }}
                  onSelect={props.onSelect}
                  onFocus={(e) => {
                    if (kbRef.current) {
                      kbRef.current.handleFocus(e)
                    } else {
                      props.onFocus?.(e)
                    }
                  }}
                  onBlur={(e) => {
                    if (kbRef.current) {
                      kbRef.current.handleBlur(e)
                    } else {
                      props.onBlur?.(e)
                    }
                  }}
                  onTouchStart={(e) => {
                    if (kbRef.current) {
                      kbRef.current.handleTouchStart(e)
                    } else {
                      props.onTouchStart?.(e)
                    }
                  }}
                  onTouchMove={(e) => {
                    if (kbRef.current) {
                      kbRef.current.handleTouchMove(e)
                    } else {
                      props.onTouchMove?.(e)
                    }
                  }}
                  onTouchEnd={(e) => {
                    if (kbRef.current) {
                      kbRef.current.handleTouchEnd(e)
                    } else {
                      props.onTouchEnd?.(e)
                    }
                  }}
                  onKeyUp={props.onKeyUp}
                />
                {showKeyboardToggle && (
                  <KeyboardToggle
                    ref={kbRef}
                    {...{ disabled, min: scaledMin, max: scaledMax }}
                    inputRef={localInputRef}
                    inputId={id}
                    fieldId={id}
                    keyboardLayout="numPad"
                    focused={state.focused}
                    unformattedValue={state.inputValue}
                    sx={shouldShiftKeyboardToggle && { right: '8px' }}
                    setInputValue={handleValueChange}
                    onChange={props.onChange}
                    onFocus={props.onFocus}
                    onBlur={props.onBlur}
                    onTouchStart={props.onTouchStart}
                    onTouchMove={props.onTouchMove}
                    onTouchEnd={props.onTouchEnd}
                  />
                )}
              </>
            )
          }}
        />
        <FormHelperText sx={{ ml: 0, '&:empty': { mt: 0 } }}>
          <RichLabel text={helperText} rich={richText === true} />
        </FormHelperText>
      </BaseNumberField.Root>
    </Field.Root>
  )
}

NumberField.propTypes = {
  id: PropTypes.string,
  label: PropTypes.node,
  marqueeLabel: PropTypes.bool,
  spinner: PropTypes.oneOf([false, true, 'right', 'left', 'leftAndRight']),
  error: PropTypes.bool,
  size: PropTypes.oneOf(['medium', 'small']),
  onClickAway: PropTypes.func.isRequired,
  onChange: PropTypes.func,
  placeholder: PropTypes.string,
  readOnly: PropTypes.bool,
  disabled: PropTypes.bool,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  min: PropTypes.number,
  max: PropTypes.number,
  scale: PropTypes.func,
  inverseScale: PropTypes.func,
  step: PropTypes.number,
  smallStep: PropTypes.number,
  largeStep: PropTypes.number,
  numberFormat: PropTypes.object,
  color: PropTypes.string,
  helperText: PropTypes.string,
  richText: PropTypes.bool,
  sx: PropTypes.oneOfType([
    PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.func, PropTypes.object, PropTypes.bool])
    ),
    PropTypes.func,
    PropTypes.object,
  ]),
  fullWidth: PropTypes.bool,
  endAdornments: PropTypes.node,
  decreaseIcon: PropTypes.node,
  increaseIcon: PropTypes.node,
  statusIcon: PropTypes.bool,
  hideKeyboardToggle: PropTypes.bool,
  slotProps: PropTypes.object,
}

export default NumberField
