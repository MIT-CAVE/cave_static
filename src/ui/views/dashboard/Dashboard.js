import {
  Container,
  Paper,
  Fab,
  CircularProgress,
  Box,
  useMediaQuery,
} from '@mui/material'
import PropTypes from 'prop-types'
import * as R from 'ramda'
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { ReactGridLayout } from 'react-grid-layout/legacy'
import { MdAdd } from 'react-icons/md'
import { useSelector } from 'react-redux'
import { AutoSizer } from 'react-virtualized-auto-sizer'

import ChartMenu from './ChartMenu'
import DashboardGlobalOutput from './DashboardGlobalOutputs'

import {
  selectCurrentPage,
  selectPageLayout,
  selectDashboardLockedLayout,
  selectLeftAppBarDisplay,
  selectRightAppBarDisplay,
  selectEditLayoutMode,
  selectChartById,
  selectCharts,
  selectMapExistsById,
} from '../../../data/selectors'
import {
  APP_BAR_WIDTH,
  CHART_DEFAULTS,
  CHART_TYPES_WITH_CONTROLS,
  DEFAULT_NUM_BUCKETS,
  DEFAULT_SYNC_AXES,
} from '../../../utils/constants'
import { chartVariant } from '../../../utils/enums'
import { useIndexedModal, useMutateStateWithSync } from '../../../utils/hooks'
import ChartToolsModal from '../common/ChartToolsModal'
import ColorChangeModal from '../common/ColorChangeModal'
import FilterModal from '../common/FilterModal'
import Map from '../map/Map'

import { getFreeName, getNumActiveFilters } from '../../../utils'

import 'react-grid-layout/css/styles.css'
// eslint-disable-next-line import-x/no-extraneous-dependencies
import 'react-resizable/css/styles.css'

const DashboardChart = lazy(() => import('./DashboardChart'))

// The radius of the card of a chart (a `Paper`). The element that holds the card
// has it too, as it hides the overflow of the shadow of the card, which would
// otherwise be cut into a square.
const getCardRadius = ({ editLayoutMode, isMaximized, isHighlighted }) =>
  isHighlighted ? '7px' : editLayoutMode && !isMaximized ? 5 : 1

const styles = {
  root: {
    display: 'flex',
    position: 'relative',
    height: '100%',
    m: 0,
    p: 1,
    color: 'text.primary',
    bgcolor: 'background.paper',
  },
  paper: {
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    width: (theme) => `calc(100% - ${theme.spacing(3)})`,
    p: 0.5,
    color: 'text.secondary',
    // Inherited by DashboardChart's "Empty Chart Data" placeholder;
    // reset locally rather than removing (see DashboardGlobalOutputs)
    textAlign: 'center',
    flex: '1 1 auto',
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
    // The one of the element that holds it (see `getCardRadius`)
    borderRadius: 'inherit',
  },
  loader: {
    mx: 'auto',
    mt: '25%',
  },
  addChart: {
    position: 'absolute',
    right: '4px',
    bottom: '4px',
  },
}

// TODO: Currently using `react-grid-layout` v2's `/legacy` (v1-compatible) API.
// Migrate to the full v2 API, or
// evaluate `gridstack.js` (https://github.com/gridstack/gridstack.js)
// if it better suits our long-term needs.

