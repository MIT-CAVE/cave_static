import {
  Box,
  FormControlLabel,
  Switch,
  Slider,
  Typography,
  styled,
  useMediaQuery,
} from '@mui/material'
import { memo, useId, useMemo } from 'react'

import { useMutateStateWithSync } from '../../../../utils/hooks'

import { Select } from '../../../compound'

const CustomSlider = styled(Slider)(() => ({
  '& .MuiSlider-valueLabel': {
    fontSize: '9px',
    padding: '2px 6px',
  },
}))

// Wide enough for the longest label (`Name (Desc)`, 95px) with its icon, so
// that it doesn't marquee
const SORT_SELECT_WIDTH = 175

const styles = {
  // A row below the plot, so the controls never cover the axis labels. It has
  // the background of the plot, instead of the (elevated) card behind it.
  controls: {
    flexShrink: 0,
    bgcolor: 'background.paper',
    display: 'flex',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 2,
    px: 2.5,
    pt: 1,
    pb: 0.5,
  },
  mobileControls: {
    position: 'relative',
    padding: 1,
    display: 'flex',
    flexDirection: 'row-reverse',
    gap: 2,
  },
  sortItem: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 1,
  },
  select: {
    height: 30,
    width: SORT_SELECT_WIDTH,
    '& .MuiSelect-select': {
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 1,
    },
  },
}

const SortControl = memo(({ xAxisOrder, path }) => {
  // The default id of the label has spaces, and there can be many charts
  const labelId = useId()
  const validOrders = [
    'default',
    'value_ascending',
    'value_descending',
    'alpha_ascending',
    'alpha_descending',
  ]
  const currentOrder = validOrders.includes(xAxisOrder) ? xAxisOrder : 'default'

  const handleSelectOrder = useMutateStateWithSync(
    (value) => ({ path: [...path, 'xAxisOrder'], value }),
    [path]
  )

  const optionsList = useMemo(
    () => [
      {
        iconName: 'fa/FaSort',
        label: 'Default',
        value: 'default',
      },
      {
        iconName: 'bs/BsSortAlphaDown',
        label: 'Name (Asc)',
        value: 'alpha_ascending',
      },
      {
        iconName: 'bs/BsSortAlphaUp',
        label: 'Name (Desc)',
        value: 'alpha_descending',
      },
      {
        iconName: 'bs/BsSortNumericDown',
        label: 'Value (Asc)',
        value: 'value_ascending',
      },
      {
        iconName: 'bs/BsSortNumericUp',
        label: 'Value (Desc)',
        value: 'value_descending',
      },
    ],
    []
  )

  return (
    <Select
      label="Sort By"
      {...{ labelId }}
      value={currentOrder}
      onSelect={handleSelectOrder}
      size="small"
      iconSize="22px"
      sx={styles.select}
      slotProps={{ formControl: { fullWidth: false } }}
      {...{ optionsList }}
    />
  )
})

const SyncAxesControl = ({ syncAxes, onSyncAxesChange }) => (
  <FormControlLabel
    control={
      <Switch
        checked={syncAxes}
        onChange={(e) => onSyncAxesChange(e.target.checked)}
      />
    }
    label="Sync Axes?"
    labelPlacement="start"
  />
)

const BucketsControl = ({ numBuckets, onNumBucketsChange }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1,
      minWidth: 300,
    }}
  >
    <Typography sx={{ whiteSpace: 'nowrap' }}>Number of Buckets</Typography>
    <CustomSlider
      value={numBuckets ?? 10}
      onChange={(e, val) => onNumBucketsChange(val ?? e.target.value)}
      min={2}
      max={20}
      valueLabelDisplay="auto"
      size="small"
    />
  </Box>
)

const ChartControls = ({
  sortable,
  path,
  xAxisOrder,
  syncAxes,
  onSyncAxesChange,
  numBuckets,
  onNumBucketsChange,
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)')
  const showSort = sortable && path && xAxisOrder !== undefined
  const showSync = syncAxes !== undefined && onSyncAxesChange
  const showBuckets = numBuckets !== undefined && onNumBucketsChange

  // Charts without controls keep the whole height for the plot
  if (!showSort && !showSync && !showBuckets) return null

  return (
    <Box
      role="toolbar"
      aria-label="Chart controls"
      sx={[styles.controls, isMobile && styles.mobileControls]}
    >
      {showSort && <SortControl {...{ xAxisOrder, path }} />}
      {showSync && <SyncAxesControl {...{ syncAxes, onSyncAxesChange }} />}
      {showBuckets && (
        <BucketsControl {...{ numBuckets, onNumBucketsChange }} />
      )}
    </Box>
  )
}

export default ChartControls
