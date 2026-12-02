import {
  LineChart,
  BarChart,
  ScatterChart,
  TreemapChart,
  GraphChart,
  GaugeChart,
  BoxplotChart,
  HeatmapChart,
  SunburstChart,
  CustomChart,
} from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  TitleComponent,
  TransformComponent,
  LegendComponent,
  VisualMapContinuousComponent,
  VisualMapPiecewiseComponent,
  AriaComponent,
  DatasetComponent,
} from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as R from 'ramda'
import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

import ChartContext, { useValueDisplayName } from './ChartContext'
import ChartControls from './ChartControls'
import ChartTitle from './ChartTitle'
import FlexibleContainer from './FlexibleContainer'

import {
  findColoring,
  findSubgroupLabels,
  getChartItemColor,
  getYAxisLabelProps,
  getValueDisplayName,
  getYExtremes,
  getTintedItemStyle,
  CHART_FILL_ALPHA_HOVER,
  NumberFormat,
} from '../../../../utils'
import { markup, safeHtml } from '../../../../utils/html'

// Register the required components
echarts.use([
  AriaComponent,
  DatasetComponent,
  LegendComponent,
  TitleComponent,
  TransformComponent,
  TooltipComponent,
  GridComponent,
  BarChart,
  BoxplotChart,
  LineChart,
  GraphChart,
  CanvasRenderer,
  CustomChart,
  SunburstChart,
  TreemapChart,
  VisualMapPiecewiseComponent,
  VisualMapContinuousComponent,
  GaugeChart,
  HeatmapChart,
  ScatterChart,
])

// Shared grid line style so every axis with grid lines looks the same
const splitLine = {
  lineStyle: {
    type: [2, 5],
    dashOffset: 2,
    color: '#aaa',
    opacity: 0.7,
  },
}

const baseOptions = {
  hoverLayerThreshold: Infinity,
  backgroundColor: '#4a4a4a',
  grid: {
    top: 64,
    // right: 32,
    // bottom: 24,
    left: 96,
    // show: true,
  },
  xAxis: {
    type: 'category',
    nameLocation: 'middle',
    nameGap: 40,
    // nameMoveOverlap: false,
    nameTextStyle: {
      fontSize: 20,
    },
    axisLine: {
      fontSize: 17,
      show: true,
      lineStyle: {
        // color: '#fff',
        // opacity: 0.7,
      },
    },
    axisLabel: {
      // rotate: 45,
      interval: 0,
      hideOverlap: true,
    },
  },
  yAxis: {
    type: 'value',
    nameLocation: 'middle',
    nameTextStyle: {
      fontSize: 20,
    },
    axisLine: {
      show: true,
      lineStyle: {
        // color: '#fff',
        // opacity: 0.7,
      },
    },
    splitLine,
  },
  legend: {
    // We might deal better with legend overlapping in the future.
    // Keep track of:
    // - https://github.com/apache/echarts/pull/16825
    // - https://github.com/apache/echarts/issues/15654
    type: 'scroll',
    top: 24,
    // This stops the legend scrolling from being covered by the chart options
    padding: [5, 125, 5, 5],
  },
  tooltip: {
    trigger: 'axis',
    backgroundColor: '#4a4a4a',
    textStyle: {
      color: '#ffffff',
    },
    extraCssText:
      'width:fit-content; height:fit-content; white-space:pre-line; overflow: hidden;',
    confine: 'true',
  },
  textStyle: {
    // Not setting `fontFamily` to `'inherit'` here as
    // there seems to be a bug in echarts where a `fontSize`
    // value is enforced on the entire chart `canvas`
    fontFamily:
      '"-apple-system", BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", "Fira Sans", "Droid Sans", "Helvetica Neue", "sans-serif"',
    fontSize: 14,
  },
}

// Shows the display names of grouping level values (`valueNames`) on category
// axes and in the legend, leaving the underlying names untouched
const withValueNames = (valueNames, option) => {
  const format = getValueDisplayName(valueNames)
  const addFormatter = (path) =>
    R.when(
      R.both(
        R.pipe(R.path(R.dropLast(1, path)), R.is(Object)),
        R.pipe(R.path(path), R.isNil)
      ),
      R.assocPath(path, format)
    )
  return R.pipe(
    R.when(
      R.pathEq('category', ['xAxis', 'type']),
      addFormatter(['xAxis', 'axisLabel', 'formatter'])
    ),
    R.when(
      R.pathEq('category', ['yAxis', 'type']),
      addFormatter(['yAxis', 'axisLabel', 'formatter'])
    ),
    R.when(
      R.propSatisfies(R.is(Object), 'legend'),
      addFormatter(['legend', 'formatter'])
    )
  )(option)
}

