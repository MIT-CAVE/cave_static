import { colord } from 'colord'
import * as R from 'ramda'
import React from 'react'
import { GenIcon } from 'react-icons'
import { BiError, BiInfoCircle, BiCheckCircle } from 'react-icons/bi'

import { colorGen } from './ColorGen'
import {
  DEFAULT_ICON_URL,
  DEFAULT_VIEWPORT,
  ICON_RESOLUTION,
  MAX_MEMOIZED_CHARTS,
  MAX_ZOOM,
  MIN_ZOOM,
} from './constants'
import { propId, scaleId, unitPlacements } from './enums'
import NumberFormat from './NumberFormat'
import { quantileSorted } from './quantile'
import { getScaledValue, getScaleFunction } from './scales'
import { renderIconTreeToSvg } from './svgBuilder'

export { default as NumberFormat } from './NumberFormat'
export { getScaledValue, getScaleFunction }
export { renderIconTreeToSvg, getSvgMarkup } from './svgBuilder'

// Remembers a boolean UI flag in this browser. Storage can be unavailable
// (private windows, blocked site data), so failures fall back silently.
export const readStoredFlag = (key) => {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
export const writeStoredFlag = (key, value) => {
  try {
    localStorage.setItem(key, value ? '1' : '0')
  } catch {
    // Storage unavailable: the flag simply isn't remembered.
  }
}

// True when a click landed inside `element`. Checks the composed path too,
// because a click can re-render the clicked node out of the DOM before
// listeners run, which makes `contains(event.target)` misreport it.
export const isEventInside = (event, element) => {
  if (!element) return false
  const path = event.composedPath?.() ?? []
  return path.includes(element) || element.contains(event.target)
}

const COORDINATE_NUMBER_FORMAT_DEFAULTS = {
  precision: 6,
  trailingZeros: true,
  // Only meaningful once `unit` is set (no coordinate-specific default for
  // `unit` itself, to avoid rendering a `°` no prop previously requested).
  // The generic `NumberFormat` default is `afterWithSpace`, but degree
  // symbols are conventionally typeset directly against the number.
  unitPlacement: unitPlacements.AFTER,
}
// `coordinate` props don't inherit the app's global `settings.defaults` number
// format (tuned for arbitrary business numbers, not degrees) - this merges
// prop-level overrides directly onto coordinate-specific defaults instead.
export const getCoordinateNumberFormat = (prop) =>
  R.mergeRight(
    COORDINATE_NUMBER_FORMAT_DEFAULTS,
    R.pick(['precision', 'trailingZeros', 'unit', 'unitPlacement'], prop)
  )

// Mirrors the defensive min/max/zoom clamp already used for the main
// dashboard map (`src/data/local/mapSlice.js`): `maxZoom` can't go below the
// resolved `minZoom`, and `defaultZoom` is kept within the resolved bounds,
// even though `cave_utils` validates each field independently. `maxBounds` is
// passed through as-is, and stays `undefined` (no pan restriction) when unset.
export const getCoordinateMapOptions = (prop) => {
  const minZoom = Math.min(
    Math.max(prop.minZoom ?? MIN_ZOOM, MIN_ZOOM),
    MAX_ZOOM
  )
  const maxZoom = Math.min(
    Math.max(prop.maxZoom ?? MAX_ZOOM, minZoom),
    MAX_ZOOM
  )
  const defaultZoom = Math.min(
    Math.max(prop.defaultZoom ?? DEFAULT_VIEWPORT.zoom, minZoom),
    maxZoom
  )
  const { maxBounds } = prop
  return { minZoom, maxZoom, defaultZoom, maxBounds }
}

// While dragging a point on a popup map (`latLngPath`/`latLngMap`), the map
// auto-pans once the point nears the container's edge, so the destination
// doesn't need to already be in view. This is entirely our own logic -
// Mapbox has no built-in auto-pan-while-dragging behavior - so the speed
// curve is ours to tune. It scales with how deep into the edge zone the
// point is, continuing to ramp up (up to `EDGE_PAN_MAX_FACTOR`x) even past
// the container's edge, since a drag (or a finger, on touch) is frequently
// held or moving beyond it.
export const EDGE_PAN_THRESHOLD_PX = 40
export const EDGE_PAN_MAX_SPEED_PX = 12
export const EDGE_PAN_MAX_FACTOR = 3

export const computeEdgePan = (pixel, width, height) => {
  const edgeFactor = (distance) =>
    Math.max(
      0,
      Math.min(
        EDGE_PAN_MAX_FACTOR,
        (EDGE_PAN_THRESHOLD_PX - distance) / EDGE_PAN_THRESHOLD_PX
      )
    )
  let panX = 0
  let panY = 0
  if (pixel.x < EDGE_PAN_THRESHOLD_PX) {
    panX = -EDGE_PAN_MAX_SPEED_PX * edgeFactor(pixel.x)
  } else if (pixel.x > width - EDGE_PAN_THRESHOLD_PX) {
    panX = EDGE_PAN_MAX_SPEED_PX * edgeFactor(width - pixel.x)
  }
  if (pixel.y < EDGE_PAN_THRESHOLD_PX) {
    panY = -EDGE_PAN_MAX_SPEED_PX * edgeFactor(pixel.y)
  } else if (pixel.y > height - EDGE_PAN_THRESHOLD_PX) {
    panY = EDGE_PAN_MAX_SPEED_PX * edgeFactor(height - pixel.y)
  }
  return [panX, panY]
}

const getQuantiles = R.curry((n, values) => {
  const percentiles = R.times((i) => i / (n - 1), n)
  return R.map((pct) => quantileSorted(values, pct))(percentiles)
})

// Given a list of chart children find all subgroup labels in given order
// Note: If all labels aren't present in at least one parent order is estimated
export const findSubgroupLabels = (yValues) => {
  if (!Array.isArray(yValues) || yValues.length === 0) return []
  const labels = []
  const seen = new Set()
  for (let i = 0; i < yValues.length; i++) {
    const group = yValues[i]
    if (Array.isArray(group)) {
      for (let j = 0; j < group.length; j++) {
        const item = group[j]
        if (item && item.name != null && !seen.has(item.name)) {
          seen.add(item.name)
          labels.push(item.name)
        }
      }
    }
  }
  return labels
}

// checks if paths contains the given path, or a path to one of its parents
export const includesPath = (paths, path) => {
  return R.any((sub) => path.join(',').indexOf(sub.join(',')) === 0)(paths)
}

// given a path of arc points adjust them to ensure proper wrapping around the anti-meridian
export const adjustArcPath = (path) => {
  if (!path || path.length === 0) return path || []
  const idicies = R.range(1, path.length)
  let lastCoord = R.path([0, 0])(path)
  const adjustedCoords = R.map((index) => {
    const x = path[index][0]

    const dx = x - lastCoord

    lastCoord = dx >= 180 ? x - 360 : dx <= -180 ? x + 360 : x
    return [lastCoord, path[index][1]]
  })(idicies)

  return R.prepend(path[0], adjustedCoords)
}

// simplified combineReducers to allow for localMutation
export const combineReducers = (reducers) => {
  const reducerKeys = Object.keys(reducers)
  return (state = {}, action) => {
    let hasChanged = false
    const nextState = {}
    for (let i = 0; i < reducerKeys.length; i++) {
      const key = reducerKeys[i]
      const reducer = reducers[key]
      const previousStateForKey = state[key]
      const nextStateForKey = reducer(previousStateForKey, action)
      nextState[key] = nextStateForKey
      hasChanged = hasChanged || nextStateForKey !== previousStateForKey
    }
    hasChanged = hasChanged || reducerKeys.length !== Object.keys(state).length
    return hasChanged ? nextState : state
  }
}

export const renameProp = R.curry((oldProp, newProp, obj) =>
  R.pipe(R.assoc(newProp, R.prop(oldProp)(obj)), R.dissoc(oldProp))(obj)
)

export const forcePath = (pathOrProp) =>
  R.is(Array, pathOrProp) ? pathOrProp : [pathOrProp]
export const forceArray = forcePath // Just an alias

/**
 * Returns the value if defined, otherwise returns the fallback.
 * This considers `undefined` as not set but treats `null` as intentionally set
 */
export const getOrDefault = (value, fallback) =>
  value === undefined ? fallback : value

export const getCurrentAttr = (isActive, attr, activeAttr) =>
  isActive ? getOrDefault(activeAttr, attr) : attr

/**
 * Computes prop-level active* fallback defaults (icon/color/size),
 * cascading from a prop's own active* attribute to its base attribute.
 * Used as the second fallback level after an option's own active/base attrs,
 * in components like `CheckboxBase`, `RadioBase`, and `StepperBase`.
 */
export const getActiveDefaults = (propAttrs) => ({
  icon: getOrDefault(propAttrs.activeIcon, propAttrs.icon),
  color: getOrDefault(propAttrs.activeColor, propAttrs.color),
  size: getOrDefault(propAttrs.activeSize, propAttrs.size),
})

/**
 * Computes prop-level base fallback defaults (icon/color/size) for an
 * option's unselected/base appearance, as opposed to `getActiveDefaults`'s
 * active-state defaults.
 */
export const getBaseDefaults = (propAttrs) => ({
  icon: propAttrs.icon,
  color: propAttrs.color,
  size: propAttrs.size,
})

/**
 * Computes an option's active-state display attrs, cascading in two levels:
 * option active* -> option base* -> prop-level active defaults.
 */
export const getOptionActiveAttrs = (opt = {}, activeDefaults = {}) => ({
  activeName: getOrDefault(opt.activeName, opt.name),
  activeIcon: getOrDefault(opt.activeIcon, opt.icon) ?? activeDefaults.icon,
  activeColor: getOrDefault(opt.activeColor, opt.color) ?? activeDefaults.color,
  activeSize: getOrDefault(opt.activeSize, opt.size) ?? activeDefaults.size,
})

/**
 * Computes an option's base/unselected display attrs, cascading one level:
 * option base* -> prop-level base defaults.
 */
export const getOptionBaseAttrs = (opt = {}, baseDefaults = {}) => ({
  name: opt.name,
  icon: getOrDefault(opt.icon, baseDefaults.icon),
  color: getOrDefault(opt.color, baseDefaults.color),
  size: getOrDefault(opt.size, baseDefaults.size),
})

export const passLog = (val) => {
  console.log(val)
  return val
}
// Display name for a raw grouping level value: the declared `valueNames` entry
// when there is one, otherwise a capitalized boolean, otherwise the raw value
export const getValueDisplayName = R.curry((valueNames, value) => {
  if (Object.prototype.hasOwnProperty.call(valueNames ?? {}, value))
    return valueNames[value]
  return value === 'true' ? 'True' : value === 'false' ? 'False' : value
})
export const getGroupLabelFn = R.curry((data, item) =>
  R.pathOr(R.last(item), [...item, 'name'])(data)
)
export const getLabelFn = R.curry((data, item) =>
  R.pathOr(item, [item, 'name'])(data)
)
export const getSubLabelFn = R.curry((data, item, subItem) =>
  R.pathOr(subItem, [item, 'levels', subItem, 'name'])(data)
)

export const getColoringFn = R.curry((data, item, subItem) =>
  R.pathOr({}, [item, 'levels', subItem, 'coloring'])(data)
)

export const findColoring = (name, colors) => {
  if (name == null) return undefined
  const str = typeof name === 'string' ? name : String(name)
  const smallestName = str.split(' \u279D ')[0]
  return colors ? colors[smallestName] : undefined
}
export const getFreeName = (name, namesList) => {
  const namesSet = new Set(namesList)
  if (!namesSet.has(name)) return name

  const match = name.match(/ \((\d+)\)$/)

  if (match) {
    const baseName = name.slice(0, match.index)
    let count = Number(match[1]) + 1
    while (namesSet.has(`${baseName} (${count})`)) count++
    return `${baseName} (${count})`
  }

  let count = 1
  while (namesSet.has(`${name} (${count})`)) count++
  return `${name} (${count})`
}

export const eitherBoolOrNotNull = (value) =>
  typeof value === 'boolean' ? value : value != null

export const getHeadOrValue = R.when(R.is(Array), R.head)

export const parseArray = (input) => {
  var s = input
  // remove leading [ and trailing ] if present
  if (input[0] === '[') {
    s = R.drop(1, s)
  }
  if (R.last(input) === ']') {
    s = R.dropLast(1, s)
  }
  // create an arrray, splitting on every ,
  var items = s.split(',')
  return R.map(R.trim)(items)
}

/**
 * True if the value satisfies the condition, false otherwise. If condition is not
 * one of the expected options, returns true.
 *
 * @param {number} value
 * @param {'eq' | 'gt' | 'gte' | 'lt' | 'lte'} condition
 * @param {number} filterValue
 * @returns {boolean}
 */
const checkIfValueSatisfiesCondition = (value, condition, filterValue) =>
  R.cond([
    [R.equals('eq'), R.always(R.equals(value, filterValue))],
    [R.equals('gt'), R.always(R.gt(value, filterValue))],
    [R.equals('gte'), R.always(R.gte(value, filterValue))],
    [R.equals('lt'), R.always(R.lt(value, filterValue))],
    [R.equals('lte'), R.always(R.lte(value, filterValue))],
    [R.T, R.T],
  ])(condition)

const doesFeatureSatisfyFilter = (filterObj, featureObj) => {
  const prop = R.prop('prop', filterObj)
  const filterValue = R.prop('value', filterObj)
  const type = R.path(['props', prop, 'type'], featureObj)
  const value = R.path(['values', prop], featureObj)
  const option = R.prop('option', filterObj)

  if (type === 'selector') {
    const isMatch = Array.isArray(value)
      ? R.any((v) => R.includes(v, filterValue || []), value)
      : R.includes(value, filterValue || [])
    return option === 'inc' ? isMatch : !isMatch
  }
  if (type === 'num' && option !== 'eq') {
    return checkIfValueSatisfiesCondition(value, option, filterValue)
  }
  return filterValue === value
}

const doesFeatureSatisfyGroup = (groupId, logic, filters, featureObj) => {
  const children = filters.filter((filt) => filt.parentGroupId === groupId)
  if (R.isEmpty(children)) return true
  const filterResults = children.map((child) => {
    return child.type === 'rule'
      ? doesFeatureSatisfyFilter(child, featureObj)
      : doesFeatureSatisfyGroup(child.groupId, child.logic, filters, featureObj)
  })
  return logic === 'and'
    ? R.all(Boolean, filterResults)
    : R.any(Boolean, filterResults)
}

export const filterMapFeature = (filters, featureObj) => {
  const rootGroup = filters.find((filter) => filter.groupId === 0)
  return doesFeatureSatisfyGroup(
    0,
    rootGroup ? rootGroup.logic : 'and',
    filters,
    featureObj
  )
}

const checkIfStatSatisfiesFilter = (statistics, groupingIndices, i, filter) => {
  const valueLists = R.prop('valueLists', statistics)
  const format = R.propOr('stat', 'format', filter)
  const prop = R.prop('prop', filter)
  const filterValue = R.prop('value', filter)
  const data = R.path([format, 'data'], groupingIndices)
  const value =
    format === 'stat'
      ? R.path([prop, i], valueLists)
      : R.path(
          [
            prop,
            R.path(['id', R.path(['groupLists', format, i], statistics)], data),
          ],
          data
        )
  const option = R.prop('option', filter)

  if (format !== 'stat') {
    const isMatch = Array.isArray(value)
      ? R.any((v) => R.includes(v, filterValue || []), value)
      : R.includes(value, filterValue || [])
    return option === 'exc' ? !isMatch : isMatch
  } else if (R.isNotNil(option)) {
    return checkIfValueSatisfiesCondition(value, option, filterValue)
  }

  return true
}

export const filterGroupedOutputs = (statistics, filters, groupingIndices) => {
  const valueLists = R.prop('valueLists', statistics)
  const indicies = R.pipe(R.values, R.head, R.length)(valueLists)
  const isCrossOriginIsolated =
    typeof window !== 'undefined' && window.crossOriginIsolated
  // if no filters are present, return all indicies
  if (R.isEmpty(filters)) {
    const indiciesBuffer = isCrossOriginIsolated
      ? new SharedArrayBuffer(indicies * 4)
      : new ArrayBuffer(indicies * 4)
    const indiciesView = new Uint32Array(indiciesBuffer)
    for (let i = 0; i < indicies; i++) {
      indiciesView[i] = i
    }
    return indiciesBuffer
  } else {
    const filterFunc = R.curry(checkIfStatSatisfiesFilter)(
      statistics,
      groupingIndices
    )
    const filteredItems = []
    // fill array with filtered values
    for (let i = 0; i < indicies; i++) {
      if (R.all(R.curry(filterFunc)(i), filters)) {
        filteredItems.push(i)
      }
    }
    const indiciesBuffer = isCrossOriginIsolated
      ? new SharedArrayBuffer(filteredItems.length * 4)
      : new ArrayBuffer(filteredItems.length * 4)
    const indiciesView = new Uint32Array(indiciesBuffer)
    indiciesView.set(filteredItems)
    return indiciesBuffer
  }
}

export const recursiveMap = R.curry(
  (endPredicate, endCallback, stepCallback, mappable) =>
    endPredicate(mappable)
      ? endCallback(mappable)
      : R.map(
          (val) => recursiveMap(endPredicate, endCallback, stepCallback, val),
          stepCallback(mappable)
        )
)
export const recursiveBubbleMap = R.curry(
  (endPredicate, endCallback, stepCallback, bubbleCallback, mappable) =>
    endPredicate(mappable)
      ? endCallback(mappable)
      : bubbleCallback(
          R.map(
            (val) =>
              recursiveBubbleMap(
                endPredicate,
                endCallback,
                stepCallback,
                bubbleCallback,
                val
              ),
            stepCallback(mappable)
          )
        )
)
const mergeObjIntoList = (obj, baseList) => {
  if (!baseList || !Array.isArray(baseList)) return baseList
  const nextList = baseList.slice()
  const keys = Object.keys(obj)
  for (let i = 0; i < keys.length; i++) {
    const key = Number(keys[i])
    if (isNaN(key)) throw new Error('Can only merge integer keys into list')
    nextList[key] = obj[keys[i]]
  }
  return nextList
}

// Merge 2 objects with obj2 overwriting obj1, or inidivual list indicies within it
const mergeListRight = (obj1, obj2) => {
  const result = { ...obj1 }
  const keys = Object.keys(obj2)
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const val2 = obj2[key]
    if (
      Array.isArray(result[key]) &&
      typeof val2 === 'object' &&
      val2 !== null &&
      !Array.isArray(val2)
    ) {
      result[key] = mergeObjIntoList(val2, result[key])
    } else {
      result[key] = val2
    }
  }
  return result
}

