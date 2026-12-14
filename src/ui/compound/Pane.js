import {
  Box,
  Drawer,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material'
import PropTypes from 'prop-types'
import {
  MdPushPin,
  MdOutlinePushPin,
  MdChevronLeft,
  MdChevronRight,
} from 'react-icons/md'

import FetchedIcon from './FetchedIcon'
import RichLabel from './RichLabel'

import { APP_BAR_WIDTH, PANE_WIDTH } from '../../utils/constants'

import { forceArray } from '../../utils'

const styles = {
  drawer: {
    '& .MuiDrawer-paper': {
      height: '100%',
      overflow: 'hidden',
    },
  },
  content: {
    p: 2.5,
    height: '100%',
    boxSizing: 'border-box',
    maxWidth: `calc(100vw - ${2 * APP_BAR_WIDTH + 1}px)`,
    overflow: 'auto',
    position: 'relative',
  },
  mobileDrawer: {
    '& .MuiDrawer-paper': {
      width: '100vw',
      maxWidth: '100vw',
      boxSizing: 'border-box',
      overflowX: 'hidden',
    },
  },
  mobileContent: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    overflowX: 'hidden',
    overflowY: 'auto',
  },
  header: {
    display: 'flex',
    justifyContent: 'center',
    mb: 1,
    p: 2.5,
    fontSize: '25px',
    borderColor: 'text.secondary',
    borderBottom: '2px',
  },
  leftButton: {
    ml: 0.5,
    mr: 'auto',
  },
  rightButton: {
    ml: 'auto',
    mr: 0.5,
  },
  pinButton: {
    p: 0.5,
    border: 'none',
    pointerEvents: '',
  },
  paneSlider: {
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
}

const PaneRoot = ({
  disabled,
  elevation = 3,
  open,
  side,
  isMobile,
  sx = [],
  ...props
}) => (
  <Drawer
    sx={[styles.drawer, isMobile && styles.mobileDrawer, ...forceArray(sx)]}
    anchor={side}
    variant={open ? 'permanent' : 'persistent'} // 'temporary'
    {...{ disabled, elevation, open, ...props }}
  />
)
PaneRoot.propTypes = {
  disabled: PropTypes.bool,
  elevation: PropTypes.oneOf([...Array(25).keys()]),
  open: PropTypes.bool,
  side: PropTypes.string,
  isMobile: PropTypes.bool,
  sx: PropTypes.oneOfType([
    PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.func, PropTypes.object, PropTypes.bool])
    ),
    PropTypes.func,
    PropTypes.object,
  ]),
}

const PaneHeader = ({
  title,
  richText,
  iconName,
  leftButton,
  rightButton,
  pin,
  onPin,
  side,
  sx = [],
  ...props
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)')
  const pinButton = (
    <IconButton
      sx={[
        styles.pinButton,
        leftButton && side === 'right' && { mr: 1.5 },
        rightButton && side === 'left' && { ml: 1.5 },
      ]}
      onClick={onPin}
    >
      {pin ? <MdPushPin /> : <MdOutlinePushPin />}
    </IconButton>
  )
  return (
    <Box sx={[styles.header, ...forceArray(sx)]} {...props}>
      {pin != null && side === 'right' && !isMobile && pinButton}
      <Box sx={styles.leftButton}>{leftButton}</Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6">
          <RichLabel text={title} rich={richText === true} />
        </Typography>
        <FetchedIcon {...{ iconName }} />
      </Stack>
      <Box sx={styles.rightButton}>{rightButton}</Box>
      {pin != null && side === 'left' && !isMobile && pinButton}
    </Box>
  )
}
PaneHeader.propTypes = {
  title: PropTypes.string,
  richText: PropTypes.bool,
  iconName: PropTypes.string,
  color: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  sx: PropTypes.oneOfType([
    PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.func, PropTypes.object, PropTypes.bool])
    ),
    PropTypes.func,
    PropTypes.object,
  ]),
  rightButton: PropTypes.node,
  leftButton: PropTypes.node,
  pin: PropTypes.bool,
  onPin: PropTypes.func,
}

const Pane = ({
  name,
  richText,
  iconName,
  leftButton,
  rightButton,
  pin,
  onPin,
  onBack,
  side,
  width = 'auto',
  open,
  children,
  ...props
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)')

  return (
    <PaneRoot open={open} side={side} {...{ isMobile, ...props }}>
      <PaneHeader
        title={name}
        {...{
          richText,
          iconName,
          leftButton,
          rightButton,
          pin,
          onPin,
          side,
        }}
      />
      <IconButton
        sx={[
          styles.paneSlider,
          side === 'left'
            ? { right: 0, borderRadius: '36px 0 0 36px' }
            : { left: 0, borderRadius: '0 36px 36px 0' },
        ]}
        onClick={() => onBack?.(side)}
      >
        {side === 'left' ? <MdChevronLeft /> : <MdChevronRight />}
      </IconButton>
      <Box
        sx={[
          { minWidth: isMobile ? 0 : PANE_WIDTH, width },
          styles.content,
          isMobile && styles.mobileContent,
        ]}
      >
        <Box sx={isMobile ? styles.mobileContent : { minWidth: 'max-content' }}>
          {children}
        </Box>
      </Box>
    </PaneRoot>
  )
}
Pane.propTypes = {
  name: PropTypes.string,
  richText: PropTypes.bool,
  width: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  children: PropTypes.node,
  side: PropTypes.string,
  onBack: PropTypes.func,
}

export { PaneHeader, PaneRoot }
export default Pane