// `options` can be a function of the `{ width, height }` of the chart, for the
// charts that lay out their own content (e.g., `GaugeChart`). `below` is
// content that is shown between the plot and the controls of the chart.
const FlexibleChart = memo(
  ({
    options,
    below,
    syncAxes,
    onSyncAxesChange,
    numBuckets,
    onNumBucketsChange,
    ...restProps
  }) => {
    const echartsRef = useRef(null)
    const {
      sortable,
      path,
      chartHoverOrder,
      xAxisOrder,
      valueNames,
      controlsVisible,
    } = useContext(ChartContext)

    const [size, setSize] = useState(null)
    const resolvedOptions =
      typeof options === 'function' ? options(size) : options

    const handleResize = useCallback(({ width, height }) => {
      setSize((prev) =>
        prev?.width === width && prev?.height === height
          ? prev
          : { width, height }
      )
      const chart = echartsRef.current?.getEchartsInstance?.()
      if (chart && typeof chart.resize === 'function') {
        chart.resize({ width, height })
      }
    }, [])

    const handleChartReady = useCallback(
      (chartInstance) => {
        if (chartInstance && typeof chartInstance.resize === 'function') {
          chartInstance.resize()
        }
        restProps.onChartReady?.(chartInstance)
      },
      [restProps]
    )

    useEffect(() => {
      const chart = echartsRef.current?.getEchartsInstance?.()
      if (chart && typeof chart.resize === 'function') {
        chart.resize()
      }
    })

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minHeight: 0,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          flex: '1 1 auto',
          backgroundColor: '#4a4a4a',
        }}
      >
        <ChartTitle />
        <FlexibleContainer onResize={handleResize}>
          <ReactEChartsCore
            ref={echartsRef}
            echarts={echarts}
            option={withValueNames(
              valueNames,
              R.mergeDeepRight(
                R.assocPath(['tooltip', 'order'], chartHoverOrder, baseOptions)
              )(resolvedOptions)
            )}
            notMerge
            theme="dark"
            {...restProps}
            onChartReady={handleChartReady}
          />
        </FlexibleContainer>
        {below}
        {controlsVisible && (
          <ChartControls
            {...{
              sortable,
              path,
              xAxisOrder,
              syncAxes,
              onSyncAxesChange,
              numBuckets,
              onNumBucketsChange,
            }}
          />
        )}
      </div>
    )
  }
)
FlexibleChart.displayName = 'FlexibleChart'

