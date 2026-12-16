import * as R from 'ramda'
import { useEffect } from 'react'
import { useSelector } from 'react-redux'

import {
  selectNumberFormat,
  selectRichTextDefault,
} from '../../../data/selectors'
import {
  propContainer,
  propId,
  propPlacements,
  propVariant,
} from '../../../utils/enums'
import {
  resolveRichText,
  warnIfHelpNeedsRichText,
} from '../../../utils/richText'

import {
  PropAudio,
  PropCheckbox,
  PropComboBox,
  PropComboBoxMulti,
  PropContainer,
  PropDate,
  PropDateTime,
  PropDropdown,
  PropDualList,
  PropHCheckbox,
  PropHRadio,
  PropHStepper,
  PropHeadColumn,
  PropHeadRow,
  PropIncSlider,
  PropLatLngMap,
  PropLatLngPath,
  PropNested,
  PropNumberField,
  PropNumberSlider,
  PropPicture,
  PropRadio,
  PropText,
  PropTextArea,
  PropTime,
  PropVideo,
  PropVStepper,
  PropNumberIcon,
  PropNumberIconCompact,
  PropNumberIconCompactAlt,
  PropButtonFilled,
  PropButtonOutlined,
  PropButtonText,
  PropButtonIcon,
  PropToggleSwitch,
  PropToggleButton,
  PropToggleCheckbox,
} from '../../compound'

const invalidVariant = R.curry((type, variant) => {
  throw Error(`Invalid variant '${variant}' for prop type '${type}`)
})

const getButtonPropRenderFn = R.cond([
  [R.isNil, R.always(PropButtonFilled)],
  [R.equals(propVariant.FILLED), R.always(PropButtonFilled)],
  [R.equals(propVariant.OUTLINED), R.always(PropButtonOutlined)],
  [R.equals(propVariant.TEXT), R.always(PropButtonText)],
  [R.equals(propVariant.ICON), R.always(PropButtonIcon)],
  [R.T, invalidVariant('button')],
])
const getTogglePropRenderFn = R.cond([
  [R.isNil, R.always(PropToggleSwitch)],
  [R.equals(propVariant.SWITCH), R.always(PropToggleSwitch)],
  [R.equals(propVariant.BUTTON), R.always(PropToggleButton)],
  [R.equals(propVariant.CHECKBOX), R.always(PropToggleCheckbox)],
  [R.T, invalidVariant('toggle')],
])
const getMediaPropRenderFn = R.cond([
  [R.equals(propVariant.AUDIO), R.always(PropAudio)],
  [R.equals(propVariant.PICTURE), R.always(PropPicture)],
  [R.equals(propVariant.VIDEO), R.always(PropVideo)],
  [R.T, invalidVariant('media')],
])
const getTextPropRenderFn = R.cond([
  [R.isNil, R.always(PropText)],
  [R.equals(propVariant.SINGLE), R.always(PropText)],
  [R.equals(propVariant.TEXTAREA), R.always(PropTextArea)],
  [R.T, invalidVariant('text')],
])
const getNumberPropRenderFn = R.cond([
  [R.isNil, R.always(PropNumberField)],
  [R.equals(propVariant.FIELD), R.always(PropNumberField)],
  [R.equals(propVariant.SLIDER), R.always(PropNumberSlider)],
  [R.equals(propVariant.ICON), R.always(PropNumberIcon)],
  [R.equals(propVariant.ICON_COMPACT), R.always(PropNumberIconCompact)],
  [R.equals(propVariant.ICON_COMPACT_ALT), R.always(PropNumberIconCompactAlt)],
  [R.equals(propVariant.INCSLIDER), R.always(PropIncSlider)],
  [R.T, invalidVariant('num')],
])
const getSelectorPropRenderFn = R.cond([
  [R.isNil, R.always(PropDropdown)],
  [R.equals(propVariant.CHECKBOX), R.always(PropCheckbox)],
  [R.equals(propVariant.COMBOBOX), R.always(PropComboBox)],
  [R.equals(propVariant.COMBOBOX_MULTI), R.always(PropComboBoxMulti)],
  [R.equals(propVariant.DROPDOWN), R.always(PropDropdown)],
  [R.equals(propVariant.DUAL_LIST), R.always(PropDualList)],
  [R.equals(propVariant.HCHECKBOX), R.always(PropHCheckbox)],
  [R.equals(propVariant.HRADIO), R.always(PropHRadio)],
  [R.equals(propVariant.HSTEPPER), R.always(PropHStepper)],
  [R.equals(propVariant.NESTED), R.always(PropNested)],
  [R.equals(propVariant.RADIO), R.always(PropRadio)],
  [R.equals(propVariant.VSTEPPER), R.always(PropVStepper)],
  [R.T, invalidVariant('selector')],
])
const getDatePropRenderFn = R.cond([
  [R.isNil, R.always(PropDate)],
  [R.equals(propVariant.DATE), R.always(PropDate)],
  [R.equals(propVariant.DATETIME), R.always(PropDateTime)],
  [R.equals(propVariant.TIME), R.always(PropTime)],
  [R.T, invalidVariant('date')],
])
const getHeaderPropRenderFn = R.cond([
  [R.isNil, R.always(PropHeadColumn)],
  [R.equals(propVariant.COLUMN), R.always(PropHeadColumn)],
  [R.equals(propVariant.ROW), R.always(PropHeadRow)],
  // `icon`/`iconRow` are aliases for `column`/`row`,
  // as they render through the exact same components.
  [R.equals(propVariant.ICON), R.always(PropHeadColumn)],
  [R.equals(propVariant.ICON_ROW), R.always(PropHeadRow)],

  [R.T, invalidVariant('head')],
])
const getCoordinatePropRenderFn = R.cond([
  [R.isNil, R.always(PropLatLngMap)],
  // Deprecated alias of `latLngMap`; removed in 4.0.0.
  [R.equals(propVariant.LATLNG_INPUT), R.always(PropLatLngMap)],
  [R.equals(propVariant.LATLNG_MAP), R.always(PropLatLngMap)],
  [R.equals(propVariant.LATLNG_PATH), R.always(PropLatLngPath)],
  [R.T, invalidVariant('coordinate')],
])

