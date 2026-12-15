import { Box } from '@mui/material'
import * as R from 'ramda'

import Prop, { getContainerFn } from './renderProp'

import { layoutType, propContainer } from '../../../utils/enums'
import {
  getGridPlacement,
  omitGridPlacement,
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

const renderItem = ({ layout: layoutItem, items, unusedItems, ...other }) => {
  const {
    itemId,
    column,
    row,
    columnSpan,
    rowSpan,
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
  // NOTE: `style` is deprecated and will be
  // removed in v4.0.0 in favor of `containerStyle`
  const itemContainerStyle = containerStyle ?? style
  // The grid child is the container, or the prop itself when it has none
  const hasContainer =
    getContainerFn(
      layoutItem.container ? { ...item, container: layoutItem.container } : item
    ) !== propContainer.NONE
  const placement = hasContainer
    ? { style: itemContainerStyle, propLevelStyle: item.containerStyle }
    : { style: propStyle, propLevelStyle: item.propStyle }
  // The placement is resolved once and removed from the grid child's styles,
  // so that their declaration order cannot override it
  const omitPlacement = (isGridChild) =>
    isGridChild ? omitGridPlacement : R.identity
  const prop = R.mergeLeft({
    id: itemId,
    key: layoutItem.id,
    layoutStyle: {
      ...getGridPlacement({ column, row, columnSpan, rowSpan, ...placement }),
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

const getLayoutItems = ({ data, fillerItems, ...other }) =>
  R.pipe(
    sortedListById,
    R.concat(fillerItems),
    R.map((layout) => {
      const { component } = renderLayout({ layout, ...other })
      return component
    })
  )(data)

const renderGrid = ({ layout, unusedItems, richText, ...other }) => {
  const {
    numColumns = 'auto',
    numRows = 'auto',
    width = 'auto',
    height = 'auto',
    column,
    row,
    columnSpan,
    rowSpan,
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

  const numItems = R.pipe(R.defaultTo(unusedItems), R.values, R.length)(data)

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

  const numFillers = R.isNil(data)
    ? R.min(numColumnsOptimal * numRowsOptimal, numItems)
    : 0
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
          gridAutoFlow,
          gap: 1.5,
          height,
          width,
          ...omitGridPlacement(style),
          ...getGridPlacement({ column, row, columnSpan, rowSpan, style }),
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
