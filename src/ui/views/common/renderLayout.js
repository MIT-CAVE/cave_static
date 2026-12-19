import { Box } from '@mui/material'
import * as R from 'ramda'

import Prop, { getContainerFn } from './renderProp'

import { layoutType, propContainer } from '../../../utils/enums'
import {
  getGridPlacement,
  getTrackExtent,
  omitGridPlacement,
  warnIfPlacementIgnored,
  warnIfPlacementOverflows,
} from '../../../utils/gridPlacement'
import { resolveRichText } from '../../../utils/richText'

import {
  getAllValuesForKey,
  getOptimalGridSize,
  sortedListById,
} from '../../../utils'

const renderPropItem = ({
  layoutItem,
  prop,
  richText,
  getCurrentVal,
  onChangeProp,
}) => {
  const { container, elevation, marquee } = layoutItem
  const currentValue = getCurrentVal ? getCurrentVal(prop.id) : prop.value
  const currentProp = {
    ...prop,
    value: currentValue,
    // `richText` cascades: prop > layout item > ancestor grids > caller
    richText: resolveRichText(prop.richText, layoutItem.richText, richText),
    ...(container ? { container, elevation, marquee } : {}),
  }
  return (
    <Prop
      key={prop.key}
      prop={currentProp}
      currentVal={currentValue}
      onChange={onChangeProp(currentProp, currentProp.id)}
    />
  )
}

const placementKeys = ['column', 'row', 'columnSpan', 'rowSpan']

// Resolves where a layout item sits in its grid. The grid child is the
// container, or the prop itself when it has none.
const getItemPlacement = (layoutItem, item = {}) => {
  // NOTE: `style` is deprecated and will be
  // removed in v4.0.0 in favor of `containerStyle`
  const itemContainerStyle = layoutItem.containerStyle ?? layoutItem.style
  const hasContainer =
    getContainerFn(
      layoutItem.container ? { ...item, container: layoutItem.container } : item
    ) !== propContainer.NONE
  const placement = getGridPlacement({
    ...R.pick(placementKeys, layoutItem),
    ...(hasContainer
      ? { style: itemContainerStyle, propLevelStyle: item.containerStyle }
      : { style: layoutItem.propStyle, propLevelStyle: item.propStyle }),
  })
  return { hasContainer, itemContainerStyle, placement }
}

const getLayoutPlacement = (layout, items) =>
  layout?.type === layoutType.ITEM
    ? getItemPlacement(layout, items?.[layout.itemId]).placement
    : layout?.type === layoutType.GRID
      ? getGridPlacement(R.pick([...placementKeys, 'style'], layout))
      : {}

const renderItem = ({ layout: layoutItem, items, unusedItems, ...other }) => {
  const { itemId, width, height, propStyle, containerStyle } = layoutItem
  if (R.isNil(itemId)) throw Error("Missing 'itemId' property in layout item")

  const item = items[itemId]
  const layoutWidth = containerStyle?.width ?? width
  const layoutHeight = containerStyle?.height ?? height
  const { hasContainer, itemContainerStyle, placement } = getItemPlacement(
    layoutItem,
    item
  )
  warnIfPlacementIgnored(layoutItem.id ?? itemId, {
    ...R.pick(['columnSpan', 'rowSpan'], layoutItem),
    ...(hasContainer
      ? {
          style: itemContainerStyle,
          propLevelStyle: item.containerStyle,
          // Only the `propStyle` in use: the layout item's replaces the prop's
          inertStyles:
            propStyle != null
              ? { '`propStyle`': propStyle }
              : { [`the \`propStyle\` of "${itemId}"`]: item.propStyle },
        }
      : { style: propStyle, propLevelStyle: item.propStyle }),
  })
  // The placement is resolved once and removed from the grid child's styles,
  // so that their declaration order cannot override it
  const omitPlacement = (isGridChild) =>
    isGridChild ? omitGridPlacement : R.identity
  const prop = R.mergeLeft({
    id: itemId,
    key: layoutItem.id,
    layoutStyle: {
      ...placement,
      ...(layoutWidth != null && { width: layoutWidth }),
      ...(layoutHeight != null && { height: layoutHeight }),
    },
    // NOTE: `propStyle` will be renamed to `style` in v4.0.0
    propStyle: omitPlacement(!hasContainer)(propStyle ?? item.propStyle),
    containerStyle: omitPlacement(hasContainer)(
      itemContainerStyle ?? item.containerStyle
    ),
  })(item)
  return {
    unusedItems,
    component: renderPropItem({ layoutItem, prop, ...other }),
  }
}

// Children render in the order of `data`, and the props left out of the layout are
// passed from one child to the next, so that each grid without `data` takes
// the ones that the previous grids did not
const getLayoutItems = ({ data, fillerItems, unusedItems, ...other }) =>
  R.pipe(
    sortedListById,
    R.concat(fillerItems),
    R.mapAccum((remainingItems, layout) => {
      const { unusedItems: nextItems, component } = renderLayout({
        layout,
        unusedItems: remainingItems,
        ...other,
      })
      return [nextItems, component]
    }, unusedItems),
    R.last
  )(data)