export const maxSizedMemoization = (keyFunc, resultFunc, maxCache) => {
  const cache = new Map()
  const checkCache = (val) => {
    const key = keyFunc(val)
    if (!cache.has(key)) {
      cache.set(key, resultFunc(val))
      if (cache.size > maxCache) {
        const remove = cache.keys().next().value
        cache.delete(remove)
      }
    }
    return cache.get(key)
  }
  return checkCache
}

export const getOptimalGridSize = (
  numRows,
  numColumns,
  numItems,
  maxDimRow,
  maxDimColumn
) => {
  const closestSquare = Math.sqrt(numItems)
  const [rows, columns] =
    numColumns === 'auto' && numRows === 'auto'
      ? maxDimRow > 0 && maxDimColumn > 0
        ? // Some `column`s/`row`s are specified in the layout
          [maxDimRow, maxDimColumn]
        : maxDimRow < 1 && maxDimColumn < 1
          ? // No `column` or `row` spec was found in the layout
            [Math.ceil(closestSquare), Math.floor(closestSquare)]
          : maxDimRow < 1
            ? // Only `column`s are specified in the layout
              [Math.ceil(numItems / maxDimColumn), maxDimColumn]
            : // Only `row`s are specified in the layout
              [maxDimRow, Math.ceil(numItems / maxDimRow)]
      : numColumns === 'auto'
        ? [numRows, Math.max(Math.ceil(numItems / numRows), maxDimColumn)]
        : numRows === 'auto'
          ? [Math.max(Math.ceil(numItems / numColumns), maxDimRow), numColumns]
          : [numRows, numColumns]

  const gridSize = rows * columns
  if (numItems <= gridSize) return [rows, columns]

  const maxDimension = Math.max(columns, rows)
  if (closestSquare < maxDimension) {
    const newDimension = Math.ceil((numItems - gridSize) / maxDimension)
    return rows === maxDimension
      ? [rows, columns + newDimension]
      : [rows + newDimension, columns]
  }

  return rows === maxDimension
    ? [Math.ceil(closestSquare), Math.floor(closestSquare)]
    : [Math.floor(closestSquare), Math.ceil(closestSquare)]
}