const DashboardItem = memo(
  ({
    index,
    chartToolsOpen,
    colorChangeOpen,
    filterOpen,
    onOpenChartTools,
    onOpenColorChange,
    onOpenFilter,
    onRemoveChart,
  }) => {
    const lockedLayout = useSelector(selectDashboardLockedLayout)
    const editLayoutMode = useSelector(selectEditLayoutMode)
    const currentPage = useSelector(selectCurrentPage)
    const chartObj = useSelector((state) => selectChartById(state, index))
    const mapExists = useSelector((state) =>
      selectMapExistsById(state, chartObj?.mapId)
    )

    const isMaximized = R.propOr(false, 'maximized')(chartObj)
    const vizType = R.propOr('groupedOutput', 'type')(chartObj)
    const defaultToZero = R.propOr(false, 'defaultToZero')(chartObj)
    const showNA = R.propOr(false, 'showNA')(chartObj)
    const chartHoverOrder = R.propOr('seriesDesc', 'chartHoverOrder')(chartObj)
    const chartType = R.propOr(chartVariant.BAR, 'chartType')(chartObj)
    const xAxisOrder = R.propOr('default', 'xAxisOrder')(chartObj)

    // The controls below the chart are hidden until asked for. Maximizing the
    // chart always shows them (there is room), and minimizing it goes back to
    // `saved`: what they were before maximizing, or what the user chose while
    // it was maximized. The values of the controls that are not saved in the
    // chart are kept here to tell if any differs from its default.
    const [controls, setControls] = useState({
      open: isMaximized,
      saved: false,
      isMaximized,
    })
    if (controls.isMaximized !== isMaximized) {
      setControls({
        open: isMaximized || controls.saved,
        saved: controls.open,
        isMaximized,
      })
    }
    const showControls = controls.open
    const [controlValues, setControlValues] = useState({})
    const hasControls =
      vizType !== 'map' && CHART_TYPES_WITH_CONTROLS.includes(chartType)
    const controlsModified =
      xAxisOrder !== 'default' ||
      (controlValues.syncAxes ?? DEFAULT_SYNC_AXES) !== DEFAULT_SYNC_AXES ||
      (controlValues.numBuckets ?? DEFAULT_NUM_BUCKETS) !== DEFAULT_NUM_BUCKETS
    const handleControlValueChange = useCallback(
      (key, value) => setControlValues((prev) => ({ ...prev, [key]: value })),
      []
    )

    const path = useMemo(
      () => ['pages', 'data', currentPage, 'charts', index],
      [currentPage, index]
    )

    // Allow session_mutate to perform non-object value update
    const handleChartHover = useMutateStateWithSync(
      (value) => ({
        path,
        value: R.assoc('chartHoverOrder', value)(chartObj),
      }),
      [chartObj, path]
    )

    const handleToggleMaximize = useMutateStateWithSync(
      () => ({
        path,
        value: R.assoc('maximized', !isMaximized)(chartObj),
      }),
      [chartObj, isMaximized, path]
    )

    const handleDefaultToZero = useMutateStateWithSync(
      () => ({
        path,
        value: R.assoc('defaultToZero', !defaultToZero)(chartObj),
      }),
      [chartObj, defaultToZero, path]
    )

    const handleToggleShowNA = useMutateStateWithSync(
      () => ({
        path,
        value: R.assoc('showNA', !showNA)(chartObj),
      }),
      [chartObj, path, showNA]
    )

    const [statFilters, groupingFilters] = useMemo(
      () =>
        R.partition(
          R.propSatisfies(R.either(R.isNil, R.equals('stat')), 'format')
        )(chartObj?.filters ?? []),
      [chartObj?.filters]
    )
    const numActiveStatFilters = useMemo(
      () => getNumActiveFilters(statFilters),
      [statFilters]
    )
    const numGroupingFilters = useMemo(
      () =>
        R.pipe(
          R.filter(R.propEq('exc', 'option')),
          R.chain(R.pipe(R.prop('value'), R.length)),
          R.sum
        )(groupingFilters),
      [groupingFilters]
    )

    const handleOpenChartTools = useCallback(
      () => onOpenChartTools(index),
      [onOpenChartTools, index]
    )
    const handleOpenColorChange = useCallback(
      () => onOpenColorChange(index),
      [onOpenColorChange, index]
    )
    const handleOpenFilter = useCallback(
      () => onOpenFilter(index),
      [onOpenFilter, index]
    )
    const handleRemoveCurrentChart = useCallback(
      () => onRemoveChart(index),
      [onRemoveChart, index]
    )

    return (
      <Paper
        sx={[
          styles.paper,
          isMaximized && { p: 0 },
          editLayoutMode && !isMaximized && { p: 1.5 },
          (chartToolsOpen || filterOpen || colorChangeOpen) && {
            outline: 'none',
            borderColor: '#9ecaed',
            boxShadow: '0 0 10px #9ecaed',
            border: '3px solid #dadada',
          },
        ]}
        elevation={editLayoutMode && !isMaximized ? 24 : 5}
      >
        {!lockedLayout && !chartObj?.lockedLayout && (
          <ChartMenu
            {...{
              isMaximized,
              chartHoverOrder,
              vizType,
              chartType,
              defaultToZero,
              showNA,
              hasControls,
              controlsModified,
            }}
            controlsVisible={showControls}
            onToggleControls={() =>
              setControls(({ open, saved }) => ({
                open: !open,
                saved: isMaximized ? !open : saved,
                isMaximized,
              }))
            }
            numFilters={numActiveStatFilters + numGroupingFilters}
            onOpenFilter={handleOpenFilter}
            onOpenColorChange={handleOpenColorChange}
            onOpenChartTools={handleOpenChartTools}
            onRemoveChart={handleRemoveCurrentChart}
            onToggleMaximize={handleToggleMaximize}
            onToggleDefaultToZero={handleDefaultToZero}
            onToggleShowNA={handleToggleShowNA}
            onChartHover={handleChartHover}
          />
        )}
        {vizType === 'groupedOutput' ? (
          chartObj?.stats && (
            <Suspense fallback={<CircularProgress sx={styles.loader} />}>
              <DashboardChart
                {...{ chartObj, path, showControls, controlValues }}
                onControlValueChange={handleControlValueChange}
              />
            </Suspense>
          )
        ) : vizType === 'map' && mapExists ? (
          <Map mapId={chartObj?.mapId} />
        ) : vizType === 'globalOutput' ? (
          <DashboardGlobalOutput
            {...{ chartObj, path, showControls, controlValues }}
            onControlValueChange={handleControlValueChange}
          />
        ) : null}
      </Paper>
    )
  }
)
DashboardItem.displayName = 'DashboardItem'