const renderGrid = ({ layout, unusedItems, richText, ...other }) => {
  const {
    numColumns = 'auto',
    numRows = 'auto',
    width = 'auto',
    height = 'auto',
    data,
    maxWidthBy = 'grid',
    maxHeightBy = 'row',
    style,
  } = layout
  warnIfPlacementIgnored(layout.id, {
    ...R.pick(['columnSpan', 'rowSpan'], layout),
    style,
  })
  const maxColWidth = R.cond([
    [R.equals('column'), R.always('auto')],
    [R.equals('grid'), R.always('1fr')],
    [
      R.T,
      () => {
        throw Error(`Unknown value "${maxWidthBy}" for \`maxWidthBy\`.`)
      },
    ],
  ])(maxWidthBy)

  const maxRowHeight = R.cond([
    [R.equals('row'), R.always('auto')],
    [R.equals('grid'), R.always('1fr')],
    [
      R.T,
      () => {
        throw Error(`Unknown value "${maxHeightBy}" for \`maxHeightBy\`.`)
      },
    ],
  ])(maxHeightBy)

  // A grid without `data` shows the props left out of the layout. With a fixed
  // size, it takes one per cell and leaves the rest to the next grid without
  // `data`. Props that no such grid has room for are not shown.
  const isFixedSize = numRows !== 'auto' && numColumns !== 'auto'
  const numFillers = R.isNil(data)
    ? isFixedSize
      ? R.min(numRows * numColumns, unusedItems.length)
      : unusedItems.length
    : 0

  // The tracks each child occupies, from its resolved placement (keys and
  // escape hatches alike). Filler items take a single cell each.
  const extents = R.pipe(
    R.defaultTo({}),
    R.values,
    R.map((child) => {
      const placement = getLayoutPlacement(child, other.items)
      return {
        column: getTrackExtent(placement, 'column'),
        row: getTrackExtent(placement, 'row'),
      }
    })
  )(data)
  // The last track fixed by any child, or `0` when no child fixes one
  const getMaxDimension = (axis) =>
    extents.reduce((max, extent) => Math.max(max, extent[axis].last), 0)
  // The most tracks an auto-placed child spans
  const getMinDimension = (axis) =>
    extents.reduce((min, extent) => Math.max(min, extent[axis].size), 1)
  const numCells = R.isNil(data)
    ? numFillers
    : extents.reduce(
        (sum, extent) => sum + extent.column.size * extent.row.size,
        0
      )

  const [numRowsSized, numColumnsSized] = getOptimalGridSize(
    numRows,
    numColumns,
    numCells,
    getMaxDimension('row'),
    getMaxDimension('column')
  )
  // Make room for auto-placed spans along `auto` dimensions
  const numRowsOptimal =
    numRows === 'auto'
      ? Math.max(numRowsSized, getMinDimension('row'))
      : numRowsSized
  const numColumnsOptimal =
    numColumns === 'auto'
      ? Math.max(numColumnsSized, getMinDimension('column'))
      : numColumnsSized

  warnIfPlacementOverflows(layout.id, {
    tracks: { column: numColumnsOptimal, row: numRowsOptimal },
    extents,
  })

  const fillerItems = R.pipe(
    R.take(numFillers),
    R.map(R.pipe(R.objOf('itemId'), R.assoc('type', 'item'))),
    R.indexBy(R.prop('itemId')),
    sortedListById
  )(unusedItems)
  unusedItems = R.drop(numFillers)(unusedItems)

  // Set dense auto-placement by column or row
  const gridAutoFlow = `${numColumns === 'auto' ? 'column' : 'row'} dense`
  return {
    unusedItems,
    component: (
      <Box
        key={layout.id}
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${numColumnsOptimal},minmax(max-content,${maxColWidth}))`,
          gridTemplateRows: `repeat(${numRowsOptimal},minmax(min-content,${maxRowHeight}))`,
          '@media (max-width: 768px)': {
            gridTemplateColumns: `repeat(${numColumnsOptimal},minmax(0, 1fr))`,
          },
          gridAutoFlow,
          gap: 1.5,
          height,
          width,
          minWidth: 0,
          ...omitGridPlacement(style),
          ...getLayoutPlacement(layout),
        }}
      >
        {getLayoutItems({
          data,
          fillerItems,
          unusedItems,
          richText: resolveRichText(layout.richText, richText),
          ...other,
        })}
      </Box>
    ),
  }
}

const renderUndefLayout = () => null

const getLayoutRenderFn = (layout = {}) => {
  const type = R.prop('type')(layout)
  return R.cond([
    [R.equals(layoutType.GRID), R.always(renderGrid)],
    [R.equals(layoutType.ITEM), R.always(renderItem)],
    [R.pipe(R.isNil, R.and(R.isEmpty(layout))), R.always(renderUndefLayout)],
    // Will break for non-empty layouts missing their types
    [
      R.T,
      () => {
        throw Error(`Invalid layout type '${type}'`)
      },
    ],
  ])(type)
}

const renderLayout = ({ layout, ...other }) => {
  const layoutRenderFn = getLayoutRenderFn(layout)
  return layoutRenderFn({ layout, ...other })
}

export const renderPropsLayout = ({
  layout = {
    type: layoutType.GRID,
    numColumns: 'auto',
    numRows: 'auto',
  },
  items,
  ...other
}) => {
  const usedItemsInLayout = getAllValuesForKey('itemId', layout)
  const { component } = renderLayout({
    layout,
    items,
    unusedItems: R.pipe(
      R.omit(usedItemsInLayout),
      R.filter(R.propOr(true, 'display')),
      sortedListById,
      R.pluck('id')
    )(items),
    ...other,
  })
  return component
}
