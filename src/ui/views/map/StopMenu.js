import {
  Divider,
  FormControlLabel,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Switch,
  ToggleButton,
} from '@mui/material'
import { useCallback, useState } from 'react'
import { MdClose, MdMoreVert } from 'react-icons/md'
import {
  TbColumnInsertLeft,
  TbColumnInsertRight,
  TbRowInsertBottom,
  TbRowInsertTop,
} from 'react-icons/tb'

import { useMenu } from '../../../utils/hooks'

export const NEW_STOP_HIGHLIGHT_ANIMATION = 'newStopHighlight'

/**
 * `sx` for a temporary highlight of a newly added stop. The highlight is a
 * pseudo-element (no layout shift) that holds, then fades out on its own.
 * Clear the highlighted state on `animationend` (checking the event's
 * `animationName`, as child animations bubble) or on interaction.
 *
 * @param {string} inset - CSS `inset` (top right bottom left) of the
 * highlight relative to the stop.
 * @param {number|string} [borderRadius=0] - `sx` `borderRadius` of the
 * highlight (numbers are multiplied by the theme's shape radius).
 */
export const getNewStopHighlightSx = (inset, borderRadius = 0) => ({
  position: 'relative',
  isolation: 'isolate', // Keep the highlight behind the stop's own content
  '&::before': {
    content: '""',
    position: 'absolute',
    inset,
    zIndex: -1,
    pointerEvents: 'none',
    borderRadius,
    animation: `${NEW_STOP_HIGHLIGHT_ANIMATION} 3.5s ease-in-out forwards`,
  },
  [`@keyframes ${NEW_STOP_HIGHLIGHT_ANIMATION}`]: {
    '0%, 40%': { backgroundColor: 'rgb(255 167 38 / 0.35)' },
    '100%': { backgroundColor: 'rgb(255 167 38 / 0)' },
  },
})

/**
 * Smoothly scrolls `element` into view within its closest scrollable ancestor,
 * along the given axis. Unlike `Element.scrollIntoView`, no other ancestor is
 * scrolled, which would shift `overflow: hidden` boxes, such as the app shell
 * or the page embedding the app in an iframe.
 *
 * @param {?Element} element - The element to bring into view.
 * @param {'x'|'y'} axis - The axis to scroll along.
 * @param {'center'|'nearest'} align - `'center'` the element, or move it only
 * as much as needed to be visible (`'nearest'`).
 */
export const scrollWithinParent = (element, axis, align) => {
  const isX = axis === 'x'
  let container = element?.parentElement
  while (container) {
    const style = window.getComputedStyle(container)
    const overflow = isX ? style.overflowX : style.overflowY
    const overflows = isX
      ? container.scrollWidth > container.clientWidth
      : container.scrollHeight > container.clientHeight
    if (overflows && (overflow === 'auto' || overflow === 'scroll')) break
    container = container.parentElement
  }
  if (!container) return

  const start = isX ? 'left' : 'top'
  const end = isX ? 'right' : 'bottom'
  const rect = element.getBoundingClientRect()
  const box = container.getBoundingClientRect()
  const toStart = rect[start] - box[start]
  const toEnd = rect[end] - box[end]
  const delta =
    align === 'center'
      ? (toStart + toEnd) / 2
      : toStart < 0
        ? toStart
        : Math.max(toEnd, 0)
  container.scrollBy({ [start]: delta, behavior: 'smooth' })
}

const ToggleMenuItem = ({ disabled, label, value, onClick }) => (
  <MenuItem {...{ disabled }}>
    <FormControlLabel
      {...{ label }}
      slotProps={{ typography: { variant: 'body2' } }}
      control={
        <Switch
          sx={{ mr: 1 }}
          size="small"
          checked={Boolean(value)}
          onChange={onClick}
        />
      }
    />
  </MenuItem>
)

const BaseMenuItem = ({ disabled, label, reactIcon: ReactIcon, onClick }) => (
  <MenuItem {...{ disabled, onClick }}>
    <ListItemIcon>
      <ReactIcon size={20} />
    </ListItemIcon>
    <ListItemText slotProps={{ primary: { variant: 'body2' } }}>
      {label}
    </ListItemText>
  </MenuItem>
)

/**
 * Menu to add, remove and label a stop of a gradient legend.
 *
 * `index` is the position among the stops of the attribute (color or size),
 * `dataIndices` maps those positions to `gradient.data` indices.
 * Stops that are laid out vertically are added "Above"/"Below", while
 * horizontal ones are added "Before"/"After".
 */
const StopMenu = ({
  index,
  dataIndices,
  editLabelAt,
  attr = 'Color',
  horizontal = false,
  buttonSx,
  onAddAt,
  onRemoveAt,
  onToggleEditLabelAt,
}) => {
  const [menuIndex, setMenuIndex] = useState(null)

  const {
    anchorEl,
    handleOpenMenu: handleOpenMenuRaw,
    handleCloseMenu: handleCloseMenuRaw,
  } = useMenu()

  const handleOpenMenu = useCallback(
    (index) => (event) => {
      handleOpenMenuRaw(event)
      setMenuIndex(index)
    },
    [handleOpenMenuRaw]
  )

  const handleCloseMenu = useCallback(
    (event) => {
      handleCloseMenuRaw(event)
      setMenuIndex(null)
    },
    [handleCloseMenuRaw]
  )

  const dataIndex = dataIndices[index]

  return (
    <div>
      <ToggleButton
        sx={[{ p: '1px', borderRadius: '50%' }, buttonSx]}
        color="warning"
        value="stop-menu"
        selected={index === menuIndex}
        onClick={handleOpenMenu(index)}
      >
        <MdMoreVert size={18} />
      </ToggleButton>
      <Menu
        {...{ anchorEl }}
        open={Boolean(anchorEl)}
        onClose={handleCloseMenu}
        anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }}
        transformOrigin={{
          horizontal: 'right',
          vertical: 'top',
        }}
        slotProps={{ paper: { sx: { width: '21.5ch' } } }}
        sx={{ p: 0 }}
      >
        <BaseMenuItem
          label={`Add ${attr} ${horizontal ? 'Before' : 'Above'}`}
          reactIcon={horizontal ? TbColumnInsertLeft : TbRowInsertTop}
          onClick={(event) => {
            onAddAt(index)
            handleCloseMenu(event)
          }}
        />
        <BaseMenuItem
          label={`Add ${attr} ${horizontal ? 'After' : 'Below'}`}
          reactIcon={horizontal ? TbColumnInsertRight : TbRowInsertBottom}
          onClick={(event) => {
            onAddAt(index + 1)
            handleCloseMenu(event)
          }}
        />
        <Divider />
        <ToggleMenuItem
          label="Edit Label"
          onClick={onToggleEditLabelAt(dataIndex)}
          value={editLabelAt[dataIndex]}
        />
        <Divider />
        <BaseMenuItem
          disabled={dataIndices.length < 3}
          label={`Remove ${attr}`}
          reactIcon={MdClose}
          onClick={(event) => {
            onRemoveAt(dataIndex)
            handleCloseMenu(event)
          }}
        />
      </Menu>
    </div>
  )
}

export default StopMenu
