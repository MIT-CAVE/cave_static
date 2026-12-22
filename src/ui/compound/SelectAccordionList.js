import {
  Autocomplete,
  Chip,
  ClickAwayListener,
  Divider,
  IconButton,
  Stack,
  TextField,
  autocompleteClasses,
} from '@mui/material'
import PropTypes from 'prop-types'
import * as R from 'ramda'
import { Fragment, memo, useCallback, useMemo, useState } from 'react'
import { IoMdCloseCircle } from 'react-icons/io'
import {
  MdAddCircle,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
} from 'react-icons/md'

import OverflowText from './OverflowText'
import RichLabel from './RichLabel'
import SelectAccordion from './SelectAccordion'

const styles = {
  // [`.${autocompleteClasses.popperDisablePortal}`]: {
  //   width: 'auto !important',
  //   maxWidth: 'calc(100% - 32px)',
  // },
  [`.${autocompleteClasses.input}`]: {
    p: '0 !important',
    minWidth: '0 !important',
  },
  [`.${autocompleteClasses.inputRoot}`]: {
    borderRadius: 0,
    flex: '1 1 auto',
    flexWrap: 'nowrap',
  },
  '.MuiFormControl-root': {
    height: '100%',
  },
  listbox: {
    maxHeight: 'min(40vh, calc(100vh - 96px))',
    overflowY: 'auto',
    WebkitOverflowScrolling: 'touch',
  },
}

