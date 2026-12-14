import {
  Box,
  IconButton,
  Modal,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { createContext, useContext, useEffect, useRef } from 'react'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { useSelector } from 'react-redux'

import { selectMirrorMode } from '../../../data/selectors'
import { useModalClickAway } from '../../../utils/hooks'

// The element modals are portaled into. App.js provides its `workspace` box
// (below `DockBar`). Without a provider (e.g., stories) modals use the default
// container, `document.body`.
export const ModalContainerContext = createContext(null)

const styles = {
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    mx: 'auto',
    p: 1,
  },
  mobileRoot: {
    position: 'fixed',
    inset: 0,
    p: 0,
    alignItems: 'stretch',
  },
  paper: {
    display: 'flex',
    flexDirection: 'column',
    position: 'absolute',
    height: '700px',
    width: '700px',
    maxHeight: '60%',
    maxWidth: '60%',
    p: 2,
    color: 'text.primary',
    bgcolor: 'background.paper',
    border: 1,
    borderColor: 'text.secondary',
    borderRadius: 1,
    boxShadow: 5,
    overflow: 'hidden',
  },
  mobilePaper: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
    maxWidth: '100vw',
    minWidth: 0,
    maxHeight: 'none',
    border: 0,
    borderRadius: 0,
    p: 2,
    overflowX: 'auto',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  header: {
    display: 'flex',
    justifyContent: 'center',
    mb: 1,
    pt: 2,
  },
  mobileHeader: {
    minHeight: 56,
    flexShrink: 0,
    alignItems: 'center',
    pt: 1,
    px: 6,
  },
  closeButton: {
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
  headerExtra: {
    display: 'flex',
    justifyContent: 'center',
    fontWeight: 600,
    mb: 1,
    pb: 2,
  },
}

// TODO: This might replace `GeneralModal` and other modal wrappers
const BaseModal = ({
  open,
  label,
  labelExtra,
  slotProps,
  onClose,
  children,
}) => {
  const {
    root: { sx: sxRoot, ...rootProps } = {},
    paper: { sx: sxPaper, ...paperProps } = {},
  } = slotProps
  const mirrorMode = useSelector(selectMirrorMode)
  const modalContainer = useContext(ModalContainerContext)
  const modalRef = useRef(null)
  const isMobile = useMediaQuery('(max-width: 768px)')
  const paperRef = useRef(null)
  // By the time `onClose` fires for a backdrop click, native blur has already
  // moved focus off any input, so sample the focus state at mousedown instead.
  const hadFocusedInputRef = useRef(false)
  useEffect(() => {
    const onMouseDown = () => {
      const active = document.activeElement
      hadFocusedInputRef.current = Boolean(
        paperRef.current &&
        active &&
        active.tagName === 'INPUT' &&
        paperRef.current.contains(active)
      )
    }
    document.addEventListener('mousedown', onMouseDown, true)
    return () => document.removeEventListener('mousedown', onMouseDown, true)
  }, [])

  const handleClose = (event, reason) => {
    // Swallow a backdrop click that also blurred an input inside the modal —
    // one click should only exit the input context, not the modal.
    if (reason === 'backdropClick' && hadFocusedInputRef.current) {
      hadFocusedInputRef.current = false
      return
    }
    onClose?.(event, reason)
  }

  const handleModalClose = useModalClickAway({
    open: Boolean(open),
    modalRef,
    onClose: handleClose,
  })

  return (
    <Modal
      ref={modalRef}
      sx={[styles.root, isMobile && styles.mobileRoot, sxRoot]}
      // Portal into App.js's `workspace` box instead of `document.body`, so
      // the `position: fixed` root resolves against `workspace` (which
      // `contain: layout` makes a containing block for `fixed` descendants)
      // rather than the viewport. That's what confines it below DockBar
      // instead of under it. Portaling (vs. `disablePortal`) also keeps the
      // root out of any transformed ancestor of the caller (e.g., the legend's
      // `Popper`), which would otherwise become its containing block and
      // shrink the modal.
      container={modalContainer}
      disableEnforceFocus
      disableAutoFocus
      {...{ open, ...rootProps }}
      onClose={handleModalClose}
    >
      <Box
        ref={paperRef}
        sx={[styles.paper, sxPaper, isMobile && styles.mobilePaper]}
        {...paperProps}
        onClick={(event) => {
          event.stopPropagation()
        }}
      >
        <Box sx={[styles.header, isMobile && styles.mobileHeader]}>
          {isMobile && (
            <IconButton
              aria-label="Back to previous view"
              sx={[
                styles.closeButton,
                mirrorMode
                  ? { left: 0, borderRadius: '0 36px 36px 0' }
                  : { right: 0, borderRadius: '36px 0 0 36px' },
              ]}
              onClick={() => handleClose(null, 'closeButton')}
            >
              {mirrorMode ? <MdChevronRight /> : <MdChevronLeft />}
            </IconButton>
          )}
          <Typography component="span" variant="h5">
            {label}
          </Typography>
        </Box>
        {labelExtra && (
          <Typography sx={styles.headerExtra} component="span" color="primary">
            {labelExtra}
          </Typography>
        )}
        {children}
      </Box>
    </Modal>
  )
}

const DataGridModal = ({ open, slotProps = {}, ...props }) => (
  <BaseModal
    slotProps={{
      root: {
        keepMounted: false,
        ...slotProps.root,
      },
      paper: {
        ...slotProps.paper,
      },
    }}
    {...{ open, ...props }}
  />
)

export { DataGridModal }
export default BaseModal