export const getChartItemColor = (name) => {
  const color = colorGen(name)
  return color
}

export const rgbStrToArray = (str) => str.match(/[.\d]+/g)

export const getColorString = (rawColor) => colord(rawColor).toRgbString()

// Translucent chart fills (bar, waterfall) keep a solid outline of the same
// color. 0.7 matches ECharts' default area opacity.
export const CHART_FILL_ALPHA = 0.7
export const CHART_FILL_ALPHA_HOVER = 0.85

export const tintColor = (color, alpha = CHART_FILL_ALPHA) =>
  colord(color).alpha(alpha).toRgbString()

// ECharts `itemStyle` for a translucent fill with a solid border of `color`
export const getTintedItemStyle = (color, alpha) => ({
  color: tintColor(color, alpha),
  borderColor: color,
  borderWidth: 1,
})

export const getContrastText = (bgColor) => {
  const background = colord(bgColor).rgba
  // luminance is calculated using the formula provided in WCAG 2.0 guidelines,
  // a specific weighted sum of the RGB values of the color
  const luminance =
    0.2126 * Math.pow(background.r / 255, 2.2) +
    0.7152 * Math.pow(background.g / 255, 2.2) +
    0.0722 * Math.pow(background.b / 255, 2.2)
  // Using 0.179 threshold from the WCAG guidelines instead of 0.5 for better contrast
  return luminance > 0.179 ? '#000' : '#fff'
}