export const getRendererFn = R.cond([
  [R.equals(propId.MEDIA), R.always(getMediaPropRenderFn)],
  [R.equals(propId.BUTTON), R.always(getButtonPropRenderFn)],
  [R.equals(propId.TEXT), R.always(getTextPropRenderFn)],
  [R.equals(propId.NUMBER), R.always(getNumberPropRenderFn)],
  [R.equals(propId.TOGGLE), R.always(getTogglePropRenderFn)],
  [R.equals(propId.SELECTOR), R.always(getSelectorPropRenderFn)],
  [R.equals(propId.DATE), R.always(getDatePropRenderFn)],
  [R.equals(propId.HEAD), R.always(getHeaderPropRenderFn)],
  [R.equals(propId.COORDINATE), R.always(getCoordinatePropRenderFn)],
  [
    R.T,
    (type) => {
      throw Error(`Invalid prop type '${type}'`)
    },
  ],
])

export const getContainerFn = R.cond([
  [R.has('container'), R.prop('container')],
  [
    R.both(
      R.pipe(
        R.prop('type'),
        R.includes(R.__, [propId.BUTTON, propId.HEAD]),
        R.not
      ),
      R.pipe(
        R.prop('variant'),
        R.includes(R.__, [
          propVariant.ICON,
          propVariant.ICON_COMPACT,
          propVariant.ICON_COMPACT_ALT,
        ])
      )
    ),
    R.always(propContainer.NONE),
  ],
  [
    R.pipe(R.prop('type'), R.equals(propId.HEAD)),
    R.always(propContainer.MINIMAL),
  ],
])

export const PropWrapper = ({ prop, children }) => {
  const numberFormatDefault = useSelector(selectNumberFormat)
  // Development aid for the planned `help` opt-in (see `utils/richText.js`)
  useEffect(() => {
    warnIfHelpNeedsRichText(prop.id, prop.help, prop.richText)
  }, [prop.id, prop.help, prop.richText])
  const containerProps = R.applySpec({
    title: R.converge(R.defaultTo, [R.prop('id'), R.prop('name')]),
    subtitle: R.prop('subtitle'),
    // Head props render their own help button (see `PropHead`)
    tooltipContent: R.ifElse(
      R.propEq(propId.HEAD, 'type'),
      R.always(undefined),
      R.prop('help')
    ),
    richText: R.prop('richText'),
    placement: R.prop('placement'),
    unit: R.propOr(numberFormatDefault.unit, 'unit'),
    type: getContainerFn,
    marquee: R.prop('marquee'),
    elevation: R.prop('elevation'),
    style: R.converge(R.mergeLeft, [
      R.prop('layoutStyle'),
      R.prop('containerStyle'),
    ]),
  })(prop)
  return <PropContainer {...containerProps}>{children}</PropContainer>
}

export const placementStyles = {
  // Top alignments
  [propPlacements.TOP_LEFT]: { mr: 'auto', mb: 'auto' },
  [propPlacements.TOP_CENTER]: { mx: 'auto', mb: 'auto' },
  [propPlacements.TOP_RIGHT]: { ml: 'auto', mb: 'auto' },
  // Center alignments
  [propPlacements.LEFT]: { mr: 'auto', my: 'auto' },
  [propPlacements.CENTER]: { m: 'auto' },
  [propPlacements.RIGHT]: { ml: 'auto', my: 'auto' },
  // Bottom alignments
  [propPlacements.BOTTOM_LEFT]: { mr: 'auto', mt: 'auto' },
  [propPlacements.BOTTOM_CENTER]: { mx: 'auto', mt: 'auto' },
  [propPlacements.BOTTOM_RIGHT]: { ml: 'auto', mt: 'auto' },
}

const Prop = (props) => {
  const richTextDefault = useSelector(selectRichTextDefault)
  const propWithoutDefault = R.propOr({}, 'prop')(props)
  // The app-wide default is the root of the `richText` cascade, so it is
  // resolved here, for the container and for every prop component below
  const richText = resolveRichText(propWithoutDefault.richText, richTextDefault)
  const prop =
    richText === propWithoutDefault.richText
      ? propWithoutDefault
      : { ...propWithoutDefault, richText }
  const {
    type,
    variant,
    enabled = true,
    placement,
    propStyle,
    layoutStyle,
  } = prop
  const propRendererFn = getRendererFn(type)
  const PropComponent = propRendererFn(variant)
  const container = getContainerFn(prop)
  const hasContainer = container !== propContainer.NONE
  return (
    <PropWrapper {...{ prop }}>
      <PropComponent
        sx={[
          {
            boxSizing: 'border-box',
            // bgcolor: 'rgb(255 0 0 / .08)', // FIXME: Remove after debugging
          },
          !hasContainer && layoutStyle, // Apply the grid styles directly to the prop
          placement && placementStyles[placement],
        ]}
        {...R.pipe(
          R.assoc('prop', prop),
          R.assocPath(['prop', 'enabled'], enabled),
          R.assocPath(['prop', 'style'], propStyle)
        )(props)}
      />
    </PropWrapper>
  )
}

export default Prop
