import {
  Box,
  IconButton,
  Modal,
  Typography,
  useMediaQuery,
} from '@mui/material'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TablePagination from '@mui/material/TablePagination'
import TableRow from '@mui/material/TableRow'
import PropTypes from 'prop-types'
import * as R from 'ramda'
import { useCallback, useRef, useState } from 'react'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { useDispatch, useSelector } from 'react-redux'

import RichLabel from './RichLabel'

import { mutateLocal } from '../../data/local'
import {
  selectLocalizedNodeTypes,
  selectMergedNodes,
  selectMirrorMode,
  selectNodeClustersAtZoomFunc,
  selectSync,
} from '../../data/selectors'
import { useModalClickAway, useRichText } from '../../utils/hooks'
import { resolveRichText } from '../../utils/richText'

import { includesPath } from '../../utils'

const styles = {
  modal: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 'auto',
    color: 'text.primary',
    bgcolor: 'background.paper',
    border: 1,
    borderRadius: 1,
    borderColor: 'text.primary',
    boxShadow: 24,
    p: 3,
  },
  mobileModal: {
    position: 'fixed',
    inset: 0,
    top: 0,
    left: 0,
    transform: 'none',
    width: '100%',
    height: '100%',
    border: 0,
    borderRadius: 0,
    p: 2,
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    minWidth: 0,
    maxWidth: '100vw',
    maxHeight: '100vh',
    overflowX: 'auto',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
  },
  mobileHeader: {
    minHeight: 56,
    alignItems: 'center',
    flexShrink: 0,
    justifyContent: 'center',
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
  title: {
    p: 0.5,
    mb: 2,
    whiteSpace: 'nowrap',
  },
}