const SelectAccordionList = ({
  disabled,
  values,
  label,
  placeholder,
  maxGrouping,
  itemGroups = {},
  getLabel = R.identity,
  getSubLabel = R.identity,
  richText,
  onClickAway = R.identity,
  onAddGroup,
  onChangeGroupIndex,
  onDeleteGroup,
  onSelectGroup,
  ...props
} = {}) => {
  const [open, setOpen] = useState(false)
  const [subOpen, setSubOpen] = useState([])

  const options = useMemo(() => R.pipe(R.length, R.range(0))(values), [values])

  const isRich = useCallback(
    (item, subItem) =>
      (typeof richText === 'function' ? richText(item, subItem) : richText) ===
      true,
    [richText]
  )

  const getTagLabel = useCallback(
    (value) => (
      <>
        <RichLabel text={getLabel(value[0])} rich={isRich(value[0])} />
        {' \u279D '}
        <RichLabel
          text={getSubLabel(value[0], value[1])}
          rich={isRich(value[0], value[1])}
        />
      </>
    ),
    [getLabel, getSubLabel, isRich]
  )

  const handleClickAway = useCallback(
    (event) => {
      if (R.includes(true)(subOpen)) return
      onClickAway(event)
      setOpen(false)
    },
    [onClickAway, subOpen]
  )

  return (
    <ClickAwayListener touchEvent={false} onClickAway={handleClickAway}>
      <Autocomplete
        {...{ disabled, open, options, ...props }}
        sx={styles}
        slotProps={{
          // Using the `popper` slot since `.MuiAutocomplete-popperDisablePortal` doesn't seem to work
          popper: {
            sx: {
              width: '100%',
            },
          },
          listbox: { sx: styles.listbox },
        }}
        multiple
        fullWidth
        disablePortal
        disableListWrap
        disableClearable
        disableCloseOnSelect
        noOptionsText="No Groups"
        value={values}
        getOptionLabel={R.toString}
        isOptionEqualToValue={(index, value) => R.equals(value)(values[index])}
        onOpen={() => {
          setOpen(true)
        }}
        renderOption={(props, optionIndex) => {
          const { key, ...other } = R.dissoc('aria-selected')(props)
          const isLast = optionIndex === values.length - 1
          return (
            <Fragment key={key}>
              <li {...other}>
                <SelectAccordion
                  {...{ itemGroups, getLabel, getSubLabel, richText }}
                  fullWidth
                  placeholder="Group By"
                  values={R.when(
                    R.any(R.isNil),
                    R.always('')
                  )(values[optionIndex] ?? [])}
                  open={subOpen[optionIndex] ?? false}
                  onOpen={() => {
                    setSubOpen(R.assoc(optionIndex, true))
                  }}
                  onClose={() => {
                    setSubOpen(R.assoc(optionIndex, false))
                  }}
                  onSelect={onSelectGroup(optionIndex)}
                />
                {values.length > 1 && (
                  <Stack direction="column" spacing={0.5} sx={{ ml: 1 }}>
                    <IconButton
                      size="small"
                      disabled={optionIndex < 1}
                      onClick={(event) => {
                        event.stopPropagation()
                        onChangeGroupIndex(optionIndex, optionIndex - 1)
                      }}
                    >
                      <MdKeyboardArrowUp />
                    </IconButton>
                    <IconButton
                      size="small"
                      disabled={isLast}
                      onClick={(event) => {
                        event.stopPropagation()
                        onChangeGroupIndex(optionIndex, optionIndex + 1)
                      }}
                    >
                      <MdKeyboardArrowDown />
                    </IconButton>
                  </Stack>
                )}
                <IconButton
                  size="small"
                  sx={{ ml: 1 }}
                  onClick={(event) => {
                    event.stopPropagation()
                    onDeleteGroup(optionIndex)
                  }}
                >
                  <IoMdCloseCircle />
                </IconButton>
              </li>
              {!isLast && <Divider component="li" sx={{ opacity: 0.6 }} />}
            </Fragment>
          )
        }}
        renderValue={(value, getItemProps) =>
          value.map((option, index) => {
            const { key, ...props } = getItemProps({ index })
            const undefGroup = option[0] == null
            return (
              <Chip
                key={key}
                {...props}
                variant={undefGroup ? 'outlined' : 'filled'}
                color={undefGroup ? 'warning' : 'default'}
                label={undefGroup ? 'All' : getTagLabel(option)}
                onDelete={() => {
                  onDeleteGroup(index)
                }}
                onClick={() => {
                  setOpen(true)
                  setSubOpen(R.assoc(index, true))
                }}
              />
            )
          })
        }
        renderInput={(params) => {
          const slotProps = params.slotProps ?? {}
          const inputProps = slotProps.input ?? params.InputProps ?? {}
          const htmlInputProps = slotProps.htmlInput ?? params.inputProps ?? {}
          const other = R.omit(
            ['slotProps', 'InputProps', 'inputProps'],
            params
          )
          // HACK: This workaround ensures proper marqueeing of overflowing tags since tag elements
          // rendered as part of the `startAdornment` prop of a MUI `InputBase` component.
          return (
            <TextField
              fullWidth
              {...{ label, ...other }}
              slotProps={{
                ...slotProps,
                input: {
                  ...inputProps,
                  startAdornment: (
                    <>
                      <OverflowText>
                        {inputProps.startAdornment ?? placeholder}
                      </OverflowText>
                      {values.length < maxGrouping && (
                        <IconButton
                          {...{ disabled }}
                          size="small"
                          sx={{ ml: 0.5 }}
                          onClick={onAddGroup}
                        >
                          <MdAddCircle />
                        </IconButton>
                      )}
                    </>
                  ),
                },
                htmlInput: {
                  ...htmlInputProps,
                  readOnly: true,
                },
              }}
            />
          )
        }}
      />
    </ClickAwayListener>
  )
}
SelectAccordionList.propTypes = {
  disabled: PropTypes.bool,
  values: PropTypes.oneOfType([PropTypes.array, PropTypes.string]),
  header: PropTypes.string,
  maxGrouping: PropTypes.number,
  itemGroups: PropTypes.object,
  getLabel: PropTypes.func,
  getSubLabel: PropTypes.func,
  richText: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
  onClickAway: PropTypes.func,
  onAddGroup: PropTypes.func,
  onChangeGroupIndex: PropTypes.func,
  onDeleteGroup: PropTypes.func,
  onSelectGroup: PropTypes.func,
}

export default memo(SelectAccordionList)
