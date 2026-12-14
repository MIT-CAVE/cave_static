import {
  Modal,
  Typography,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Box,
  IconButton,
  useMediaQuery,
} from '@mui/material'
import * as R from 'ramda'
import { useCallback, useContext, useMemo, useRef } from 'react'
import {
  MdChevronLeft,
  MdChevronRight,
  MdGpsFixed,
  MdMap,
} from 'react-icons/md'
import { PiPerspective } from 'react-icons/pi'
import { useSelector, useDispatch } from 'react-redux'

import { MapContext } from './useMapApi'

import { closeMapModal, viewportUpdate } from '../../../data/local/mapSlice'
import {
  selectOptionalViewportsFunc,
  selectMapModal,
  selectMirrorMode,
  selectMapStyleOptions,
  selectMapProjectionOptionsFunc,
  selectMapRichText,
} from '../../../data/selectors'
import {
  useModalClickAway,
  useMutateStateWithSync,
  useRichText,
} from '../../../utils/hooks'

import { FetchedIcon, RichLabel } from '../../compound'

import { withIndex } from '../../../utils'

const styles = {
  modal: {
    position: 'fixed',
    display: 'flex',
    p: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileModal: {
    position: 'fixed',
    inset: 0,
    p: 0,
    alignItems: 'stretch',
  },
  paper: {
    border: 1,
    borderColor: 'text.secondary',
    borderRadius: 1,
    backgroundColor: 'background.paper',
    boxShadow: 5,
    p: (theme) => theme.spacing(2, 4, 3),
    color: 'text.primary',
  },
  title: {
    p: 0.5,
    whiteSpace: 'nowrap',
  },
  listPaper: {
    position: 'absolute',
    right: '64px',
    bottom: '72px',
    width: '280px',
    maxHeight: 'calc(100% - 100px)',
    overflowY: 'auto',
    border: 1,
    borderColor: 'text.secondary',
    borderRadius: 1,
    bgcolor: 'background.paper',
    boxShadow: 5,
    p: (theme) => theme.spacing(2, 2, 1),
    color: 'text.primary',
  },
  mobileListPaper: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
    minWidth: 0,
    maxWidth: '100vw',
    maxHeight: 'none',
    border: 0,
    borderRadius: 0,
    p: 2,
    overflowX: 'auto',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  flexSpaceBetween: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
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
  mobileTitle: {
    flexGrow: 1,
    pl: 6,
    textAlign: 'center',
  },
}

const ListModal = ({
  title,
  richText,
  options,
  defaultIcon: DefaultIcon,
  onClose,
  onSelect,
}) => {
  const modalRef = useRef(null)
  const handleClose = useModalClickAway({ modalRef, onClose })
  const isMobile = useMediaQuery('(max-width: 768px)')
  const mirrorMode = useSelector(selectMirrorMode)

  return (
    <Modal
      ref={modalRef}
      open
      disablePortal={!isMobile}
      disableAutoFocus
      disableEnforceFocus
      sx={[styles.modal, isMobile && styles.mobileModal]}
      onClose={handleClose}
    >
      <Box sx={[styles.listPaper, isMobile && styles.mobileListPaper]}>
        <Box sx={styles.flexSpaceBetween}>
          {isMobile && (
            <IconButton
              aria-label="Back to map"
              sx={[
                styles.closeButton,
                mirrorMode
                  ? { left: 0, borderRadius: '0 36px 36px 0' }
                  : { right: 0, borderRadius: '36px 0 0 36px' },
              ]}
              onClick={onClose}
            >
              {mirrorMode ? <MdChevronRight /> : <MdChevronLeft />}
            </IconButton>
          )}
          <Typography
            id="viewports-pad-title"
            variant="h5"
            sx={[styles.title, isMobile && styles.mobileTitle]}
          >
            {title}
          </Typography>
        </Box>
        <List>
          {withIndex(options).map(({ id, name, icon }) => (
            <ListItemButton key={id} onClick={() => onSelect(id)}>
              <ListItemAvatar>
                <Avatar>
                  {icon ? <FetchedIcon iconName={icon} /> : <DefaultIcon />}
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={<RichLabel text={name} rich={richText === true} />}
              />
            </ListItemButton>
          ))}
        </List>
      </Box>
    </Modal>
  )
}

const MapModal = () => {
  const { mapId } = useContext(MapContext)

  const mapModal = useSelector(selectMapModal)
  const getOptionalViewports = useSelector(selectOptionalViewportsFunc)
  const mapStyleOptions = useSelector(selectMapStyleOptions)
  const getMapProjectionOptions = useSelector(selectMapProjectionOptionsFunc)
  // The `richText` of the map is the root of the names of its viewports,
  // styles and projections
  const richText = useRichText(
    useSelector((state) => selectMapRichText(state, mapId))
  )
  const dispatch = useDispatch()

  const optionalViewports = useMemo(
    () => getOptionalViewports(mapId),
    [getOptionalViewports, mapId]
  )

  const projectionOptions = useMemo(
    () => getMapProjectionOptions(mapId),
    [getMapProjectionOptions, mapId]
  )

  const handleCloseModal = useCallback(
    () => dispatch(closeMapModal({ sync: false })),
    [dispatch]
  )

  const handleSelectMapViewports = useCallback(
    (value) => {
      const viewport = R.pipe(
        R.prop(value),
        // `id` is not necessary here, since that is only
        // added by `withIndex` as a helper property
        R.omit(['name', 'icon'])
      )(optionalViewports)
      dispatch(viewportUpdate({ viewport, mapId, sync: false }))
      handleCloseModal()
    },
    [dispatch, handleCloseModal, mapId, optionalViewports]
  )

  const handleSelectMapStyleId = useMutateStateWithSync(
    (mapStyleId) => {
      handleCloseModal()
      return {
        path: ['maps', 'data', mapId, 'currentStyle'],
        value: mapStyleId,
      }
    },
    [dispatch, handleCloseModal, mapId]
  )

  const handleSelectProjection = useMutateStateWithSync(
    (projection) => {
      handleCloseModal()
      return {
        path: ['maps', 'data', mapId, 'currentProjection'],
        value: projection,
      }
    },
    [dispatch, handleCloseModal, mapId]
  )

  if (!mapModal.isOpen || mapId !== R.pathOr('', ['data', 'mapId'])(mapModal))
    return null

  const feature = R.path(['data', 'feature'])(mapModal)

  return feature === 'viewports' ? (
    <ListModal
      title="Map Viewports"
      richText={richText}
      options={optionalViewports}
      defaultIcon={MdGpsFixed}
      onSelect={handleSelectMapViewports}
      onClose={handleCloseModal}
    />
  ) : feature === 'mapStyles' ? (
    <ListModal
      title="Map Styles"
      richText={richText}
      defaultIcon={MdMap}
      options={mapStyleOptions}
      onSelect={handleSelectMapStyleId}
      onClose={handleCloseModal}
    />
  ) : feature === 'mapProjections' ? (
    <ListModal
      title="Map Projections"
      richText={richText}
      defaultIcon={PiPerspective}
      options={projectionOptions}
      onSelect={handleSelectProjection}
      onClose={handleCloseModal}
    />
  ) : null
}

export default MapModal