export const addExtraProps = (Component, extraProps) => {
  const ComponentType = Component.type
  return React.createElement(ComponentType, {
    ...Component.props,
    ...extraProps,
  })
}
export const removeExtraProps = (Component, extraProps) => {
  const ComponentType = Component.type
  return React.createElement(ComponentType, R.omit(extraProps, Component.props))
}

export const extractIconsFromState = (data) => {
  if (!data || typeof data !== 'object') return []
  const icons = new Set()
  const stack = [data]

  while (stack.length > 0) {
    const current = stack.pop()
    if (!current || typeof current !== 'object') continue

    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i++) {
        const item = current[i]
        if (item && typeof item === 'object') {
          stack.push(item)
        }
      }
      continue
    }

    for (const key in current) {
      if (!Object.prototype.hasOwnProperty.call(current, key)) continue
      const val = current[key]
      if (
        typeof val === 'string' &&
        (key === 'icon' ||
          key === 'iconName' ||
          key === 'activeIcon' ||
          key === 'startIcon' ||
          key === 'endIcon' ||
          key === 'expandIcon') &&
        val.includes('/')
      ) {
        icons.add(val)
      } else if (val && typeof val === 'object') {
        stack.push(val)
      }
    }
  }

  return Array.from(icons)
}

const inMemoryIconTreeCache = new Map()
const inMemoryIconImageCache = new Map()
const inMemoryIconPromises = new Map()

export const getCachedIconImage = (iconName) =>
  inMemoryIconImageCache.get(iconName)

export const getCachedIconTree = (iconName, iconUrl = DEFAULT_ICON_URL) => {
  const url = `${iconUrl || DEFAULT_ICON_URL}/${iconName}.js`
  return inMemoryIconTreeCache.get(url)
}

export const fetchResource = async ({
  url,
  cacheName,
  cache = null,
  rawBody = false,
}) => {
  try {
    if (cacheName === 'icons' && inMemoryIconTreeCache.has(url) && !rawBody) {
      const cached = inMemoryIconTreeCache.get(url)
      if (cached && typeof cached === 'object' && cached.tag) {
        return cached
      }
    }
    let response = null
    let activeCache = null
    if (typeof caches !== 'undefined') {
      try {
        activeCache = cache || (await caches.open(cacheName))
        response = await activeCache.match(url)
      } catch (e) {
        // Ignore CacheStorage failure in restricted environments
      }
    }
    if (!response) {
      const res = await fetch(url)
      if (!res.ok) {
        return null
      }
      if (activeCache) {
        try {
          await activeCache.put(url, res.clone())
        } catch (e) {
          // Ignore cache put error
        }
      }
      response = res
    }
    const result = rawBody ? response : await response.json()
    if (
      cacheName === 'icons' &&
      result &&
      typeof result === 'object' &&
      result.tag &&
      !rawBody
    ) {
      inMemoryIconTreeCache.set(url, result)
    }
    return result
  } catch (error) {
    console.error('Error fetching resource:', error)
    return null
  }
}

export const fetchIcon = async (
  iconName,
  iconUrl = DEFAULT_ICON_URL,
  rawIcon = false
) => {
  if (!iconName) return rawIcon ? null : () => null
  const url = `${iconUrl || DEFAULT_ICON_URL}/${iconName}.js`
  let iconTree = inMemoryIconTreeCache.get(url)
  if (!iconTree || !iconTree.tag) {
    const fetched = await fetchResource({ url, cacheName: 'icons' })
    if (fetched && typeof fetched === 'object' && fetched.tag) {
      iconTree = fetched
      inMemoryIconTreeCache.set(url, iconTree)
    }
  }
  if (!iconTree || !iconTree.tag) {
    return rawIcon ? null : () => null
  }
  return rawIcon ? iconTree : GenIcon(iconTree)
}