// `title` is the id of the feature type of the cluster, which is used to find it.
// The title of the modal shows the `name` of the type instead, when it has one.
const ClusterModal = ({
  title,
  cluster_id,
  mapId,
  onBack,
  parentModal,
  ...props
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)')
  const mirrorMode = useSelector(selectMirrorMode)
  const sync = useSelector(selectSync)
  const dispatch = useDispatch()
  const modalRef = useRef(null)

  const handleClose = useCallback(() => {
    dispatch(
      mutateLocal({
        path: ['panes', 'paneState', 'center'],
        value: {},
        sync: !includesPath(R.values(sync), ['panes', 'paneState', 'center']),
      })
    )
  }, [dispatch, sync])

  const handleModalClose = useModalClickAway({
    modalRef,
    onClose: handleClose,
  })

  const groupedNodesAtZoom = useSelector(selectNodeClustersAtZoomFunc)
  const targetCluster = R.find(
    R.allPass([
      R.path(['properties', 'cluster']),
      R.pathEq(cluster_id, ['properties', 'cluster_id']),
      R.pathEq(title, ['properties', 'type']),
    ])
  )(groupedNodesAtZoom(mapId).data)
  // get all nodes in cluster
  const nodeData = R.toPairs(
    R.pick(
      targetCluster.properties.grouped_ids,
      R.propOr(
        [],
        targetCluster.properties.type,
        useSelector(selectMergedNodes)
      )
    )
  ) //.map(node => node[1])
  const featureType = useSelector(selectLocalizedNodeTypes)[title]
  // The `richText` of the feature type, with the app default as its root
  const typeRichText = useRichText(featureType?.richText)
  // generate table columns for given cluster's props
  const tableColumns = [{ id: 'name', label: 'Name', minWidth: 170 }]
  for (const prop of Object.keys(nodeData[0][1].props)) {
    const propData = nodeData[0][1].props[prop]
    const name = R.propOr(prop, 'name', propData)
    tableColumns.push({
      id: prop,
      label: (
        <RichLabel
          text={name}
          rich={resolveRichText(propData.richText, typeRichText) === true}
        />
      ),
      minWidth: 170,
      align: 'right',
    })
  }

  // generate table rows for given cluster's node data
  const createData = (node) => {
    // The `name` of a node is the name of its feature type, so it is rich as the
    // type is. Without a name, the id of the node is shown as it is
    const data = {
      name: R.propOr(node[0], 'name', node[1]),
      nameRich: R.has('name', node[1]) && typeRichText === true,
      id: node[0],
    }
    for (const prop of Object.keys(node[1].props)) {
      data[prop] = node[1].values[prop].toString()
    }
    return data
  }
  const tableRows = nodeData.map((node) => createData(node))

  const StickyHeadTable = (rows, columns) => {
    const [page, setPage] = useState(0)
    const [rowsPerPage, setRowsPerPage] = useState(10)

    const handleChangePage = (_, newPage) => {
      setPage(newPage)
    }

    const handleChangeRowsPerPage = (event) => {
      setRowsPerPage(+event.target.value)
      setPage(0)
    }

    return (
      <Paper sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
        <TableContainer
          sx={[
            { maxHeight: 440 },
            isMobile && {
              maxWidth: '100%',
              overflowX: 'auto',
              overflowY: 'auto',
            },
          ]}
        >
          <Table stickyHeader aria-label="sticky table">
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell
                    key={column.id}
                    align={column.align}
                    style={{ minWidth: column.minWidth }}
                  >
                    {column.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((row) => {
                  return (
                    <TableRow
                      hover
                      onClick={() => {
                        // get node data for clicked row
                        const node = nodeData.find((node) => node[0] === row.id)
                        // open map modal with node data
                        dispatch(
                          mutateLocal({
                            path: ['panes', 'paneState', 'center'],
                            value: {
                              open: {
                                ...node[1],
                                feature: 'nodes',
                                type: R.propOr(node[1].type, 'name')(node[1]),
                                key: JSON.stringify([
                                  targetCluster.properties.type,
                                  node[0],
                                ]),
                                mapId,
                                previousModal: parentModal,
                              },
                              type: 'feature',
                            },
                            sync: !includesPath(R.values(sync), [
                              'panes',
                              'paneState',
                              'center',
                            ]),
                          })
                        )
                      }}
                      role="checkbox"
                      tabIndex={-1}
                      key={row.id}
                    >
                      {columns.map((column) => {
                        const value = row[column.id]
                        return (
                          <TableCell key={column.id} align={column.align}>
                            {column.id === 'name' ? (
                              <RichLabel text={value} rich={row.nameRich} />
                            ) : column.format && typeof value === 'number' ? (
                              column.format(value)
                            ) : (
                              value
                            )}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  )
                })}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[10, 25, 100]}
          component="div"
          count={rows.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Paper>
    )
  }

  return (
    <Modal
      ref={modalRef}
      disablePortal={!isMobile}
      disableEnforceFocus
      disableAutoFocus
      open
      onClose={handleModalClose}
      {...props}
    >
      <Box sx={[styles.modal, isMobile && styles.mobileModal]}>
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
              onClick={onBack ?? handleClose}
            >
              {mirrorMode ? <MdChevronRight /> : <MdChevronLeft />}
            </IconButton>
          )}
          <Typography sx={styles.title} variant="h5">
            Grouped{' '}
            <RichLabel
              text={featureType?.name ?? title}
              rich={featureType?.name != null && typeRichText === true}
            />
          </Typography>
        </Box>
        <Box
          sx={[
            { overflow: 'auto', maxHeight: '80vh', maxWidth: '90vw' },
            isMobile && {
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              maxHeight: 'none',
              maxWidth: '100%',
              overflowX: 'auto',
              overflowY: 'auto',
            },
          ]}
        >
          {StickyHeadTable(tableRows, tableColumns)}
        </Box>
      </Box>
    </Modal>
  )
}
ClusterModal.propTypes = {
  title: PropTypes.string,
  children: PropTypes.node,
  mapId: PropTypes.string,
  onBack: PropTypes.func,
  parentModal: PropTypes.object,
}

export default ClusterModal
