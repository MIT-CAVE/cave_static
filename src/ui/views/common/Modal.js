import { Box, Modal, IconButton, useMediaQuery } from '@mui/material'
import * as R from 'ramda'
import { useEffect, useRef } from 'react'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { useDispatch, useSelector } from 'react-redux'

import { renderPropsLayout } from './renderLayout'

import { sendCommand } from '../../../data/data'
import { mutateLocal } from '../../../data/local'
import {
  selectModal,
  selectMirrorMode,
  selectOpenModal,
  selectOpenModalData,
  selectSync,
  selectCurrentTime,
  selectLocalizedArcTypes,
  selectLocalizedNodeTypes,
  selectLocalizedGeoTypes,
  selectRichTextDefault,
} from '../../../data/selectors'
import { APP_BAR_WIDTH } from '../../../utils/constants'
import { layoutType } from '../../../utils/enums'
import { useModalClickAway, useRichText } from '../../../utils/hooks'
import { resolveRichText } from '../../../utils/richText'
import ClusterModal from '../../compound/ClusterModal'
import RichLabel from '../../compound/RichLabel'

import { addValuesToProps, includesPath } from '../../../utils'

const styles = {
  modal: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    ml: 'auto',
    mr: 'auto',
    p: 1,
  },
  mobileModal: {
    position: 'fixed',
    inset: 0,
    p: 0,
    alignItems: 'stretch',
  },
  paper: {
    position: 'absolute',
    border: 1,
    borderColor: 'text.secondary',
    borderRadius: 1,
    bgcolor: 'background.paper',
    boxShadow: 5,
    p: (theme) => theme.spacing(2, 4, 3),
    color: 'text.primary',
    maxWidth: `calc(100vw - ${2 * APP_BAR_WIDTH + 1}px)`,
    maxHeight: `calc(100vh - ${2 * APP_BAR_WIDTH + 1}px)`,
    overflow: 'auto',
    ml: 'auto',
    mr: 'auto',
    pb: 4,
  },
  mobilePaper: {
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
    pb: 2,
    overflowX: 'auto',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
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
  mobileHeader: {
    minHeight: 56,
    flexShrink: 0,
    alignItems: 'center',
    p: 1,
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
}

// Track whether an input inside `paperRef` had focus at the latest mousedown.
// By the time `onClose` fires with `backdropClick`, native blur has already
// moved focus off the input, so we have to sample it before that transition.
const useHadFocusedInputOnMouseDown = (paperRef) => {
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
  }, [paperRef])
  return hadFocusedInputRef
}

const GeneralModal = ({ title, richText, children, onBack }) => {
  const sync = useSelector(selectSync)
  const mirrorMode = useSelector(selectMirrorMode)
  const dispatch = useDispatch()
  const modalRef = useRef(null)
  const paperRef = useRef(null)
  const hadFocusedInputRef = useHadFocusedInputOnMouseDown(paperRef)
  const isMobile = useMediaQuery('(max-width: 768px)')

  const handleClose = (event, reason) => {
    // Swallow a backdrop click that also blurred an input inside the
    // modal — one click should only exit the input context, not the modal.
    if (reason === 'backdropClick' && hadFocusedInputRef.current) {
      hadFocusedInputRef.current = false
      return
    }
    dispatch(
      mutateLocal({
        path: ['panes', 'paneState', 'center'],
        value: {},
        sync: !includesPath(R.values(sync), ['panes', 'paneState', 'center']),
      })
    )
  }

  const handleModalClose = useModalClickAway({
    modalRef,
    onClose: handleClose,
  })

  return (
    <Modal
      ref={modalRef}
      sx={[styles.modal, isMobile && styles.mobileModal]}
      disablePortal={!isMobile}
      disableEnforceFocus
      disableAutoFocus
      open
      onClose={handleModalClose}
    >
      <Box ref={paperRef} sx={[styles.paper, isMobile && styles.mobilePaper]}>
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
              onClick={onBack}
            >
              {mirrorMode ? <MdChevronRight /> : <MdChevronLeft />}
            </IconButton>
          )}
          <RichLabel text={title} rich={richText === true} />
        </Box>
        {children}
      </Box>
    </Modal>
  )
}