export const loadIconImage = async (
  iconName,
  iconUrl = DEFAULT_ICON_URL,
  resolution = ICON_RESOLUTION
) => {
  if (!iconName) return null
  const cached = inMemoryIconImageCache.get(iconName)
  if (cached) return cached

  const pending = inMemoryIconPromises.get(iconName)
  if (pending) return pending

  const promise = (async () => {
    try {
      const iconTree = await fetchIcon(iconName, iconUrl, true)
      if (!iconTree || !iconTree.tag) return null

      const svgMarkup = renderIconTreeToSvg(iconTree, undefined, resolution)
      if (!svgMarkup) return null

      const iconImage = new Image(resolution, resolution)
      await new Promise((resolve, reject) => {
        iconImage.onload = () => resolve(iconImage)
        iconImage.onerror = reject
        iconImage.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`
      })
      inMemoryIconImageCache.set(iconName, iconImage)
      return iconImage
    } catch (err) {
      console.error(`Failed to load icon image ${iconName}:`, err)
      return null
    } finally {
      inMemoryIconPromises.delete(iconName)
    }
  })()

  inMemoryIconPromises.set(iconName, promise)
  return promise
}

export const loadIconImages = async (
  iconNames = [],
  iconUrl = DEFAULT_ICON_URL,
  resolution = ICON_RESOLUTION
) => {
  const uniqueNames = [...new Set(iconNames)].filter(Boolean)
  if (uniqueNames.length === 0) return {}
  const results = await Promise.allSettled(
    uniqueNames.map((name) => loadIconImage(name, iconUrl, resolution))
  )
  const map = {}
  uniqueNames.forEach((name, i) => {
    if (results[i].status === 'fulfilled' && results[i].value) {
      map[name] = results[i].value
    }
  })
  return map
}

export const getStatusIcon = (color) => {
  const IconClass = R.cond([
    [R.equals('error'), BiError],
    [R.equals('info'), BiInfoCircle],
    [R.equals('success'), BiCheckCircle],
    [R.equals('warning'), BiError],
    [R.equals(R.T), null],
  ])(color)
  return IconClass ? IconClass : null
}

export const mapIndexed = R.addIndex(R.map)

export const getMinMax = R.converge(R.pair, [
  R.reduce(R.min, Infinity),
  R.reduce(R.max, -Infinity),
])

const fromZeroToOne = (x) => x >= 0 && x < 1

/**
 * Gets a new range in which the given bounds `valueMin` and `valueMax` are
 * adjusted in terms of a given percentage to match the closest numbers
 * below and above the given limits. The minimum number will remain
 * unchanged if it is a multiple of ten.
 * @function
 * @param {number} valueMin The upper bound for the new minimum value.
 * @param {number} valueMax The lower bound for the new maximum value.
 * @example
 * // returns [0.02, 0.08]
 * adjustMinMax(0, 0.1)
 * // returns [0, 8]
 * adjustMinMax(1, 6)
 * @example
 * // returns [0, 12]
 * adjustMinMax(0, 10)
 * @returns {number[]} An array containing the new estimated bounds.
 * @private
 */
export const adjustMinMax = (valueMin, valueMax, adjustPct = 0.05) =>
  fromZeroToOne(Math.abs(valueMin)) && fromZeroToOne(Math.abs(valueMax))
    ? [
        valueMin > 0 ? 0 : valueMin * (1 + adjustPct),
        valueMax * (1 + adjustPct),
      ]
    : [
        valueMin % 10 > 0 ? Math.floor(valueMin * (1 - adjustPct)) : valueMin,
        Math.ceil(valueMax * (1 + adjustPct)),
      ]

/**
 * @param {Object} props Props dictionary
 * @param {Object} values Values dictionary with value for each prop
 * @returns {Object} props with values added
 */
export const addValuesToProps = (props, values) => {
  const result = {}
  for (const [propId, prop] of Object.entries(props || {})) {
    const rawVal = values?.[propId]
    const val =
      rawVal !== undefined
        ? rawVal && typeof rawVal === 'object' && 'value' in rawVal
          ? rawVal.value
          : rawVal
        : prop?.value
    result[propId] = { ...prop, value: val }
  }
  return result
}

/**
 * Creates a list of all values that a given internal
 * key can take within a given object.
 */
export const getAllValuesForKey = R.curry((prop, obj, acc = []) =>
  R.pipe(
    R.mapObjIndexed((value, key) =>
      R.is(Object)(value)
        ? getAllValuesForKey(prop, value, acc)
        : prop === key
          ? R.append(value)(acc)
          : acc
    ),
    R.values,
    R.unnest
  )(obj)
)

export const toListWithKey = (key) =>
  R.pipe(
    R.mapObjIndexed((v, k) => R.assoc(key, k)(v)),
    R.values
  )

const naturalCompare = (a, b) =>
  String(a).localeCompare(String(b), undefined, { numeric: true })

export const naturalSort = R.sort(naturalCompare)

export const sortedListById = R.pipe(toListWithKey('id'), naturalSort)

export const sortByOrderNameId = R.sortWith([
  // Infinity due to the fact that non-existent
  // `order` props move items forward in the list
  R.ascend(R.propOr(Infinity, 'order')),
  R.ascend(R.prop('name')),
  R.ascend(R.prop('id')),
])

export const withIndex = toListWithKey('id')

export const getCategoryItems = R.cond([
  [R.has('levels'), R.pipe(R.prop('levels'), withIndex, R.pluck('id'))],
  // The category value has not been loaded yet or is empty
  [R.isEmpty, R.always([])],
  // `levels` must be specified
  [
    R.T,
    () => {
      // This should be part of a full validation mechanism for the data struct
      throw Error('Missing the `levels` property')
    },
    // Optionally, we might want to retrieve the level names from the data
    // R.pipe(R.prop('data'), R.values, R.head, R.keys)
  ],
])

export const getSliderMarks = R.curry(
  (min, max, numMarks, getLabelFormat, extraValues = []) =>
    R.pipe(
      R.unfold((value) =>
        value > max ? false : [value, value + (max - min) / (numMarks - 1)]
      ),
      R.concat(extraValues),
      R.map(R.applySpec({ value: R.identity, label: getLabelFormat }))
    )(min)
)

export const getQuartilesData = R.mapObjIndexed(
  R.pipe(R.values, R.sort(R.comparator(R.lt)), getQuantiles(5))
)

export const getQuartiles = (val) => {
  if (val == null) return R.repeat(NaN, 5)
  const arr = Array.isArray(val)
    ? val.filter((v) => typeof v === 'number' && !isNaN(v))
    : typeof val === 'number' && !isNaN(val)
      ? [val]
      : []
  if (arr.length === 0) return R.repeat(NaN, 5)
  const sorted = [...arr].sort((a, b) => a - b)
  return getQuantiles(5, sorted)
}

export const ALLOWED_RANGE_KEYS = [
  'timeValues',
  'gradient',
  'min',
  'max',
  'options',
  'fallback',
]

// checks that range is either min/max or list of strings
export const checkValidRange = (range) => {
  if (!range || typeof range !== 'object') return false
  const keys = Object.keys(range)
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const value = range[key]
    if (key === 'min' || key === 'max') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return false
    } else if (!ALLOWED_RANGE_KEYS.includes(key) && typeof value !== 'string') {
      return false
    }
  }
  return true
}

export const getTimeValue = (timeIndex, object) => {
  if (typeof object !== 'object' || object === null || Array.isArray(object)) {
    return object
  }

  let hasChanged = false
  let currentObj = object
  let result = null

  if (
    object.timeValues &&
    typeof object.timeValues === 'object' &&
    object.timeValues[timeIndex]
  ) {
    currentObj = mergeListRight(object, object.timeValues[timeIndex])
    hasChanged = true
    result = currentObj
  }

  const keys = Object.keys(currentObj)

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    if (key === 'timeValues') continue
    const val = currentObj[key]
    if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
      const nextVal = getTimeValue(timeIndex, val)
      if (nextVal !== val) {
        if (!hasChanged) {
          hasChanged = true
          result = { ...currentObj }
        }
        result[key] = nextVal
      }
    }
  }

  return hasChanged ? result : object
}

export const orderEntireDict = (object) => {
  if (typeof object !== 'object' || object === null || Array.isArray(object)) {
    return object
  }

  const orderProp = object.order
  const hasOrder =
    typeof orderProp === 'object' &&
    orderProp !== null &&
    !Array.isArray(orderProp)
  const keys = Object.keys(object)
  const result = {}

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const val = object[key]

    if (
      typeof val !== 'object' ||
      val === null ||
      Array.isArray(val) ||
      key === 'order'
    ) {
      result[key] =
        typeof val === 'object' && val !== null && !Array.isArray(val)
          ? orderEntireDict(val)
          : val
      continue
    }

    const subKeys = Object.keys(val)
    const customOrder =
      hasOrder && Array.isArray(orderProp[key]) ? orderProp[key] : null

    let orderedSubKeys
    if (customOrder) {
      const seen = new Set()
      orderedSubKeys = []
      for (let j = 0; j < customOrder.length; j++) {
        const k = customOrder[j]
        if (k in val && !seen.has(k)) {
          seen.add(k)
          orderedSubKeys.push(k)
        }
      }
      for (let j = 0; j < subKeys.length; j++) {
        const k = subKeys[j]
        if (!seen.has(k)) {
          seen.add(k)
          orderedSubKeys.push(k)
        }
      }
    } else {
      orderedSubKeys = subKeys.slice().sort()
    }

    const orderedSubObj = {}
    for (let j = 0; j < orderedSubKeys.length; j++) {
      const subKey = orderedSubKeys[j]
      orderedSubObj[subKey] = orderEntireDict(val[subKey])
    }
    result[key] = orderedSubObj
  }

  return result
}

export const serializeNumLabel = (numLabel, precision) =>
  numLabel === Infinity || numLabel === -Infinity
    ? 'NaN'
    : (+numLabel).toPrecision(precision ?? 3)

export const countDigits = (num) =>
  num === 0 ? 1 : Math.floor(Math.log10(Math.abs(num))) + 1

export const getDecimalScaleFactor = R.pipe(
  Math.abs,
  R.cond([
    [R.lte(1e9), R.always(9)],
    [R.lte(1e6), R.always(6)],
    [R.lte(1e3), R.always(3)],
    [R.T, R.always(0)],
  ]),
  (n) => Math.pow(10, n)
)

export const getDecimalScaleLabel = R.pipe(
  Math.abs,
  R.cond([
    [R.lte(1e9), R.always('billions')],
    [R.lte(1e6), R.always('millions')],
    [R.lte(1e3), R.always('thousands')],
  ])
)

// Keys of a single number format that hold nested blocks of options
const NESTED_NUMBER_FORMAT_KEYS = ['yAxis', 'gradient']

// `numberFormat` is either a single format or an object of formats keyed
// by stat id. The nested blocks of a single format are not stat ids.
export const isMultiNumberFormat = (numberFormat) => {
  const first = R.values(
    R.omit(NESTED_NUMBER_FORMAT_KEYS, numberFormat ?? {})
  )[0]
  return R.is(Object, first) && !Array.isArray(first)
}

// The first stat's format drives shared axes and single-value tooltips
export const resolveNumberFormat = (numberFormat) =>
  isMultiNumberFormat(numberFormat)
    ? R.values(R.omit(NESTED_NUMBER_FORMAT_KEYS, numberFormat))[0]
    : (numberFormat ?? {})

// The number format of the y-axis labels, or `null` when no `yAxis`
// formatting was configured (the labels are then scaled automatically).
// Each `yAxis` key falls back to its plain counterpart.
export const getYAxisNumberFormat = (numberFormat) => {
  const format = resolveNumberFormat(numberFormat)
  const { precision, trailingZeros, notation, notationDisplay } =
    format.yAxis ?? {}
  if ([precision, trailingZeros, notation, notationDisplay].every(R.isNil))
    return null
  return {
    ...R.omit(['unit', 'unitPlacement', 'yAxis'], format),
    precision: precision ?? format.precision,
    trailingZeros: trailingZeros ?? format.trailingZeros,
    notation: notation ?? format.notation,
    // A `notationDisplay` only makes sense for the notation it was set for
    notationDisplay: R.isNil(notation)
      ? (notationDisplay ?? format.notationDisplay)
      : notationDisplay,
  }
}

// The `name` suffix and `axisLabel.formatter` of a value y-axis
export const getYAxisLabelProps = (numberFormat, yMax) => {
  const yAxisFormat = getYAxisNumberFormat(numberFormat)
  if (yAxisFormat)
    return {
      nameSuffix: '',
      formatter: (value) => NumberFormat.format(+value, yAxisFormat),
    }
  const scaleFactor = getDecimalScaleFactor(yMax)
  const scaleLabel = getDecimalScaleLabel(yMax)
  return {
    nameSuffix: scaleLabel ? ` (${scaleLabel})` : '',
    formatter: (value) =>
      scaleLabel ? (+value / scaleFactor).toPrecision(3) : value,
  }
}

export const getYExtremes = (series) => {
  let yMin = Infinity
  let yMax = -Infinity
  for (let s = 0; s < (series?.length ?? 0); s++) {
    const sData = series[s]?.data
    if (Array.isArray(sData)) {
      for (let i = 0; i < sData.length; i++) {
        const rawItem = sData[i]
        // Items may be wrapped as { value } to carry per-item styles
        const item =
          R.is(Object, rawItem) && !Array.isArray(rawItem)
            ? rawItem.value
            : rawItem
        const val = Array.isArray(item) ? item[1] : item
        if (typeof val === 'number' && !isNaN(val)) {
          if (val > yMax) yMax = val
          if (val < yMin) yMin = val
        }
      }
    }
  }
  if (yMax === -Infinity) yMax = 0
  if (yMin === Infinity) yMin = 0
  return [yMin, yMax]
}

export const capitalize = R.when(
  R.isNotNil,
  R.converge(R.concat, [R.pipe(R.head, R.toUpper), R.pipe(R.toLower, R.tail)])
)

export const customSortByX = R.curry((orderings, data) => {
  const itemDepth = R.pipe(
    R.head,
    R.propOr('', 'name'),
    R.split(' \u279D '),
    R.length
  )(data)
  // Sort by the predefined `ordering` list
  const sortByPredef = (depth) =>
    R.ascend(
      R.pipe(
        R.prop('name'),
        R.split(' \u279D '),
        R.prop(depth),
        R.indexOf(R.__, orderings[depth] ?? []),
        // If not found in `ordering`, move to the end
        R.when(R.equals(-1), R.always(Infinity))
      )
    )
  return R.sortWith([
    ...R.reverse(R.map(sortByPredef, R.range(0, itemDepth))),
    R.ascend(R.prop('name')),
  ])(data)
})

export const cleanUndefinedStats = (chartObj) => {
  const stats = R.pathOr([], ['stats'], chartObj)
  const transformations = {
    stats: R.dropLast(1),
  }
  const reduced_chart = R.isNil(R.last(stats))
    ? R.evolve(transformations, chartObj)
    : chartObj

  return R.any(R.isNil)(reduced_chart['stats'])
    ? R.pipe(R.assoc('stats', []), R.assoc('dataset', ''))(reduced_chart)
    : reduced_chart
}

export const getNumActiveFilters = R.count(
  R.both(R.propOr(true, 'active'), R.propEq('rule', 'type'))
)

// REVIEW: Change to a selector?
export const parseGradient = R.memoizeWith(
  ([attrKey, precision, parseRangeAsNumber, range]) =>
    JSON.stringify({ attrKey, precision, parseRangeAsNumber, range }),
  R.curry((attrKey, precision = 2, parseRangeAsNumber = false) => (range) => {
    // Avoid negative exponents to prevent floating-point precision issues
    const minPositiveValue = 1 / Math.pow(10, precision)
    const gradientData = range?.gradient?.data
    if (
      !gradientData ||
      !Array.isArray(gradientData) ||
      gradientData.length === 0
    ) {
      return {
        [`${attrKey}s`]: [],
        rawValues: [],
        values: [],
        labels: [],
        dataIndices: [],
      }
    }

    const resolvedMin = Number.isFinite(range?.min) ? range.min : 0
    const resolvedMax = Number.isFinite(range?.max) ? range.max : resolvedMin
    const isLog = range?.gradient?.scale === scaleId.LOG

    const attrList = []
    const rawValues = []
    const values = []
    const labels = []
    const dataIndices = []

    for (let idx = 0; idx < gradientData.length; idx++) {
      const item = gradientData[idx]
      if (!item || !(attrKey in item)) continue

      let attrVal = item[attrKey]
      if (parseRangeAsNumber) {
        attrVal = parseFloat(attrVal)
      }
      attrList.push(attrVal)

      let rawVal = item.value
      if (rawVal === 'min') {
        rawVal = resolvedMin
      } else if (rawVal === 'max') {
        rawVal = resolvedMax
      } else if (
        typeof rawVal === 'string' &&
        rawVal.trim() !== '' &&
        !Number.isNaN(Number(rawVal))
      ) {
        rawVal = Number(rawVal)
      }
      rawValues.push(rawVal)

      let val = rawVal
      if (isLog && typeof val === 'number' && val <= 0) {
        val = minPositiveValue
      }
      values.push(val)

      labels.push(item.label)
      dataIndices.push(idx)
    }

    return {
      [`${attrKey}s`]: attrList,
      rawValues,
      values,
      labels,
      dataIndices,
    }
  })
)

export const constructFetchedGeoJson = (
  matchingKeysByTypeFunc,
  itemRange,
  enabledItemsFunc,
  legendNumberFormatFunc,
  types,
  cacheName
) =>
  maxSizedMemoization(
    R.identity,
    async (mapId) => {
      const enabledItems = enabledItemsFunc(mapId)

      const itemKeys = R.keys(R.filter(R.identity, enabledItems))
      const fetchItems = async () => {
        const cache = await caches.open(cacheName)
        // Create an array of promises for concurrent fetching
        const fetchPromises = itemKeys.map(async (key) => {
          const url = R.pathOr('', [key, 'geoJson', 'geoJsonLayer'])(types)
          if (url === '') return // Special catch for empty URLs on initial call
          return { [key]: await fetchResource({ url, cache }) }
        })
        // Here, `Promise.all` will return all fulfilled promises because
        // `fetchResource` is handling its own exceptions via a `try`/`catch`
        return await Promise.all(fetchPromises)
      }

      return fetchItems().then((selectedItems) => {
        const items = R.pipe(R.reject(R.isNil), R.mergeAll)(selectedItems)
        return R.pipe(
          R.map(
            R.pipe(
              R.mapObjIndexed((geoObj, geoJsonValue) => {
                const geoJsonProp = R.path(['geoJson', 'geoJsonProp'])(geoObj)
                const geoType = geoObj.type
                const geoId = geoObj.data_key
                const geoFeatures = R.pathOr({}, [geoType, 'features'])(items)

                const filteredFeature = R.find(
                  R.pathEq(geoJsonValue, ['properties', geoJsonProp])
                )(geoFeatures)

                const filters = R.pipe(
                  R.pathOr([], [geoObj.type, 'filters']),
                  R.reject(R.propEq(false, 'active'))
                )(enabledItems)

                if (R.isNil(filteredFeature) && R.isNotEmpty(geoFeatures)) {
                  console.warn(
                    `No feature with ${geoJsonValue} for property ${geoJsonProp}`
                  )
                  return false
                } else if (!filterMapFeature(filters, geoObj)) return false

                const colorBy = enabledItems[geoObj.type].colorBy
                const colorRange = itemRange(geoObj.type, colorBy, mapId)
                const colorByPropVal = R.pipe(
                  R.path(['values', colorBy]),
                  R.when(R.isNil, R.always('')),
                  (s) => s.toString()
                )(geoObj)
                const colorFallback = R.pathOr(
                  '#000',
                  ['fallback', 'color'],
                  colorRange
                )
                const colorByProp = R.path(['props', colorBy], geoObj)
                const colorByPrecision =
                  legendNumberFormatFunc(colorByProp).precision
                const parsedColor = parseGradient(
                  'color',
                  colorByPrecision
                )(colorRange)

                const isColorCategorical = colorByProp.type !== propId.NUMBER
                const rawColor =
                  colorByPropVal === ''
                    ? colorFallback
                    : isColorCategorical
                      ? R.pathOr(getChartItemColor(colorByPropVal), [
                          'options',
                          colorByPropVal,
                          'color',
                        ])(colorRange)
                      : getScaledValue(
                          parsedColor.values,
                          parsedColor.colors,
                          parseFloat(colorByPropVal),
                          colorRange.gradient?.scale,
                          colorRange.gradient?.scaleParams,
                          colorFallback
                        )

                const heightBy = enabledItems[geoObj.type].heightBy
                const heightRange = itemRange(geoObj.type, heightBy, mapId)
                const heightByPropVal = geoObj.values[heightBy]
                const defaultHeight =
                  R.has('startHeight', geoObj) && R.has('endHeight', geoObj)
                    ? '100'
                    : '0'
                const heightFallback = R.pathOr(
                  defaultHeight,
                  ['fallback', 'height'],
                  heightRange
                )
                const heightByProp = R.pathOr({}, ['props', heightBy], geoObj)
                const heightByPrecision =
                  legendNumberFormatFunc(heightByProp).precision
                const parsedHeight = parseGradient(
                  'height',
                  heightByPrecision,
                  true
                )(heightRange)

                const isHeightCategorical = heightByProp.type !== propId.NUMBER
                const rawHeight =
                  heightByPropVal == null
                    ? heightFallback
                    : isHeightCategorical
                      ? R.pathOr('0', ['options', heightByPropVal, 'height'])(
                          heightRange
                        )
                      : getScaledValue(
                          parsedHeight.values,
                          parsedHeight.heights,
                          parseFloat(heightByPropVal),
                          heightRange.gradient?.scale,
                          heightRange.gradient?.scaleParams,
                          heightFallback
                        )

                // don't calculate size, dash, or adjust path for geos
                if (cacheName === 'geo')
                  return R.mergeRight(filteredFeature, {
                    properties: {
                      cave_name: JSON.stringify([geoType, geoId]),
                      cave_obj: geoObj,
                      color: getColorString(rawColor),
                      height: parseFloat(rawHeight),
                    },
                  })

                const sizeBy = enabledItems[geoObj.type].sizeBy
                const sizeRange = itemRange(geoObj.type, sizeBy, mapId)
                const sizeByPropVal = geoObj.values[sizeBy]
                const sizeFallback = R.pathOr(
                  '0',
                  ['fallback', 'size'],
                  sizeRange
                )
                const sizeByProp = R.path(['props', sizeBy], geoObj)
                const sizeByPrecision =
                  legendNumberFormatFunc(sizeByProp).precision
                const parsedSize = parseGradient(
                  'size',
                  sizeByPrecision,
                  true
                )(sizeRange)

                const isSizeCategorical = sizeByProp.type !== propId.NUMBER
                const rawSize =
                  sizeByPropVal == null
                    ? sizeFallback
                    : isSizeCategorical
                      ? R.pathOr('0', ['options', sizeByPropVal, 'size'])(
                          sizeRange
                        )
                      : getScaledValue(
                          parsedSize.values,
                          parsedSize.sizes,
                          parseFloat(sizeByPropVal),
                          sizeRange.gradient?.scale,
                          sizeRange.gradient?.scaleParams,
                          sizeFallback
                        )

                const dashPattern = enabledItems[geoType].lineStyle ?? 'solid'

                if (parseFloat(rawSize) === 0 || colord(rawColor).alpha() === 0)
                  return false

                const adjustedFeature = R.assocPath(
                  ['geometry', 'coordinates'],
                  adjustArcPath(
                    R.pathOr([], ['geometry', 'coordinates'])(filteredFeature)
                  )
                )(filteredFeature)

                return R.mergeRight(adjustedFeature, {
                  properties: {
                    cave_name: JSON.stringify([geoType, geoId]),
                    cave_obj: geoObj,
                    dash: dashPattern,
                    color: getColorString(rawColor),
                    size: parseFloat(rawSize),
                    height: parseFloat(rawHeight),
                  },
                })
              }),
              R.values,
              R.filter(R.identity)
            )
          ),
          R.values,
          R.unnest
        )(matchingKeysByTypeFunc(mapId))
      })
    },
    MAX_MEMOIZED_CHARTS
  )

export const constructGeoJson = (
  itemRange,
  itemDataFunc,
  legendObjectsFunc,
  geometryFunc,
  legendNumberFormatFunc,
  type
) =>
  maxSizedMemoization(
    R.identity,
    (mapId) => {
      const itemsRaw = itemDataFunc(mapId)
      const items = Array.isArray(itemsRaw)
        ? itemsRaw
        : Object.values(itemsRaw || {})
      if (!items || items.length === 0) return []

      const legendObjects = legendObjectsFunc(mapId) || {}
      const typeMetaCache = {}

      const getTypeMeta = (item) => {
        const itemType = item.type
        if (typeMetaCache[itemType]) return typeMetaCache[itemType]

        const legendObj = legendObjects[itemType] || {}
        const filters = (legendObj.filters || []).filter(
          (f) => f && f.active !== false
        )

        // Color metadata
        const colorBy = legendObj.colorBy
        const colorRange = itemRange(itemType, colorBy, mapId)
        const colorFallback = colorRange?.fallback?.color ?? '#000'
        const colorByProp = item.props?.[colorBy] || {}
        const colorByPrecision = legendNumberFormatFunc(colorByProp).precision
        const parsedColor = parseGradient('color', colorByPrecision)(colorRange)
        const isColorCategorical = colorByProp.type !== propId.NUMBER

        // Size metadata
        let sizeMeta = null
        if ((type === 'node' || type === 'arc') && legendObj.sizeBy != null) {
          const sizeBy = legendObj.sizeBy
          const sizeRange = itemRange(itemType, sizeBy, mapId)
          const sizeFallback = sizeRange?.fallback?.size ?? '0'
          const sizeByProp = item.props?.[sizeBy] || {}
          const sizeByPrecision = legendNumberFormatFunc(sizeByProp).precision
          const parsedSize = parseGradient(
            'size',
            sizeByPrecision,
            true
          )(sizeRange)
          const isSizeCategorical = sizeByProp.type !== propId.NUMBER
          sizeMeta = {
            sizeBy,
            sizeRange,
            sizeFallback,
            parsedSize,
            isSizeCategorical,
          }
        }

        // Height metadata
        let heightMeta = null
        if ((type === 'geo' || type === 'arc') && legendObj.heightBy != null) {
          const heightBy = legendObj.heightBy
          const heightRange = itemRange(itemType, heightBy, mapId)
          const defaultHeight =
            'startHeight' in item && 'endHeight' in item ? '100' : '0'
          const heightFallback = heightRange?.fallback?.height ?? defaultHeight
          const heightByProp = item.props?.[heightBy] || {}
          const heightByPrecision =
            legendNumberFormatFunc(heightByProp).precision
          const parsedHeight = parseGradient(
            'height',
            heightByPrecision,
            true
          )(heightRange)
          const isHeightCategorical = heightByProp.type !== propId.NUMBER
          heightMeta = {
            heightBy,
            heightRange,
            heightFallback,
            parsedHeight,
            isHeightCategorical,
          }
        }

        const meta = {
          legendObj,
          filters,
          colorBy,
          colorRange,
          colorFallback,
          colorByProp,
          parsedColor,
          isColorCategorical,
          sizeMeta,
          heightMeta,
        }
        typeMetaCache[itemType] = meta
        return meta
      }

      const results = []
      for (let i = 0; i < items.length; i++) {
        const entry = items[i]
        if (!entry) continue
        let id, item
        if (Array.isArray(entry)) {
          id = entry[0]
          item = entry[1]
        } else {
          item = entry
          id = item.id ?? item.key ?? i
        }
        if (!item) continue
        const meta = getTypeMeta(item)
        if (!filterMapFeature(meta.filters, item)) continue

        const colorByPropVal =
          item.values?.[meta.colorBy] == null
            ? ''
            : String(item.values[meta.colorBy])

        const rawColor =
          colorByPropVal === ''
            ? meta.colorFallback
            : meta.isColorCategorical
              ? (meta.colorRange?.options?.[colorByPropVal]?.color ??
                getChartItemColor(colorByPropVal))
              : getScaledValue(
                  meta.parsedColor.values,
                  meta.parsedColor.colors,
                  parseFloat(colorByPropVal),
                  meta.colorRange?.gradient?.scale,
                  meta.colorRange?.gradient?.scaleParams,
                  meta.colorFallback
                )

        let rawSize
        if (meta.sizeMeta) {
          const {
            sizeBy,
            sizeRange,
            sizeFallback,
            parsedSize,
            isSizeCategorical,
          } = meta.sizeMeta
          const sizeByPropVal = item.values?.[sizeBy]
          rawSize =
            sizeByPropVal == null
              ? sizeFallback
              : isSizeCategorical
                ? (sizeRange?.options?.[sizeByPropVal]?.size ?? '0')
                : getScaledValue(
                    parsedSize.values,
                    parsedSize.sizes,
                    parseFloat(sizeByPropVal),
                    sizeRange?.gradient?.scale,
                    sizeRange?.gradient?.scaleParams,
                    sizeFallback
                  )
        }

        if (
          rawSize != null &&
          (parseFloat(rawSize) === 0 || isNaN(parseFloat(rawSize)))
        )
          continue
        if (colord(rawColor).alpha() === 0) continue

        let rawHeight
        if (meta.heightMeta) {
          const {
            heightBy,
            heightRange,
            heightFallback,
            parsedHeight,
            isHeightCategorical,
          } = meta.heightMeta
          const heightByPropVal = item.values?.[heightBy]
          rawHeight =
            heightByPropVal == null
              ? heightFallback
              : isHeightCategorical
                ? (heightRange?.options?.[heightByPropVal]?.height ?? '0')
                : getScaledValue(
                    parsedHeight.values,
                    parsedHeight.heights,
                    parseFloat(heightByPropVal),
                    heightRange?.gradient?.scale,
                    heightRange?.gradient?.scaleParams,
                    heightFallback
                  )
        }

        results.push({
          type: 'Feature',
          properties: {
            cave_obj: item,
            cave_name: JSON.stringify([item.type, id]),
            color: getColorString(rawColor),
            ...(rawHeight != null && { height: parseFloat(rawHeight) }),
            ...(rawSize != null && {
              size:
                type === 'node'
                  ? parseFloat(rawSize) / ICON_RESOLUTION
                  : parseFloat(rawSize),
            }),
            ...(type === 'node' && { icon: meta.legendObj.icon }),
            ...(type === 'arc' && {
              dash: meta.legendObj.lineStyle ?? 'solid',
            }),
          },
          geometry: geometryFunc(item),
        })
      }

      return results
    },
    MAX_MEMOIZED_CHARTS
  )

const isMapboxUrl = (url) =>
  typeof url === 'string' &&
  (url.startsWith('mapbox://') || url.includes('mapbox.com'))

export const isMapboxStyle = (mapStyle) => {
  // Check if it's a known Mapbox style endpoint
  if (typeof mapStyle === 'string') {
    return isMapboxUrl(mapStyle)
  }

  if (!mapStyle || typeof mapStyle !== 'object') return false

  const { glyphs, sprite, sources, metadata } = mapStyle
  if (isMapboxUrl(glyphs) || isMapboxUrl(sprite)) return true
  if (sources) {
    for (const source of Object.values(sources)) {
      if (isMapboxUrl(source.url)) return true
    }
  }
  if (metadata) {
    for (const key in metadata) {
      if (key.startsWith('mapbox:')) return true
    }
  }

  return false
}

export const normalizeFog = (fog) => {
  if (!fog || typeof fog !== 'object') return fog
  const normalized = { ...fog }
  if (fog['high-color'] === undefined) {
    if (fog.highColor !== undefined) normalized['high-color'] = fog.highColor
    else if (fog.high_color !== undefined)
      normalized['high-color'] = fog.high_color
  }
  if (fog['space-color'] === undefined) {
    if (fog.spaceColor !== undefined) normalized['space-color'] = fog.spaceColor
    else if (fog.space_color !== undefined)
      normalized['space-color'] = fog.space_color
  }
  if (fog['horizon-blend'] === undefined) {
    if (fog.horizonBlend !== undefined)
      normalized['horizon-blend'] = fog.horizonBlend
    else if (fog.horizon_blend !== undefined)
      normalized['horizon-blend'] = fog.horizon_blend
  }
  if (fog['star-intensity'] === undefined) {
    if (fog.starIntensity !== undefined)
      normalized['star-intensity'] = fog.starIntensity
    else if (fog.star_intensity !== undefined)
      normalized['star-intensity'] = fog.star_intensity
  }
  if (fog['vertical-range'] === undefined) {
    if (fog.verticalRange !== undefined)
      normalized['vertical-range'] = fog.verticalRange
    else if (fog.vertical_range !== undefined)
      normalized['vertical-range'] = fog.vertical_range
  }
  return normalized
}
