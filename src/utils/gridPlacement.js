import * as R from 'ramda'

// Grid placement is resolved line by line: each axis has a start and an end
// line, and every source replaces only the lines it specifies. The result is
// emitted as longhands only, so the declaration order of the styles that
// reach the grid child no longer matters.

const axes = {
  column: {
    shorthand: 'gridColumn',
    start: 'gridColumnStart',
    end: 'gridColumnEnd',
  },
  row: { shorthand: 'gridRow', start: 'gridRowStart', end: 'gridRowEnd' },
}

export const GRID_PLACEMENT_KEYS = [
  'gridArea',
  'gridColumn',
  'gridColumnStart',
  'gridColumnEnd',
  'gridRow',
  'gridRowStart',
  'gridRowEnd',
]

const isUnset = (value) => value == null || value === ''

const splitLines = (value) =>
  String(value)
    .split('/')
    .map((line) => line.trim())

const isSpan = (line) => /(^|\s)span(\s|$)/.test(line)

// A named line or area, e.g. `kpi` (CSS keywords are not names)
const isName = (line) =>
  /^-?[A-Za-z_][\w-]*$/.test(line) && !['auto', 'span'].includes(line)

// `gridColumn`/`gridRow`. A single value specifies only the lines it
// clearly means, so it can combine with other sources:
// - a bare span (`"span 2"`) is the end line, and keeps the start;
// - a name (`"kpi"`) is both lines, as in CSS;
// - anything else (`"2"`, `"auto"`) is the start line, and keeps the end.
const parseAxisShorthand = (value) => {
  const lines = splitLines(value)
  if (lines.length === 2) return { start: lines[0], end: lines[1] }
  if (lines.length !== 1 || lines[0] === '') return {}
  const [line] = lines
  if (isSpan(line)) return { end: line }
  if (isName(line)) return { start: line, end: line }
  return { start: line }
}

// `gridArea` specifies all four lines, completing omitted ones as CSS does:
// a name repeats, anything else becomes `auto`
const parseArea = (value) => {
  const lines = splitLines(value)
  if (lines.length > 4 || lines.includes('')) return null
  const [rowStart, colStart = isName(rowStart) ? rowStart : 'auto'] = lines
  const rowEnd = lines[2] ?? (isName(rowStart) ? rowStart : 'auto')
  const colEnd = lines[3] ?? (isName(colStart) ? colStart : 'auto')
  return {
    row: { start: rowStart, end: rowEnd },
    column: { start: colStart, end: colEnd },
  }
}

const withoutUnset = R.reject(isUnset)

// The most lines each placement property can hold
const maxLines = { gridArea: 4, gridColumn: 2, gridRow: 2 }

// A placement value browsers would ignore: too many lines, or an empty one
const isMalformed = (key, value) => {
  const lines = splitLines(value)
  return lines.length > (maxLines[key] ?? 1) || lines.includes('')
}

// The lines a style specifies. Within one style, the more specific property
// wins regardless of key order: `gridArea` < `gridColumn`/`gridRow` <
// longhands. Malformed values specify nothing, as browsers ignore them.
export const getStyleLines = (style) => {
  const lines = { column: {}, row: {} }
  if (style == null) return lines
  // A placement value, or `undefined` when it is unset or malformed
  const get = (key) =>
    isUnset(style[key]) || isMalformed(key, style[key]) ? undefined : style[key]
  const area = get('gridArea') == null ? null : parseArea(get('gridArea'))
  for (const [axis, keys] of Object.entries(axes)) {
    const shorthand = get(keys.shorthand)
    lines[axis] = {
      ...area?.[axis],
      ...(shorthand == null ? {} : parseAxisShorthand(shorthand)),
      ...withoutUnset({ start: get(keys.start), end: get(keys.end) }),
    }
  }
  return lines
}

// The end line of a `columnSpan`/`rowSpan` key. Values other than positive
// integers specify nothing.
const getSpanLine = (span) =>
  Number.isInteger(span) && span > 0 ? `span ${span}` : undefined

// Resolves the placement of a grid child. Sources, from lowest to highest
// priority:
// 1. `propLevelStyle`: the style of the prop itself (`items[id]`);
// 2. the layout keys `column`/`row` (start lines) and `columnSpan`/`rowSpan`
//    (end lines);
// 3. `style`: the style of the layout item or grid.
// Returns the four longhands that end up specified.
export const getGridPlacement = ({
  column,
  row,
  columnSpan,
  rowSpan,
  style,
  propLevelStyle,
}) => {
  const keyLines = {
    column: withoutUnset({ start: column, end: getSpanLine(columnSpan) }),
    row: withoutUnset({ start: row, end: getSpanLine(rowSpan) }),
  }
  const propLevelLines = getStyleLines(propLevelStyle)
  const styleLines = getStyleLines(style)
  return R.pipe(
    R.toPairs,
    R.chain(([axis, keys]) => {
      const lines = {
        ...propLevelLines[axis],
        ...keyLines[axis],
        ...styleLines[axis],
      }
      return [
        [keys.start, lines.start],
        [keys.end, lines.end],
      ]
    }),
    R.fromPairs,
    withoutUnset
  )(axes)
}

// Removes the placement keys from a style, so that they cannot override the
// resolved placement
export const omitGridPlacement = (style) =>
  style == null ? style : R.omit(GRID_PLACEMENT_KEYS, style)

