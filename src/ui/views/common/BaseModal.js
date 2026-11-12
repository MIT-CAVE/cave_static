import {
  Box,
  IconButton,
  Modal,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useEffect, useRef } from 'react'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { useSelector } from 'react-redux'

import { selectMirrorMode } from '../../../data/selectors'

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
  backButtonLeft: {
    position: 'absolute',
    left: 20,
  },
  backButtonRight: {
    position: 'absolute',
    right: 20,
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

  return (
    <Modal
      sx={[styles.root, isMobile && styles.mobileRoot, sxRoot]}
      // `disablePortal` keeps this modal inside App.js's `workspace` box
      // instead of `document.body`, so its `position: fixed` root resolves
      // against `workspace` (which `contain: layout` makes a containing
      // block for `fixed` descendants) rather than the viewport. That's
      // what confines it below DockBar instead of under it. The other two
      // flags pair with `disablePortal` for focus handling, matching
      // `GeneralModal`/`ClusterModal`.
      disablePortal={!isMobile}
      disableEnforceFocus
      disableAutoFocus
      {...{ open, ...rootProps }}
      onClose={handleClose}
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
              sx={mirrorMode ? styles.backButtonRight : styles.backButtonLeft}
              onClick={() => handleClose(null, 'backButton')}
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
