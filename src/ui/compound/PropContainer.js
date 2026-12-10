import { Box, Grid, Paper, Typography } from '@mui/material'
import PropTypes from 'prop-types'

import HelpTooltip from './HelpTooltip'
import OverflowText from './OverflowText'
import RichLabel from './RichLabel'

import { PROP_MIN_WIDTH } from '../../utils/constants'
import { propContainer } from '../../utils/enums'

import { forceArray } from '../../utils'

const styles = {
  base: {
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    justifyContent: 'center',
    minWidth: PROP_MIN_WIDTH,
    boxSizing: 'border-box',
    // p: 1,
  },
  info: {
    position: 'absolute',
    top: '8px',
    right: '8px',
  },
  unit: {
    display: 'flex',
    alignSelf: 'end',
    mx: 0.5,
    px: 1.25,
    border: 1,
    borderRadius: 1,
    borderColor: 'text.secondary',
    fontWeight: 700,
    justifyContent: 'center',
    minWidth: '1ch',
  },
  subtitle: {
    color: 'text.secondary',
    // The subtitle takes the width of its prop and scrolls (marquee) when it
    // does not fit. `contain: inline-size` keeps it from setting that width, as
    // the columns of a layout are at least as wide as their widest content.
    contain: 'inline-size',
  },
}

// Labels are only rich when `richText` is explicitly `true`
const Label = ({ text, richText, marquee = true }) => {
  const rich = richText === true
  return marquee ? (
    <OverflowText {...{ text }}>
      {rich && <RichLabel {...{ text }} />}
    </OverflowText>
  ) : rich ? (
    <RichLabel {...{ text }} />
  ) : (
    text
  )
}

// Help button rendered as a trailing cell beside the content (as `PropHead`
// does), so it never overlaps the content nor reserves space above it. Its
// row must only be as tall as the content, so that the button stays centered
// on the prop even when the container is stretched by taller siblings.
const InlineHelp = ({ title, tooltipContent, richText, sx = [] }) =>
  tooltipContent ? (
    <Grid
      sx={[{ alignSelf: 'center', flexShrink: 0, pl: 0.5 }, ...forceArray(sx)]}
    >
      <HelpTooltip {...{ title, richText }} content={tooltipContent} />
    </Grid>
  ) : null

// Room for what sits above an outlined field's border (floating label,
// keyboard toggler), which would otherwise be clipped or stick out
const FIELD_HEADROOM = 1.25

const BaseContainer = ({
  title,
  tooltipContent,
  richText,
  inlineHelp = false,
  elevation,
  style,
  sx = [],
  children,
  ...props
}) => (
  <Paper
    sx={[styles.base, style, ...forceArray(sx)]}
    {...{ elevation, ...props }}
  >
    {tooltipContent && !inlineHelp && (
      <HelpTooltip
        {...{ title }}
        content={tooltipContent}
        {...{ richText }}
        sx={styles.info}
      />
    )}
    {children}
  </Paper>
)

const PropHeader = ({
  title,
  subtitle,
  unit,
  richText,
  marquee = true,
  titleVariant = 'subtitle1',
  ...props
}) => (
  <>
    <Grid container sx={{ alignSelf: 'center' }} {...props}>
      <Grid size="grow">
        <Typography noWrap={marquee} variant={titleVariant}>
          <Label text={title} {...{ richText, marquee }} />
        </Typography>
      </Grid>
      {unit && (
        <Grid sx={{ maxWidth: '33.33%' }}>
          <Typography variant="subtitle2" sx={styles.unit}>
            <Label text={unit} {...{ richText }} />
          </Typography>
        </Grid>
      )}
    </Grid>
    {subtitle && (
      <Typography variant="subtitle2" sx={styles.subtitle}>
        <Label text={subtitle} {...{ richText }} />
      </Typography>
    )}
  </>
)

const HorizontalContainer = ({
  title,
  subtitle,
  marquee,
  tooltipContent,
  unit,
  richText,
  children,
  ...props
}) => (
  <BaseContainer {...{ title, tooltipContent, richText, ...props }} inlineHelp>
    <Grid
      container
      wrap="nowrap"
      sx={{
        alignItems: 'center',
        alignContent: 'start',
        py: FIELD_HEADROOM,
        overflow: 'auto',
        height: '100%',
      }}
    >
      <Grid size="grow" sx={{ minWidth: '5ch', pl: 1 }}>
        <PropHeader {...{ title, subtitle, marquee, unit, richText }} />
      </Grid>
      <Grid size={7.5}>{children}</Grid>
      <InlineHelp {...{ title, tooltipContent, richText }} sx={{ pr: 0.5 }} />
    </Grid>
  </BaseContainer>
)

