import { Box, Grid, Typography, useMediaQuery } from '@mui/material'
import * as R from 'ramda'
import { memo, Fragment } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import ChartDropdownWrapper from './ChartDropdownWrapper'
import ChartTypeSelector from './ChartTypeSelector'

import { mutateLocal } from '../../../data/local'
import {
  selectSync,
  selectCurrentPage,
  selectAllowedStats,
  selectChartById,
  selectChartStats,
  selectChartStatsNames,
  selectMergedStatGroupings,
  selectGroupedOutputsData,
} from '../../../data/selectors'
import { SORTABLE_CHART_TYPES } from '../../../utils/constants'
import {
  chartAggrFunc,
  chartOption,
  chartMaxGrouping,
  chartStatUses,
  chartVariant,
  distributionTypes,
  distributionYAxes,
} from '../../../utils/enums'
import { useChartRichText } from '../../../utils/hooks'
import { getMixedChartType } from '../../../utils/mixedChartTypes'

import { Select, SelectAccordion, SelectAccordionList } from '../../compound'

import {
  withIndex,
  getCategoryItems,
  getLabelFn,
  getGroupLabelFn,
  getSubLabelFn,
  includesPath,
  mapIndexed,
  forceArray,
  capitalize,
} from '../../../utils'

const styles = {
  content: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
    overflow: 'auto',
  },
  row: {
    width: '100%',
    display: 'flex',
    flexDirection: 'row',
    gap: 1,
    marginBottom: 0.5,
  },
  field: {
    padding: 1,
    display: 'flex',
    flexDirection: 'row',
    flexGrow: 1,
    gap: 2,
  },
  item: {
    height: '55px',
  },
}

const CHART_OPTIONS = [
  chartOption.BAR,
  chartOption.STACKED_BAR,
  chartOption.LINE,
  chartOption.CUMULATIVE_LINE,
  chartOption.AREA,
  chartOption.STACKED_AREA,
  chartOption.WATERFALL,
  chartOption.STACKED_WATERFALL,
  chartOption.BOX_PLOT,
  chartOption.TABLE,
  chartOption.SUNBURST,
  chartOption.TREEMAP,
  chartOption.GAUGE,
  chartOption.HEATMAP,
  chartOption.SCATTER,
  chartOption.DISTRIBUTION,
  chartOption.MIXED,
]

const DISTRIBUTION_TYPES = [
  {
    label: 'PDF',
    value: distributionTypes.PDF,
  },
  {
    label: 'CDF',
    value: distributionTypes.CDF,
  },
]

const DISTRIBUTION_Y_AXIS = [
  {
    label: 'Density',
    value: distributionYAxes.DENSITY,
    iconName: 'md/MdPercent',
  },
  {
    label: 'Counts',
    value: distributionYAxes.COUNTS,
    iconName: 'md/MdNumbers',
  },
]

const DISTRIBUTION_VARIANTS = [chartOption.BAR, chartOption.LINE]

const MIXED_VARIANTS = [
  chartOption.BAR,
  chartOption.LINE,
  chartOption.CUMULATIVE_LINE,
]

const HeaderGrid = ({ text }) => (
  <Grid size={1}>
    <Box
      sx={{
        p: 1,
        bgcolor: 'action.hover',
        borderRadius: 1,
      }}
    >
      <Typography
        variant="subtitle2"
        sx={{
          fontWeight: 600,
          color: 'text.primary',
        }}
      >
        {text}
      </Typography>
    </Box>
  </Grid>
)