// A positive line number, or `null` for anything else (`auto`, names,
// negative lines)
const toLineNumber = (line) => {
  if (isUnset(line)) return null
  const number = Number(line)
  return Number.isInteger(number) && number > 0 ? number : null
}

// The size of a `span N` line, or `null` for anything else (including named
// spans, e.g. `span kpi`)
const toSpanSize = (line) => {
  if (isUnset(line)) return null
  const match = /^(?:span\s+(\d+)|(\d+)\s+span)$/.exec(String(line).trim())
  const size = match && Number(match[1] ?? match[2])
  return size > 0 ? size : null
}

// The tracks a resolved placement occupies on one axis:
// - `last`: the last track, when the placement fixes it (`0` otherwise);
// - `size`: the number of tracks it spans.
// Lines that cannot be resolved statically (names, negative lines) count as
// a single, auto-placed track.
export const getTrackExtent = (placement, axis) => {
  const keys = axes[axis]
  const startLine = placement[keys.start]
  const endLine = placement[keys.end]
  const start = toLineNumber(startLine)
  const end = toLineNumber(endLine)
  const span = toSpanSize(endLine) ?? toSpanSize(startLine)
  if (start != null) {
    const size = span ?? (end > start ? end - start : 1)
    return { last: start + size - 1, size }
  }
  if (end != null) {
    const size = Math.min(span ?? 1, end - 1)
    return end > 1 ? { last: end - 1, size } : { last: 0, size: 1 }
  }
  return { last: 0, size: span ?? 1 }
}

const describeValue = ([key, value]) => `${key}: ${JSON.stringify(value)}`

// The placement values the resolver ignores: span keys that are not positive
// integers, and malformed style values
export const getIgnoredPlacement = ({ columnSpan, rowSpan, style } = {}) => [
  ...Object.entries({ columnSpan, rowSpan }).filter(
    ([, span]) => span != null && getSpanLine(span) == null
  ),
  ...(style == null
    ? []
    : GRID_PLACEMENT_KEYS.filter(
        (key) => !isUnset(style[key]) && isMalformed(key, style[key])
      ).map((key) => [key, style[key]])),
]

// Whether a style sets any grid placement
export const hasGridPlacement = (style) =>
  style != null && GRID_PLACEMENT_KEYS.some((key) => !isUnset(style[key]))

const warnedPlacement = new Set()

// How warnings name a layout. The root grid of a pane or modal has no id.
const describeLayout = (id) =>
  id == null ? 'The root layout' : `Layout "${id}"`

const warnOnce = (message) => {
  if (warnedPlacement.has(message)) return
  warnedPlacement.add(message)
  console.warn(message)
}

/**
 * Warns (in development, once per message) about grid placement the
 * renderer ignores for the layout item or grid `id`:
 * - invalid span keys and malformed values in `style`/`propLevelStyle`;
 * - placement in `inertStyles`, the styles of an element that is not the
 *   grid child (e.g. `propStyle` when the prop has a container), keyed by
 *   the name to show for each.
 */
export const warnIfPlacementIgnored = (
  id,
  { columnSpan, rowSpan, style, propLevelStyle, inertStyles = {} }
) => {
  if (!import.meta.env.DEV) return
  const ignored = [
    ...getIgnoredPlacement({ columnSpan, rowSpan, style }),
    ...getIgnoredPlacement({ style: propLevelStyle }),
  ]
  if (ignored.length > 0)
    warnOnce(
      `${describeLayout(id)} has invalid grid placement, which is ignored: ` +
        `${ignored.map(describeValue).join(', ')}. \`columnSpan\`/\`rowSpan\` ` +
        'must be positive integers, and grid lines are separated by at most ' +
        'one `/` (three in `gridArea`).'
    )
  for (const [name, inertStyle] of Object.entries(inertStyles))
    if (hasGridPlacement(inertStyle))
      warnOnce(
        `${describeLayout(id)} sets grid placement in ${name}, which has no ` +
          'effect: the prop has a container, and the container is the grid ' +
          'child. Use the `column`/`row`/`columnSpan`/`rowSpan` keys or ' +
          '`containerStyle` instead.'
      )
}

const axisNames = {
  column: { one: 'column', many: 'columns', key: 'numColumns' },
  row: { one: 'row', many: 'rows', key: 'numRows' },
}

/**
 * Warns (in development, once per message) when the children of the grid
 * `id` need more tracks than it declares. Browsers add the missing tracks as
 * implicit ones, sized to their content, which breaks the intended layout.
 * `tracks` holds the declared track count per axis, and `extents` the
 * `getTrackExtent` of each child per axis.
 */
export const warnIfPlacementOverflows = (id, { tracks, extents }) => {
  if (!import.meta.env.DEV) return
  for (const [axis, names] of Object.entries(axisNames)) {
    const needed = extents.reduce(
      (max, extent) => Math.max(max, extent[axis].last, extent[axis].size),
      0
    )
    const declared = tracks[axis]
    if (needed <= declared) continue
    const hint =
      declared === 1 && axis === 'column'
        ? ' (panes and modals use `numColumns: 1` when it is not set)'
        : ''
    warnOnce(
      `${describeLayout(id)} declares ${declared} ` +
        `${declared === 1 ? names.one : names.many}, but its children need ` +
        `${needed}. The extra ${names.many} are added as implicit tracks, ` +
        `sized to their content. Set \`${names.key}\` to ${needed} or ` +
        `\`"auto"\`${hint}.`
    )
  }
}