const VerticalContainer = ({
  title,
  subtitle,
  marquee,
  tooltipContent,
  unit,
  richText,
  sx = [],
  children,
  ...props
}) => (
  <BaseContainer
    {...{ title, tooltipContent, richText, ...props }}
    sx={[{ p: 1 }, ...forceArray(sx)]}
  >
    <Grid container spacing={1} direction="column" sx={{ flexGrow: 1 }}>
      <Grid
        sx={{
          pl: 1,
          pt: 0.5,
          pr: tooltipContent ? 4.5 : 1,
          width: '100%',
        }}
      >
        <PropHeader {...{ title, subtitle, marquee, unit, richText }} />
      </Grid>
      <Grid
        container
        size="grow"
        sx={{ alignItems: 'start', overflow: 'visible', p: 1 }}
      >
        {children}
      </Grid>
    </Grid>
  </BaseContainer>
)

const TitledContainer = ({ elevation = 0, sx, ...props }) => (
  <VerticalContainer
    sx={[{ border: 1, borderColor: 'grey.500' }, ...forceArray(sx)]}
    {...{ elevation, ...props }}
  />
)

// A vertical container without its header: same paddings around the content,
// but with an inline help button, as there is no header row to host it
const UntitledContainer = ({
  title,
  tooltipContent,
  richText,
  sx = [],
  children,
  ...props
}) => (
  <BaseContainer
    {...{ title, tooltipContent, richText, ...props }}
    inlineHelp
    sx={[{ p: 1, justifyContent: 'start' }, ...forceArray(sx)]}
  >
    <Grid container wrap="nowrap">
      <Grid
        container
        size="grow"
        sx={{ alignItems: 'start', overflow: 'visible', p: 1 }}
      >
        {children}
      </Grid>
      <InlineHelp {...{ title, tooltipContent, richText }} />
    </Grid>
  </BaseContainer>
)

const MinimalContainer = ({
  title,
  tooltipContent,
  richText,
  style,
  children,
}) => (
  <Box
    sx={[
      styles.base,
      {
        justifyContent: 'start',
        p: 0,
        // border: '1px solid rgb(255 255 255 / .1)', // NOTE: Only for debugging
        // bgcolor: 'rgb(255 255 0 / .02)', // NOTE: Only for debugging
      },
      style,
    ]}
  >
    {tooltipContent ? (
      <Box sx={{ display: 'flex' }}>
        <Box sx={{ flex: '1 1 0', minWidth: 0 }}>{children}</Box>
        <InlineHelp {...{ title, tooltipContent, richText }} />
      </Box>
    ) : (
      children
    )}
  </Box>
)

const PropContainer = ({
  type = propContainer.VERTICAL,
  title,
  subtitle,
  marquee,
  tooltipContent,
  unit,
  richText,
  elevation,
  style,
  sx = [],
  children,
  ...props
}) => {
  const LayoutContainer =
    type === propContainer.VERTICAL
      ? VerticalContainer
      : type === propContainer.HORIZONTAL
        ? HorizontalContainer
        : type === propContainer.TITLED
          ? TitledContainer
          : type === propContainer.UNTITLED
            ? UntitledContainer
            : type === propContainer.MINIMAL
              ? MinimalContainer
              : type === propContainer.NONE
                ? null
                : () => {
                    throw Error(`Invalid type '${type}' for prop container`)
                  }
  if (LayoutContainer == null) return children

  return (
    <LayoutContainer
      {...{
        title,
        subtitle,
        marquee,
        tooltipContent,
        unit,
        richText,
        elevation,
        style,
        sx,
        ...props,
      }}
    >
      {children}
    </LayoutContainer>
  )
}
PropContainer.propTypes = {
  title: PropTypes.string,
  subtitle: PropTypes.string,
  marquee: PropTypes.bool,
  tooltipContent: PropTypes.string,
  unit: PropTypes.string,
  richText: PropTypes.bool,
  type: PropTypes.oneOf(Object.values(propContainer)),
  elevation: PropTypes.oneOf([...Array(25).keys()]),
  style: PropTypes.object,
  sx: PropTypes.oneOfType([
    PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.func, PropTypes.object, PropTypes.bool])
    ),
    PropTypes.func,
    PropTypes.object,
  ]),
  props: PropTypes.object,
  children: PropTypes.node,
}

export default PropContainer
