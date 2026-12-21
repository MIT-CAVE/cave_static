import { Box, Modal } from '@mui/material'
import * as R from 'ramda'
import { useEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { renderPropsLayout } from './renderLayout'

import { sendCommand } from '../../../data/data'
import { deleteLocal, mutateLocal } from '../../../data/local'
import {
  selectModal,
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
  header: {
    display: 'flex',
    justifyContent: 'center',
    mb: 1,
    p: 2.5,
    fontSize: '25px',
    borderColor: 'text.secondary',
    borderBottom: '2px',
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

const GeneralModal = ({ title, richText, children }) => {
  const sync = useSelector(selectSync)
  const dispatch = useDispatch()
  const modalRef = useRef(null)
  const paperRef = useRef(null)
  const hadFocusedInputRef = useHadFocusedInputOnMouseDown(paperRef)

  const handleClose = (event, reason) => {
    // Swallow a backdrop click that also blurred an input inside the
    // modal — one click should only exit the input context, not the modal.
    if (reason === 'backdropClick' && hadFocusedInputRef.current) {
      hadFocusedInputRef.current = false
      return
    }
    const modalPath = ['panes', 'paneState', 'center']
    const isModalSynced = !includesPath(R.values(sync), modalPath)
    if (isModalSynced) dispatch(deleteLocal({ path: modalPath }))
    dispatch(
      mutateLocal({
        path: modalPath,
        value: {},
        sync: isModalSynced,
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
      sx={styles.modal}
      disablePortal
      disableEnforceFocus
      disableAutoFocus
      open
      onClose={handleModalClose}
    >
      <Box ref={paperRef} sx={styles.paper}>
        <Box sx={styles.header}>
          <RichLabel text={title} rich={richText === true} />
        </Box>
        {children}
      </Box>
    </Modal>
  )
}

const MapFeatureModal = () => {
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
    <ClusterModal title={type} cluster_id={cluster_id} mapId={mapId}>
      {renderPropsLayout({
        layout,
        items: props,
        richText: open.richText,
        getCurrentVal,
        onChangeProp,
      })}
    </ClusterModal>
  ) : (
    <GeneralModal title={type} richText={richText}>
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

const PaneModal = () => {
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

const AppModal = () => {
  const open = useSelector(selectOpenModal)
  const fullModal = useSelector(selectModal)
  if (R.isEmpty(open)) return null
  const type = R.propOr('pane', 'type', fullModal)
  return type === 'pane' ? <PaneModal /> : <MapFeatureModal />
}
export { AppModal, GeneralModal }