const GroupedOutputsToolbar = ({ index }) => {
  const dispatch = useDispatch()

  const categories = useSelector(selectMergedStatGroupings)
  const allowedStats = useSelector(selectAllowedStats)
  const chartStats = useSelector(selectChartStats)
  const groupedOutputs = useSelector(selectGroupedOutputsData)
  const statNamesByDataset = useSelector(selectChartStatsNames)
  const currentPage = useSelector(selectCurrentPage)
  const chartObj = useSelector((state) => selectChartById(state, index))
  const sync = useSelector(selectSync)
  const { getStatRichText, getGroupingRichText } = useChartRichText()
  const isMobile = useMediaQuery('(max-width: 768px)')

  const selectedChartType = chartObj.chartType || chartVariant.BAR

  const path = ['pages', 'data', currentPage, 'charts', index]
  if (!chartObj) return null

  const distributionType = R.propOr(
    distributionTypes.PDF,
    'distributionType',
    chartObj
  )
  const distributionYAxis = R.propOr(
    distributionYAxes.COUNTS,
    'distributionYAxis',
    chartObj
  )
  const distributionVariant = R.propOr('bar', 'distributionVariant', chartObj)
  const statNames = R.propOr([], chartObj.dataset, statNamesByDataset)
  const currentStats = R.propOr([], 'stats', chartObj)
  const currentStatIds = R.pluck('statId', currentStats)
  const unusedOptions = R.filter(
    (option) => !currentStatIds.includes(option),
    statNames
  )
  // Show an extra dropdown only if there are unused options
  const statsToShow = [
    ...currentStatIds,
    ...(unusedOptions.length > 0 ? [null] : []),
  ]
  const showFull =
    R.has(chartObj.chartType, chartStatUses) &&
    !R.isEmpty(chartStatUses[chartObj.chartType])
      ? R.length(currentStats) >= 2
      : !R.isEmpty(currentStats)

  const getGroupsById = (groupedOutputDataId) =>
    R.pipe(R.path([groupedOutputDataId, 'groupLists']), R.keys)(groupedOutputs)

  // Determine which groups can be selected based on the chosen stat(s)
  const groupByOptions = R.pipe(
    R.prop('dataset'),
    forceArray,
    R.chain(getGroupsById),
    R.uniq
  )(chartObj)

  const groupableCategories = R.isNil(groupByOptions)
    ? categories
    : R.pick(groupByOptions, categories)

  const sortedLevelsByCategory = R.mapObjIndexed(
    getCategoryItems,
    groupableCategories
  )
  const itemGroups = R.pipe(
    R.pick(R.keys(sortedLevelsByCategory)), // Drop any category not included in `levels`
    withIndex,
    R.project(['id', 'grouping', 'layoutDirection']),
    R.map((item) => R.assoc('subItems', sortedLevelsByCategory[item.id])(item)),
    R.groupBy(R.prop('grouping'))
  )(categories)

  const updateChartObj = (newObj) => {
    dispatch(
      mutateLocal({
        path,
        sync: !includesPath(R.values(sync), path),
        value: newObj,
      })
    )
  }

  const isStatRich = (stat) => getStatRichText(chartObj.dataset, stat)

  const getStatName = (stat) =>
    getGroupLabelFn(allowedStats, [chartObj.dataset, stat])

  const getStatHelp = (stat) => allowedStats?.[chartObj.dataset]?.[stat]?.help

  const removeExtraLevels = (obj) => {
    if (!R.has(obj.chartType, chartMaxGrouping)) return obj

    const maxGrouping = chartMaxGrouping[obj.chartType]

    return R.pipe(
      R.assoc('groupingId', R.slice(0, maxGrouping, obj.groupingId || [])),
      R.assoc('groupingLevel', R.slice(0, maxGrouping, obj.groupingLevel || []))
    )(obj)
  }

  const handleDeleteStatistic = (index) => {
    const newStats = R.remove(index, 1, currentStats)
    updateChartObj(R.assoc('stats', newStats, chartObj))
  }

  const handleAddGroup = () => {
    updateChartObj(
      R.evolve(
        {
          groupingId: R.append(null),
          groupingLevel: R.append(null),
        },
        chartObj
      )
    )
  }

  const handleDeleteGroupFn = (n = 0) => {
    updateChartObj(
      R.pipe(
        R.dissocPath(['groupingId', n]),
        R.dissocPath(['groupingLevel', n])
      )(chartObj)
    )
  }

  const handleChangeGroupIndexFn = (prevN, n) => {
    const [grouping, level] = getGroupValues(prevN)
    const [grouping2, level2] = getGroupValues(n)

    updateChartObj(
      R.pipe(
        R.assocPath(['groupingId', prevN], grouping2),
        R.assocPath(['groupingLevel', prevN], level2),
        R.assocPath(['groupingId', n], grouping),
        R.assocPath(['groupingLevel', n], level)
      )(chartObj)
    )
  }

  const handleSelectGroupFn =
    (n = 0) =>
    (item, subItem) => {
      updateChartObj(
        R.pipe(
          R.assocPath(['groupingId', n], item),
          R.assocPath(['groupingLevel', n], subItem)
        )(chartObj)
      )
    }

  const getGroupValues = (n = 0) =>
    R.pipe(
      R.props(['groupingId', 'groupingLevel']),
      R.pluck(n),
      R.when(R.any(R.isNil), R.always(''))
    )(chartObj)

  const handleSelectChart = (value) => {
    if (value === selectedChartType) return

    const statUsesChanged =
      chartStatUses[chartObj.chartType] !== chartStatUses[value]

    updateChartObj(
      R.pipe(
        R.assoc('chartType', value),
        // The order of the x-axis can only be changed with `Sort By`
        R.unless(
          R.always(SORTABLE_CHART_TYPES.includes(value)),
          R.dissoc('xAxisOrder')
        ),
        R.when(R.always(statUsesChanged), R.dissoc('stats')),
        removeExtraLevels
      )(chartObj)
    )
  }

  const handleSelectDistributionType = (value) => {
    updateChartObj(R.assoc('distributionType', value, chartObj))
  }

  const handleSelectYAxis = (value) => {
    updateChartObj(R.assoc('distributionYAxis', value, chartObj))
  }

  const handleSelectDistributionVariant = (value) => {
    updateChartObj(R.assoc('distributionVariant', value, chartObj))
  }

  const handleSelectMixedChartType = (side) => (value) => {
    updateChartObj(
      R.pipe(
        R.assocPath(['chartOptions', `${side}ChartType`], value),
        // Replaces the option of charts edited before
        R.dissoc(`${side}Variant`)
      )(chartObj)
    )
  }

  const handleChangeDataset = (value) => {
    updateChartObj(
      R.pipe(
        R.assoc('dataset', value),
        R.dissoc('stats'),
        R.assoc('groupingId', []),
        R.assoc('groupingLevel', [])
      )(chartObj)
    )
  }

  const DistributionTypeSelector = (
    <Select
      sx={{ height: '100%' }}
      label="Type"
      labelId="distribution-type-label"
      value={distributionType}
      optionsList={DISTRIBUTION_TYPES}
      onSelect={handleSelectDistributionType}
    />
  )

  const DistributionYAxisSelector = (
    <Select
      sx={{ height: '100%' }}
      label="Y Axis"
      labelId="distribution-y-axis-label"
      value={distributionYAxis}
      optionsList={DISTRIBUTION_Y_AXIS}
      onSelect={handleSelectYAxis}
    />
  )

  const DatasetSelector = (
    <Select
      id="dataset"
      labelId="dataset-label"
      label="Dataset"
      value={R.propOr(' ', 'dataset', chartObj)}
      optionsList={R.keys(chartStats)}
      getLabel={getLabelFn(chartStats)}
      onSelect={handleChangeDataset}
    />
  )

  const isDatasetNotSelected = !R.has('dataset', chartObj)

  const SingleStatisticSelector = (
    <Select
      fullWidth
      sx={styles.item}
      disabled={isDatasetNotSelected}
      value={R.pathOr(' ', ['stats', 0, 'statId'], chartObj)}
      optionsList={statNames}
      getLabel={getStatName}
      richText={isStatRich}
      getHelp={getStatHelp}
      onSelect={(value) => {
        updateChartObj(
          R.assoc(
            'stats',
            [{ statId: value, aggregationType: 'sum' }],
            chartObj
          )
        )
      }}
    />
  )

  const MultiStatisticSelector = mapIndexed(
    (label, index) => {
      const value = R.pathOr(' ', ['stats', index, 'statId'], chartObj)
      const labelId = `multi-stat-${index}-label`

      return (
        <Select
          key={labelId}
          fullWidth
          label={label}
          labelId={labelId}
          disabled={isDatasetNotSelected}
          value={value}
          optionsList={statNames}
          getLabel={getStatName}
          richText={isStatRich}
          getHelp={getStatHelp}
          onSelect={(newVal) => {
            if (R.equals(value, newVal)) {
              handleDeleteStatistic(index)
            } else {
              updateChartObj(
                R.assocPath(
                  ['stats', index],
                  {
                    statId: newVal,
                    aggregationType: 'sum',
                  },
                  chartObj
                )
              )
            }
          }}
        />
      )
    },
    R.propOr([], chartObj.chartType, chartStatUses)
  )

  const TableStatisticSelector = mapIndexed(
    (statId, index) => (
      <Select
        fullWidth
        disabled={isDatasetNotSelected}
        getLabel={getStatName}
        richText={isStatRich}
        getHelp={getStatHelp}
        value={statId || ' '}
        optionsList={statId ? statNames : unusedOptions}
        onSelect={(value) => {
          if (R.equals(value, statId)) {
            handleDeleteStatistic(index)
            return
          }

          const defaultStatData = {
            statId: value,
            aggregationType: 'sum',
          }

          const existingIndex = currentStats.findIndex(
            (stat) => stat.statId === value
          )

          // If selecting a stat that's already in use, swap them
          if (existingIndex !== -1 && statId !== null) {
            const newStats = [...currentStats]
            const currentStatData = { statId, aggregationType: 'sum' }
            newStats[existingIndex] = currentStatData
            newStats[index] = defaultStatData
            updateChartObj(R.assoc('stats', newStats, chartObj))
          } else {
            // Otherwise select unused value
            const newStats =
              statId === null
                ? [...currentStats, defaultStatData]
                : R.update(index, defaultStatData, currentStats)
            updateChartObj(R.assoc('stats', newStats, chartObj))
          }
        }}
      />
    ),
    statsToShow
  )

  const StatSelectors = R.flatten([
    R.has(chartObj.chartType, chartStatUses)
      ? R.length(chartStatUses[chartObj.chartType]) !== 0
        ? MultiStatisticSelector
        : TableStatisticSelector
      : SingleStatisticSelector,
  ])

  const isBoxPlotSelected = chartObj.chartType === chartVariant.BOX_PLOT

  const AggregationSelector = mapIndexed(
    (_, index) => (
      <Select
        key={index}
        fullWidth
        disabled={isBoxPlotSelected}
        sx={styles.item}
        getLabel={(item) => capitalize(item)}
        value={R.pathOr('', ['stats', index, 'aggregationType'], chartObj)}
        optionsList={R.values(chartAggrFunc)}
        onSelect={(value) =>
          updateChartObj(
            R.pipe(
              R.assocPath(['stats', index, 'aggregationType'], value),
              R.dissocPath(['stats', index, 'statIdDivisor']),
              R.dissocPath(['stats', index, 'aggregationGroupingId']),
              R.dissocPath(['stats', index, 'aggregationGroupingLevel'])
            )(chartObj)
          )
        }
      />
    ),
    R.propOr([], 'stats', chartObj)
  )

  const AggregationBySelector = mapIndexed(
    (_, index) => {
      const statAggregation = R.pathOr(
        '',
        ['stats', index, 'aggregationType'],
        chartObj
      )

      if (statAggregation === chartAggrFunc.SUM) {
        return null
      }

      const statName = getGroupLabelFn(chartStats, [
        chartObj.dataset,
        R.pathOr('', ['stats', index, 'statId'], chartObj),
      ])

      return statAggregation === chartAggrFunc.DIVISOR ? (
        <Select
          key={index}
          fullWidth
          sx={styles.item}
          disabled={isDatasetNotSelected}
          id={`divide-${statName}`}
          value={R.pathOr(' ', ['stats', index, 'statIdDivisor'], chartObj)}
          optionsList={statNames}
          getLabel={getStatName}
          richText={isStatRich}
          getHelp={getStatHelp}
          onSelect={(value) =>
            updateChartObj(
              R.assocPath(['stats', index, 'statIdDivisor'], value, chartObj)
            )
          }
        />
      ) : (
        <SelectAccordion
          key={index}
          fullWidth
          sx={styles.item}
          itemGroups={itemGroups}
          values={[
            R.pathOr('', ['stats', index, 'aggregationGroupingId'], chartObj),
            R.pathOr(
              '',
              ['stats', index, 'aggregationGroupingLevel'],
              chartObj
            ),
          ]}
          getLabel={getLabelFn(categories)}
          getSubLabel={getSubLabelFn(categories)}
          richText={getGroupingRichText}
          onSelect={(item, value) =>
            updateChartObj(
              R.pipe(
                R.assocPath(['stats', index, 'aggregationGroupingId'], item),
                R.assocPath(['stats', index, 'aggregationGroupingLevel'], value)
              )(chartObj)
            )
          }
        />
      )
    },
    R.propOr([], 'stats', chartObj)
  )

  const DistributionVariantSelector = [
    showFull && (
      <Select
        fullWidth
        sx={styles.item}
        value={distributionVariant}
        optionsList={DISTRIBUTION_VARIANTS}
        onSelect={handleSelectDistributionVariant}
      />
    ),
  ]

  const MixedVariantSelector = mapIndexed(
    (variant, index) =>
      R.hasPath(['stats', index], chartObj) && (
        <Select
          key={variant}
          fullWidth
          sx={styles.item}
          value={getMixedChartType(chartObj, variant)}
          optionsList={MIXED_VARIANTS}
          onSelect={handleSelectMixedChartType(variant)}
        />
      ),
    ['left', 'right']
  )

  const VariantSelector =
    chartObj.chartType === chartVariant.DISTRIBUTION
      ? DistributionVariantSelector
      : chartObj.chartType === chartVariant.MIXED
        ? MixedVariantSelector
        : null

  return (
    <Box sx={styles.content}>
      {isMobile ? (
        <Box sx={styles.row}>
          <ChartDropdownWrapper sx={styles.field}>
            <Select
              labelId="chart-type-label"
              label="Chart Type"
              value={selectedChartType}
              onSelect={handleSelectChart}
              optionsList={CHART_OPTIONS}
            />
          </ChartDropdownWrapper>
        </Box>
      ) : (
        <ChartTypeSelector
          value={chartObj.chartType}
          onChange={handleSelectChart}
          chartOptions={CHART_OPTIONS}
        />
      )}

      <Box sx={styles.row}>
        <ChartDropdownWrapper sx={styles.field}>
          {DatasetSelector}
        </ChartDropdownWrapper>
      </Box>

      <ChartDropdownWrapper
        sx={[styles.field, { flexDirection: 'column', flexGrow: 0, gap: 1 }]}
      >
        <Grid
          container
          spacing={1}
          sx={{ width: '100%' }}
          columns={VariantSelector ? 4 : 3}
        >
          <HeaderGrid text="Statistic" />
          {VariantSelector && <HeaderGrid text="Chart Type" />}
          <HeaderGrid text="Aggregation" />
          <HeaderGrid text="Aggregate By" />
          {mapIndexed((statSelector, index) => {
            return (
              <Fragment key={index}>
                <Grid size={1}>{statSelector}</Grid>
                {VariantSelector && (
                  <Grid size={1}>{R.prop(index, VariantSelector)}</Grid>
                )}
                <Grid size={1}>{R.prop(index, AggregationSelector)}</Grid>
                <Grid size={1}>{R.prop(index, AggregationBySelector)}</Grid>
              </Fragment>
            )
          }, StatSelectors)}
        </Grid>
      </ChartDropdownWrapper>

      {showFull && chartObj.chartType === chartVariant.DISTRIBUTION && (
        <Box sx={styles.row}>
          <ChartDropdownWrapper sx={styles.field}>
            {DistributionTypeSelector}
          </ChartDropdownWrapper>
          <ChartDropdownWrapper sx={styles.field}>
            {DistributionYAxisSelector}
          </ChartDropdownWrapper>
        </Box>
      )}

      <Box sx={styles.row}>
        <ChartDropdownWrapper sx={styles.field}>
          <SelectAccordionList
            disabled={!showFull || isDatasetNotSelected}
            itemGroups={itemGroups}
            values={R.pipe(
              R.props(['groupingId', 'groupingLevel']),
              R.map(R.defaultTo('')),
              R.apply(R.zip)
            )(chartObj)}
            label="Group By"
            maxGrouping={chartMaxGrouping[chartObj.chartType]}
            getLabel={getLabelFn(categories)}
            getSubLabel={getSubLabelFn(categories)}
            richText={getGroupingRichText}
            onAddGroup={handleAddGroup}
            onChangeGroupIndex={handleChangeGroupIndexFn}
            onDeleteGroup={handleDeleteGroupFn}
            onSelectGroup={handleSelectGroupFn}
          />
        </ChartDropdownWrapper>
      </Box>
    </Box>
  )
}

export default memo(GroupedOutputsToolbar)