const MapFeatureModal = ({ onBack }) => {
  const open = useSelector(selectOpenModal)
  const currentTime = useSelector(selectCurrentTime)
  const arcData = useSelector(selectLocalizedArcTypes)
  const nodeData = useSelector(selectLocalizedNodeTypes)
  const geoData = useSelector(selectLocalizedGeoTypes)
  const dispatch = useDispatch()
  const richText = useRichText(open.richText)
  const { cluster_id, feature, type, layout, props, mapId } = open
  const key = JSON.parse(R.prop('key', open))
  const featureData =
    feature === 'arcs' ? arcData : feature === 'nodes' ? nodeData : geoData

  const getCurrentVal = (propId) =>
    R.path([key[0], 'data', 'valueLists', propId, parseInt(key[1])])(
      featureData
    )

  const onChangeProp = (prop, propId) => (value) => {
    const usesTime = R.hasPath(
      [
        [
          key[0],
          'data',
          'valueLists',
          'timeValues',
          currentTime,
          propId,
          parseInt(key[1]),
        ],
      ],
      featureData
    )
    const dataPath = usesTime
      ? [
          'data',
          key[0],
          'data',
          'valueLists',
          'timeValues',
          currentTime,
          propId,
          parseInt(key[1]),
        ]
      : ['data', key[0], 'data', 'valueLists', propId, parseInt(key[1])]
    dispatch(
      sendCommand({
        command: 'mutate_session',
        data: {
          data_name: 'mapFeatures',
          data_path: dataPath,
          data_value: value,
          mutation_type: 'mutate',
          api_command: R.prop('apiCommand', prop),
          api_command_keys: R.prop('apiCommandKeys', prop),
        },
      })
    )
  }
  return R.isNotNil(cluster_id) ? (
    <ClusterModal
      title={type}
      cluster_id={cluster_id}
      mapId={mapId}
      parentModal={open}
      onBack={onBack}
    >
      {renderPropsLayout({
        layout,
        items: props,
        richText: open.richText,
        getCurrentVal,
        onChangeProp,
      })}
    </ClusterModal>
  ) : (
    <GeneralModal title={type} richText={richText} onBack={onBack}>
      {renderPropsLayout({
        layout,
        items: props,
        richText: open.richText,
        getCurrentVal,
        onChangeProp,
      })}
    </GeneralModal>
  )
}

const PaneModal = ({ onBack }) => {
  const open = useSelector(selectOpenModal)
  const modal = useSelector(selectOpenModalData)
  const dispatch = useDispatch()

  const richTextDefault = useSelector(selectRichTextDefault)
  const { layout, name, props, values, richText } = modal
  const propsWithValues = addValuesToProps(props, values)
  const modalLayout = R.pipe(
    R.defaultTo({ type: layoutType.GRID }),
    R.unless(R.has('numColumns'), R.assoc('numColumns', 1))
  )(layout)

  const onChangeProp = (prop, propId) => (value) => {
    dispatch(
      sendCommand({
        command: 'mutate_session',
        data: {
          data_name: 'panes',
          data_path: ['data', open, 'values', propId],
          data_value: value,
          mutation_type: 'mutate',
          api_command: R.prop('apiCommand', prop),
          api_command_keys: R.prop('apiCommandKeys', prop),
        },
      })
    )
  }

  return (
    <GeneralModal
      title={name}
      richText={resolveRichText(richText, richTextDefault)}
      onBack={onBack}
    >
      {renderPropsLayout({
        layout: modalLayout,
        items: propsWithValues,
        richText,
        onChangeProp,
      })}
    </GeneralModal>
  )
}

const AppModal = ({ onBackToAppBar }) => {
  const open = useSelector(selectOpenModal)
  const fullModal = useSelector(selectModal)
  const sync = useSelector(selectSync)
  const dispatch = useDispatch()
  if (R.isEmpty(open)) return null
  const type = R.propOr('pane', 'type', fullModal)
  const handleBack = () => {
    const previousModal =
      type === 'feature' ? R.prop('previousModal', open) : null
    dispatch(
      mutateLocal({
        path: ['panes', 'paneState', 'center'],
        value: R.isNotNil(previousModal)
          ? { open: previousModal, type: 'feature' }
          : {},
        sync: !includesPath(R.values(sync), ['panes', 'paneState', 'center']),
      })
    )
    if (type === 'pane' && R.isNotNil(fullModal.returnToAppBarSide)) {
      onBackToAppBar?.(fullModal.returnToAppBarSide)
    }
  }
  return type === 'pane' ? (
    <PaneModal onBack={handleBack} />
  ) : (
    <MapFeatureModal onBack={handleBack} />
  )
}
export { AppModal, GeneralModal }