DashboardItem.propTypes = {
  index: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  chartToolsOpen: PropTypes.bool,
  colorChangeOpen: PropTypes.bool,
  filterOpen: PropTypes.bool,
  onOpenChartTools: PropTypes.func,
  onOpenColorChange: PropTypes.func,
  onOpenFilter: PropTypes.func,
  onRemoveChart: PropTypes.func,
}

const Dashboard = ({ setIsChartModalOpen }) => {
  const [cursor, setCursor] = useState()
  // Bumped on every drag/resize move so grid items repaint at the pointer
  // position. `react-grid-layout` v2 draws the in-flight pixel position from a
  // ref and its memoized `GridItem` only re-renders when its props change, so
  // without this the item would only update when a grid cell boundary is crossed.
  const [interactionTick, setInteractionTick] = useState(0)
  const handleInteractionMove = useCallback(
    () => setInteractionTick((tick) => tick + 1),
    []
  )

  const pageLayout = useSelector(selectPageLayout)
  const charts = useSelector(selectCharts)
  const lockedLayout = useSelector(selectDashboardLockedLayout)
  const editLayoutMode = useSelector(selectEditLayoutMode)
  const currentPage = useSelector(selectCurrentPage)
  const leftBar = useSelector(selectLeftAppBarDisplay)
  const rightBar = useSelector(selectRightAppBarDisplay)
  const isMobile = useMediaQuery('(max-width: 768px)')

  useEffect(() => {
    setCursor(editLayoutMode ? 'grab' : 'auto')
  }, [editLayoutMode])

  const lineLength = pageLayout.length === 9 ? 3 : 2
  const gridColumns = isMobile ? 1 : lineLength

  const maximizedChart = useMemo(
    () =>
      R.pipe(
        R.toPairs,
        R.find(R.pathOr(false, [1, 'maximized'])),
        R.propOr(null, 0)
      )(charts),
    [charts]
  )

  const handleAddChart = useMutateStateWithSync(() => {
    const name = getFreeName('chart', R.keys(charts))
    const index = R.findIndex(R.isNil)(pageLayout)

    return {
      path: ['pages', 'data', currentPage],
      value: R.pipe(
        R.assocPath(['charts', name], CHART_DEFAULTS),
        R.assocPath(['pageLayout', index], name)
      )({
        charts,
        pageLayout,
        lockedLayout,
      }),
    }
  }, [charts, currentPage, lockedLayout, pageLayout])

  const handleRemoveChart = useMutateStateWithSync(
    (index) => {
      const nameIndex = R.findIndex(R.equals(index))(pageLayout)
      const findIndices = (idx) => {
        const lineLength = pageLayout.length === 9 ? 3 : 2
        const list = [idx]
        if (pageLayout[idx + 1] === 'left') list.push(findIndices(idx + 1))
        if (pageLayout[idx + lineLength] === 'up')
          list.push(findIndices(idx + lineLength))
        return R.flatten(list)
      }
      return {
        path: ['pages', 'data', currentPage],
        value: {
          charts: R.assoc(index, null)(charts),
          pageLayout: R.reduce(
            (acc, value) => R.update(value, null, acc),
            pageLayout,
            findIndices(nameIndex)
          ),
          lockedLayout,
        },
      }
    },
    [charts, currentPage, lockedLayout, pageLayout]
  )

  const handleUpdateLayout = useMutateStateWithSync(
    (layout) => ({
      path: ['pages', 'data', currentPage, 'pageLayout'],
      value: layout,
    }),
    [currentPage]
  )

  const translateLayoutToGrid = useCallback(
    (layout) => {
      const grid = []
      for (let i = 0; i < layout.length; i++) {
        if (layout[i] === 'left' || layout[i] === 'up') {
          continue
        } else {
          const x = i % lineLength
          const y = Math.floor(i / lineLength)
          grid.push({
            i: layout[i] ?? 'null',
            x,
            y,
            w: 1,
            h: 1,
          })
          let j = 1
          while (layout[i + j] === 'left') {
            grid[grid.length - 1].w += 1
            j += 1
          }
          j = 1
          while (layout[i + j * lineLength] === 'up') {
            grid[grid.length - 1].h += 1
            j += 1
          }
        }
      }
      return grid
    },
    [lineLength]
  )

  const handleResizeStop = useCallback(
    (grid) => {
      const newLayout = R.repeat(null, lineLength * lineLength)
      for (let i = 0; i < grid.length; i++) {
        const { x, y, w, h } = grid[i]
        // Skip null items
        if (R.includes(null, grid[i].i)) continue
        for (let j = 0; j < w; j++) {
          for (let k = 0; k < h; k++) {
            // set the top left cell to the name of the chart
            if (j === 0 && k === 0) newLayout[x + y * lineLength] = grid[i].i
            // set the rest of the top row to 'left'
            else if (k === 0) newLayout[x + j + y * lineLength] = 'left'
            // set the rest of the cells contained to 'up'
            else newLayout[x + j + (y + k) * lineLength] = 'up'
          }
        }
      }
      handleUpdateLayout(newLayout)
    },
    [handleUpdateLayout, lineLength]
  )

  const handleDragStop = useCallback(
    (layout, oldPos, newPos, placeholder, event, element) => {
      setCursor('grab')
      if (
        (oldPos.x === newPos.x && oldPos.y === newPos.y) ||
        element.firstChild == null // Prevent ghost-dragging of an empty grid item
      )
        return
      const oldPosIndex = oldPos.x + oldPos.y * lineLength
      const newPosIndex = newPos.x + newPos.y * lineLength

      const oldItem = translateLayoutToGrid(pageLayout)[newPosIndex]
      // check if either of the items being resized are > 1x1
      const needsResize =
        R.isNil(oldItem) ||
        newPos.h !== oldItem.h ||
        newPos.w !== oldItem.w ||
        pageLayout[newPosIndex] === 'left' ||
        pageLayout[newPosIndex] === 'up'

      const newLayout = R.pipe(
        R.swap(oldPosIndex, newPosIndex),
        needsResize
          ? R.map((item) => {
              if (item === 'left' || item === 'up') return null
              return item
            })
          : R.identity
      )(pageLayout)
      handleUpdateLayout(newLayout)
    },
    [handleUpdateLayout, lineLength, pageLayout, translateLayoutToGrid]
  )

  const findResizeHandles = useCallback(
    (chartObj, gridItem, index, gridLayout) => {
      if (
        chartObj == null ||
        gridItem == null ||
        index == null ||
        gridLayout == null ||
        !editLayoutMode
      )
        return []
      if (chartObj.maximized) return []
      const { x, y, w, h } = gridItem
      const pageIndex = x + y * lineLength
      const resizeHandles = []
      // can always shrink from a side if larger than 1x1
      if (w >= 2 || h >= 2) {
        if (h >= 2 && y === 0) resizeHandles.push('n')
        else if (h >= 2 && y === 1) resizeHandles.push('s')

        if (w >= 2 && x === 0) resizeHandles.push('w')
        else if (w >= 2 && x === 1) resizeHandles.push('e')
      }
      // for simple 2x2 grid, can only grow if there is a null space - can never be 2x2
      if (lineLength === 2) {
        if (resizeHandles.length > 0) return resizeHandles
        // find empty blocks by checking if they are defined in pageLayout
        const blanks = R.pipe(
          R.filter((item) => item.i === 'null'),
          R.values
        )(gridLayout)
        if (R.any((item) => y === item.y && item.x === 1, blanks))
          resizeHandles.push('e')
        if (R.any((item) => x === item.x && item.y === 1, blanks))
          resizeHandles.push('s')
        if (R.any((item) => y === item.y && item.x === 0, blanks))
          resizeHandles.push('w')
        if (R.any((item) => x === item.x && item.y === 0, blanks))
          resizeHandles.push('n')
        return resizeHandles
      }
      // can only grow if there is a null space
      let growW, growE, growN, growS
      growW = growE = growN = growS = true
      // check over entire height
      for (let i = 0; i < h; i++) {
        if (
          x === 0 ||
          x + w >= lineLength ||
          pageLayout[pageIndex + w + i * lineLength] !== null
        ) {
          growE = false
        }
        if (
          x === lineLength - 1 ||
          x - 1 < 0 ||
          pageLayout[pageIndex - 1 + i * lineLength] !== null
        ) {
          growW = false
        }
      }
      // check over entire width
      for (let i = 0; i < w; i++) {
        if (
          y === 0 ||
          y + h >= lineLength ||
          pageLayout[pageIndex + i + h * lineLength] !== null
        ) {
          growS = false
        }
        if (
          y === lineLength - 1 ||
          y - 1 < 0 ||
          pageLayout[pageIndex + i - lineLength] !== null
        ) {
          growN = false
        }
      }
      if (growW) resizeHandles.push('w')
      if (growE) resizeHandles.push('e')
      if (growN) resizeHandles.push('n')
      if (growS) resizeHandles.push('s')
      return resizeHandles
    },
    [editLayoutMode, lineLength, pageLayout]
  )

  const hasGroupedOutputChart = useMemo(
    () =>
      R.pipe(
        R.values,
        R.any(
          R.either(R.propOr('groupedOutput', 'type'), R.equals('groupedOutput'))
        )
      )(charts),
    [charts]
  )

  const {
    openIndex: colorChangeIndex,
    handleOpenModal: handleOpenColorChange,
    handleCloseModal: handleCloseColorChange,
  } = useIndexedModal()
  const {
    openIndex: filterIndex,
    handleOpenModal: handleOpenFilter,
    handleCloseModal: handleCloseFilter,
  } = useIndexedModal()
  const {
    openIndex: chartToolsIndex,
    handleOpenModal: handleOpenChartTools,
    handleCloseModal: handleCloseChartTools,
  } = useIndexedModal()

  const isChartModalOpen = 
    colorChangeIndex !== null ||
    filterIndex !== null ||
    chartToolsIndex !== null

  useEffect(() => {
    setIsChartModalOpen(isChartModalOpen)
  }, [isChartModalOpen, setIsChartModalOpen])

  const gridLayout = useMemo(() => {
    const layout = translateLayoutToGrid(pageLayout)
    if (!isMobile) return layout

    return layout
      .filter((gridItem) => gridItem.i !== 'null')
      .map((gridItem, index) => ({
        ...gridItem,
        x: 0,
        y: index,
        w: 1,
        h: 1,
      }))
  }, [isMobile, pageLayout, translateLayoutToGrid])

  // Per-item grid props (position, static, drag/resize flags) are passed through
  // the `layout` prop rather than `data-grid`: `react-grid-layout/legacy` ignores
  // `data-grid` once a `layout` prop is given. Each `i` must equal the child key.
  const renderedItems = gridLayout
    .filter(
      (gridItem) => R.isNil(maximizedChart) || gridItem.i === maximizedChart
    )
    .map((gridItem) => {
      const index = gridItem.i
      const chartObj = charts[index]
      const key =
        index !== 'null' ? `${index}` : `${gridItem.x}x${gridItem.y}null`
      const itemGrid = R.isNil(maximizedChart)
        ? gridItem
        : {
            x: 0,
            y: 0,
            w: gridColumns,
            h: lineLength,
            static: true,
          }
      return {
        index,
        chartObj,
        key,
        layoutItem: {
          ...itemGrid,
          i: key,
          isDraggable: chartObj != null && editLayoutMode && !isMobile,
          isResizable: chartObj != null && editLayoutMode && !isMobile,
          resizeHandles: isMobile
            ? []
            : findResizeHandles(chartObj, gridItem, index, gridLayout),
        },
      }
    })

  return (
    <>
      {/* Shared Modals */}
      {!lockedLayout && (
        <>
          <ChartToolsModal
            index={chartToolsIndex}
            label="Chart Tools"
            onClose={handleCloseChartTools}
          />
          {hasGroupedOutputChart && (
            <ColorChangeModal
              index={colorChangeIndex}
              label="Color Change"
              onClose={handleCloseColorChange}
            />
          )}
          <FilterModal
            index={filterIndex}
            label="Chart Data Filter"
            onClose={handleCloseFilter}
          />
        </>
      )}

      <Container
        maxWidth={false}
        sx={[
          styles.root,
          R.isNotNil(maximizedChart) && { p: 0 },
          { p: 0 },
          !isMobile && leftBar && rightBar
            ? { width: `calc(100vw - ${2 * APP_BAR_WIDTH + 2}px)` }
            : !isMobile && (leftBar || rightBar)
              ? { width: `calc(100vw - ${APP_BAR_WIDTH + 1}px)` }
              : { width: '100%' },
        ]}
        disableGutters
      >
        <div
          style={{
            flex: '1 1 auto',
            overflowX: 'hidden',
            overflowY: isMobile ? 'auto' : 'hidden',
            width: '100%',
            height: '100%',
          }}
        >
          <AutoSizer
            style={{ width: '100%', height: '100%' }}
            renderProp={({ height, width }) =>
              Boolean(height && width && R.isNotEmpty(pageLayout)) && (
                <ReactGridLayout
                  className="layout"
                  {...{ width }}
                  margin={R.isNil(maximizedChart) ? [8, 8] : [0, 0]}
                  cols={gridColumns}
                  maxRows={
                    isMobile
                      ? Math.max(gridLayout.length, lineLength)
                      : lineLength
                  }
                  layout={R.pluck('layoutItem', renderedItems)}
                  rowHeight={
                    (height -
                      (R.isNil(maximizedChart) ? 8 * (lineLength + 1) : 0)) /
                    lineLength
                  }
                  allowOverlap
                  draggableCancel=".MuiSelect-select, .MuiButtonBase-root, div:has(> div.mapboxgl-map)"
                  onDragStart={() => {
                    setCursor('grabbing')
                  }}
                  onDragStop={handleDragStop}
                  onDrag={handleInteractionMove}
                  onResize={handleInteractionMove}
                  onResizeStop={handleResizeStop}
                >
                  {renderedItems.map(({ index, chartObj, key, layoutItem }) => {
                    const borderRadius = getCardRadius({
                      editLayoutMode,
                      isMaximized: R.propOr(false, 'maximized')(chartObj),
                      isHighlighted: [
                        chartToolsIndex,
                        filterIndex,
                        colorChangeIndex,
                      ].includes(index),
                    })
                    return (
                      <Box
                        key={key}
                        // The grid's own `layout` prop is the source of truth; this
                        // prop only gives the element a new identity whenever the
                        // layout item changes. `GridItem` is `React.memo`'d and its
                        // comparator ignores `resizeHandles`/`layout`, so a stable
                        // (React Compiler-cached) child would skip those updates.
                        data-grid={layoutItem}
                        data-interaction-tick={interactionTick}
                        sx={{
                          display: 'flex',
                          cursor: `${cursor} !important`,
                          minHeight: 0,
                          minWidth: 0,
                          overflow: 'hidden',
                          borderRadius,
                        }}
                      >
                        {chartObj != null && (
                          <DashboardItem
                            {...{ index }}
                            filterOpen={filterIndex === index}
                            colorChangeOpen={colorChangeIndex === index}
                            chartToolsOpen={chartToolsIndex === index}
                            onOpenChartTools={handleOpenChartTools}
                            onOpenColorChange={handleOpenColorChange}
                            onOpenFilter={handleOpenFilter}
                            onRemoveChart={handleRemoveChart}
                          />
                        )}
                      </Box>
                    )
                  })}
                </ReactGridLayout>
              )
            }
          />
        </div>
        {!lockedLayout &&
          R.isNil(maximizedChart) &&
          R.count(R.isNotNil)(pageLayout) < lineLength * lineLength && (
            <Fab
              color="primary"
              variant="extended"
              sx={styles.addChart}
              onClick={handleAddChart}
            >
              <MdAdd size={24} style={{ marginRight: '4px' }} />
              Add Chart
            </Fab>
          )}
      </Container>
    </>
  )
}

export default Dashboard
