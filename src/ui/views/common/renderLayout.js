import { Box } from '@mui/material'
import * as R from 'ramda'

import Prop from './renderProp'

import { layoutType } from '../../../utils/enums'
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

const renderItem = ({ layout: layoutItem, items, unusedItems, ...other }) => {
  const {
    itemId,
    column,
    row,
    width,
    height,
    propStyle,
    containerStyle,
    style,
  } = layoutItem
  if (R.isNil(itemId)) throw Error("Missing 'itemId' property in layout item")

  const item = items[itemId]
  const layoutWidth = containerStyle?.width ?? width
  const layoutHeight = containerStyle?.height ?? height
  const prop = R.mergeLeft({
    id: itemId,
    key: layoutItem.id,
    layoutStyle: {
      gridColumnStart: column,
      gridRowStart: row,
      ...(layoutWidth != null && { width: layoutWidth }),
      ...(layoutHeight != null && { height: layoutHeight }),
    },
    // NOTE: `propStyle` will be renamed to `style` in v4.0.0
    propStyle: propStyle ?? item.propStyle,
    // NOTE: `style` is deprecated and will be
    // removed in v4.0.0 in favor of `containerStyle`
    containerStyle: containerStyle ?? style ?? item.containerStyle,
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
    column,
    row,
    data,
    maxWidthBy = 'grid',
    maxHeightBy = 'row',
    style,
  } = layout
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
  const numItems = R.isNil(data) ? numFillers : R.length(R.values(data))

  const getMaxDimension = (prop) =>
    R.pipe(
      R.values,
      R.pluck(prop),
      R.reject(R.isNil),
      R.ifElse(
        R.isEmpty,
        R.always(0), // Flag for when no `column`/`row` spec was found in the layout
        R.reduce(R.max, 1) // Obtains the max `column`/`row` value in the layout
      )
    )(data)

  const [numRowsOptimal, numColumnsOptimal] = getOptimalGridSize(
    numRows,
    numColumns,
    numItems,
    getMaxDimension('row'),
    getMaxDimension('column')
  )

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
          gridColumnStart: column,
          gridRowStart: row,
          gridAutoFlow,
          gap: 1.5,
          height,
          width,
          ...style,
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