const EchartsPlot = ({
  data,
  xAxisTitle,
  yAxisTitle,
  numberFormat = {},
  chartType,
  stack = false,
  seriesObj = {},
  colors,
  distribution = false,
  showNA,
  numBuckets,
  onNumBucketsChange,
}) => {
  const { title, chartHoverOrder } = useContext(ChartContext)
  const getDisplayName = useValueDisplayName()

  if (R.isNil(data) || R.isEmpty(data)) return null

  const xLabels = R.pluck('name', data)

  const headData = R.head(data)
  const yValues =
    headData && R.has('children', headData)
      ? R.pluck('children', data)
      : R.pluck('value', data)

  const subGroupLabels = findSubgroupLabels(yValues)

  const baseObject = R.mergeRight(
    {
      type: chartType,
      smooth: true,
      emphasis: {
        focus: 'series',
      },
      ...(stack && { stack }),
    },
    seriesObj
  )

  const hasSubObjects =
    Array.isArray(yValues) &&
    yValues.length > 0 &&
    Array.isArray(yValues[0]) &&
    yValues[0].length > 0 &&
    typeof yValues[0][0] === 'object' &&
    yValues[0][0] !== null

  // Only true if using a line chart with 1 level of grouping
  const visualMap = chartType === 'line' && !hasSubObjects

  const color = R.map(
    (item) => findColoring(item, colors) ?? getChartItemColor(item)
  )(xLabels)

  const isBar = chartType === 'bar'

  const series = hasSubObjects
    ? R.pipe(
        R.addIndex(R.map)((d, idx) =>
          Array.isArray(d) ? R.map(R.assoc('index', idx))(d) : []
        ),
        R.flatten,
        R.filter((item) => item && item.name != null),
        R.collectBy(R.prop('name')),
        R.map((d) => {
          if (!d || d.length === 0) return null
          const headItem = R.head(d)
          const indices = R.pluck('index', d).filter(
            (i) => typeof i === 'number' && !isNaN(i)
          )
          const maxIdx = indices.length > 0 ? Math.max(...indices) : -1
          if (maxIdx < 0) return null
          const dataArr = new Array(maxIdx + 1)
          for (let i = 0; i < d.length; i++) {
            const item = d[i]
            if (item && item.index != null) {
              dataArr[item.index] = item.value?.[0]
            }
          }
          const seriesColor =
            findColoring(headItem?.name, colors) ??
            getChartItemColor(headItem?.name)
          return R.mergeRight(baseObject, {
            id: headItem?.id,
            name: headItem?.name,
            color: seriesColor,
            ...(isBar && {
              itemStyle: getTintedItemStyle(seriesColor),
              emphasis: {
                focus: 'series',
                itemStyle: getTintedItemStyle(
                  seriesColor,
                  CHART_FILL_ALPHA_HOVER
                ),
              },
            }),
            data: dataArr,
          })
        }),
        R.filter(Boolean),
        R.sortBy(({ name }) => R.indexOf(name, subGroupLabels))
      )(yValues)
    : [
        R.mergeDeepLeft(
          R.assoc(
            'data',
            R.pipe(
              R.unnest,
              visualMap ? R.addIndex(R.map)((a, b) => [b, a]) : R.identity,
              // Only the fill supports style callbacks in ECharts, so the
              // per-bar border color is set on each data item instead
              isBar
                ? R.addIndex(R.map)((value, idx) => ({
                    value,
                    itemStyle: getTintedItemStyle(color[idx]),
                    emphasis: {
                      itemStyle: getTintedItemStyle(
                        color[idx],
                        CHART_FILL_ALPHA_HOVER
                      ),
                    },
                  }))
                : R.identity
            )(yValues),
            baseObject
          ),
          {
            name: '',
            colorBy: 'data',
            color,
          }
        ),
      ]

  const [yMin, yMax] = getYExtremes(series)
  const maxVal = Math.max(Math.abs(yMin), Math.abs(yMax))
  const yAxisLabelProps = getYAxisLabelProps(numberFormat, maxVal)

  const lineMap = visualMap
    ? {
        visualMap: {
          type: 'piecewise',
          show: false,
          pieces: R.map((idx) => ({
            max: idx,
            min: idx - 1,
            color: color[idx],
          }))(R.range(0, R.length(xLabels))),
          dimension: 0,
        },
      }
    : {}

  const multiNumberFormat = R.pipe(
    R.values,
    R.propOr([], 0),
    R.type,
    R.equals('Object')
  )(numberFormat)

  const getChartValue = (value) => {
    if (Array.isArray(value)) {
      return visualMap || (value.length >= 2 && typeof value[0] === 'number')
        ? value[1]
        : value[0]
    }
    return value
  }

  const getNumberFormat = (labelKey, value, seriesName) =>
    NumberFormat.format(
      getChartValue(value),
      numberFormat?.[labelKey] ??
        numberFormat?.[seriesName] ??
        (multiNumberFormat
          ? R.is(Object, numberFormat)
            ? R.values(numberFormat)[0]
            : undefined
          : numberFormat) ??
        {}
    )

  const cleanSeriesName = (seriesName) =>
    seriesName == null || /^series\d+$/i.test(seriesName) ? '' : seriesName

  const renderSeriesTitle = (marker, seriesName, isSingle) => {
    const cleanName = isSingle ? '' : cleanSeriesName(seriesName)
    return cleanName
      ? markup`<div style="text-align: center; flex: 1 1 auto; margin-right: 32px">${safeHtml(marker)} ${getDisplayName(cleanName)}</div>`
      : markup`<div style="text-align: center; flex: 1 1 auto">${safeHtml(marker)}</div>`
  }

  const sortParams = (params) => {
    const handleByValue =
      chartHoverOrder === 'valueAsc' || chartHoverOrder === 'valueDesc'
        ? R.sortBy(({ value }) => getChartValue(value))(params)
        : params
    return chartHoverOrder === 'valueAsc' || chartHoverOrder === 'seriesAsc'
      ? handleByValue.reverse()
      : handleByValue
  }

  const options = {
    grid: {
      ...(distribution && { bottom: '80' }),
      // Without subgroups there is no legend above the plot, so keep it close
      // to the chart title instead of leaving the space the legend would use
      ...(title && !hasSubObjects && { top: 24 }),
    },
    xAxis: {
      name: xAxisTitle,
      data: xLabels,
    },
    yAxis: {
      name: `${yAxisTitle}${yAxisLabelProps.nameSuffix}`,
      axisLabel: {
        formatter: yAxisLabelProps.formatter,
      },
    },
    series,
    tooltip: {
      ...(multiNumberFormat
        ? {
            formatter: (params) => {
              const isSingle = params.length === 1
              return markup`<div style="margin-bottom: 3px"><strong>${getDisplayName(params[0].name)}</strong></div>
                ${(isSingle ? params : sortParams(params))
                  .map(({ marker, seriesId, seriesName, value }) =>
                    R.isNil(getChartValue(value)) && !showNA
                      ? false
                      : markup`<div style="display: flex">
                        ${renderSeriesTitle(marker, seriesName, isSingle)}
                        <div><strong>${getNumberFormat(seriesId, value, seriesName)}</strong></div>
                      </div>`
                  )
                  .filter(R.identity)}`.toString()
            },
          }
        : {
            formatter: (params) => {
              const isSingle = params.length === 1
              return markup`<div style="margin-bottom: 3px"><strong>${getDisplayName(params[0].name)}</strong></div>
                ${(isSingle ? params : sortParams(params))
                  .map(({ marker, seriesName, value }) =>
                    R.isNil(getChartValue(value)) && !showNA
                      ? false
                      : markup`<div style="display: flex">
                        ${renderSeriesTitle(marker, seriesName, isSingle)}
                        <div><strong>${NumberFormat.format(getChartValue(value), numberFormat ?? {})}</strong></div>
                      </div>`
                  )
                  .filter(R.identity)}`.toString()
            },
          }),
    },
    ...lineMap,
  }

  return (
    <FlexibleChart
      {...{
        options,
        numBuckets,
        onNumBucketsChange,
      }}
    />
  )
}

export default memo(EchartsPlot)
export { FlexibleChart, splitLine }
