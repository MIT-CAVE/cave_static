import {
  Autocomplete,
  Box,
  Grid,
  IconButton,
  Checkbox,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material'
import * as R from 'ramda'
import { memo, useMemo } from 'react'
import { MdCheckBox, MdCheckBoxOutlineBlank, MdRefresh } from 'react-icons/md'
import { useDispatch, useSelector } from 'react-redux'

import ChartDropdownWrapper from './ChartDropdownWrapper'
import ChartTypeSelector from './ChartTypeSelector'

import { sendCommand } from '../../../data/data'
import { mutateLocal } from '../../../data/local'
import {
  selectAssociatedData,
  selectSync,
  selectChartById,
  selectCurrentPage,
  selectMergedGlobalOutputs,
  selectRichTextDefault,
} from '../../../data/selectors'
import { SORTABLE_CHART_TYPES } from '../../../utils/constants'
import { chartOption, chartVariant } from '../../../utils/enums'
import { labelText, resolveRichText } from '../../../utils/richText'

import { FetchedIcon, RichLabel, Select } from '../../compound'

import { withIndex, includesPath, addValuesToProps } from '../../../utils'

const styles = {
  content: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 1,
    overflow: 'auto',
  },
  sessions: {
    padding: 2,
    width: '100%',
    mx: 0,
    // minHeight: 100,
  },
  refresh: {
    minWidth: 0,
    borderRadius: 1,
    height: '100%',
    width: '64px',
    border: '1px solid rgb(255 255 255 / .12)',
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
}

const CHART_OPTIONS = [
  chartOption.BAR,
  chartOption.LINE,
  chartOption.TABLE,
  chartOption.OVERVIEW,
]

const GlobalOutputsToolbar = ({ index }) => {
  const globalOutputs = useSelector(selectAssociatedData)
  const currentPage = useSelector(selectCurrentPage)
  const items = useSelector(selectMergedGlobalOutputs)
  const richTextDefault = useSelector(selectRichTextDefault)
  const props = addValuesToProps(
    R.map(R.assoc('enabled', false))(R.propOr({}, 'props', items)),
    R.propOr({}, 'values', items)
  )
  const sync = useSelector(selectSync)
  const chartObj = useSelector((state) => selectChartById(state, index))
  const dispatch = useDispatch()
  const isMobile = useMediaQuery('(max-width: 768px)')

  const selectedChartType = chartObj.chartType || chartVariant.BAR

  const path = useMemo(
    () => ['pages', 'data', currentPage, 'charts', index],
    [currentPage, index]
  )

  if (!chartObj) return null

  const handleSelectChart = (value) => {
    if (value === selectedChartType) return

    dispatch(
      mutateLocal({
        path,
        sync: !includesPath(R.values(sync), path),
        value: R.pipe(
          R.assoc('chartType', value),
          // The order of the x-axis can only be changed with `Sort By`
          R.unless(
            R.always(SORTABLE_CHART_TYPES.includes(value)),
            R.dissoc('xAxisOrder')
          )
        )(chartObj),
      })
    )
  }

  // The names follow the cascade: prop > global outputs > app default
  const isOutputRich = (id) =>
    resolveRichText(props[id]?.richText, items?.richText, richTextDefault) ===
    true

  const globalOutputsOptions = R.pipe(
    R.reject(R.pipe(R.prop('value'), R.isNil)),
    withIndex,
    R.project(['id', 'name', 'icon']),
    R.map(R.renameKeys({ id: 'value', name: 'label', icon: 'iconName' }))
  )(props)
  const getOutputLabel = (option) =>
    R.find(({ value }) => value === option)(globalOutputsOptions)?.label

  const refreshButton = (
    <IconButton
      sx={styles.refresh}
      variant="outlined"
      color="greyscale"
      onClick={() => {
        dispatch(
          sendCommand({
            command: 'get_associated_session_data',
            data: {
              data_names: ['globalOutputs'],
            },
          })
        )
      }}
    >
      <MdRefresh size={32} />
    </IconButton>
  )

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
          {refreshButton}
        </Box>
      ) : (
        <ChartTypeSelector
          value={chartObj.chartType}
          onChange={handleSelectChart}
          chartOptions={CHART_OPTIONS}
          extraOptions={
            <Grid
              size="grow"
              sx={{ height: '100%', display: 'flex', justifyContent: 'end' }}
            >
              {refreshButton}
            </Grid>
          }
        />
      )}

      {chartObj.chartType !== chartVariant.OVERVIEW && (
        <>
          <ChartDropdownWrapper sx={styles.sessions}>
            <Autocomplete
              value={R.propOr([], 'sessions', chartObj)}
              limitTags={5}
              multiple
              fullWidth
              disableCloseOnSelect
              options={R.pipe(R.values, R.pluck('name'))(globalOutputs)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  fullWidth
                  label="Select Sessions"
                  variant="standard"
                />
              )}
              renderOption={(props, option, { selected }) => {
                const { key, ...optionProps } = props
                return (
                  <li key={key} {...optionProps}>
                    <Checkbox
                      icon={<MdCheckBoxOutlineBlank />}
                      checkedIcon={<MdCheckBox />}
                      checked={selected}
                    />
                    {option}
                  </li>
                )
              }}
              onChange={(_, value) => {
                dispatch(
                  mutateLocal({
                    path,
                    sync: !includesPath(R.values(sync), path),
                    value: R.assoc('sessions', value, chartObj),
                  })
                )
              }}
            />
          </ChartDropdownWrapper>
          <ChartDropdownWrapper sx={styles.sessions}>
            <Autocomplete
              disabled={R.isEmpty(R.propOr([], 'sessions', chartObj))}
              value={R.propOr([], 'globalOutput', chartObj)}
              limitTags={5}
              multiple
              fullWidth
              disableCloseOnSelect
              options={R.pluck('value')(globalOutputsOptions)}
              renderInput={(params) => {
                return (
                  <TextField
                    {...params}
                    fullWidth
                    label="Select Global Outputs"
                    variant="standard"
                  />
                )
              }}
              getOptionLabel={(option) => {
                // The plain text is used to filter and for the tags
                return labelText(getOutputLabel(option), isOutputRich(option))
              }}
              renderOption={(props, option, { selected }) => {
                const { key, ...optionProps } = props
                const { label, iconName } = R.find(
                  ({ value }) => value === option
                )(globalOutputsOptions)
                return (
                  <li key={key} {...optionProps}>
                    <Checkbox
                      icon={<MdCheckBoxOutlineBlank />}
                      checkedIcon={<MdCheckBox />}
                      checked={selected}
                    />
                    <FetchedIcon iconName={iconName} sx={{ marginRight: 1 }} />
                    <Typography sx={{ marginLeft: 1 }}>
                      {' '}
                      <RichLabel
                        text={label}
                        rich={isOutputRich(option)}
                      />{' '}
                    </Typography>
                  </li>
                )
              }}
              onChange={(_, value) => {
                dispatch(
                  mutateLocal({
                    path,
                    sync: !includesPath(R.values(sync), path),
                    value: R.assoc('globalOutput', value, chartObj),
                  })
                )
              }}
            />
          </ChartDropdownWrapper>
        </>
      )}
    </Box>
  )
}

export default memo(GlobalOutputsToolbar)
