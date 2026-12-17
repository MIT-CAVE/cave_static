import { chartVariant, MAP_PROJECTIONS } from './enums'

export const DEFAULT_LOCALE = 'en-US'

export const DEFAULT_ICON_URL = 'https://react-icons.mitcave.com/5.4.0'

export const APP_BAR_WIDTH = 70
export const PANE_WIDTH = 450

export const LEGEND_WIDE_WIDTH = 700
export const LEGEND_SLIM_WIDTH = 400

// Documented in cave_utils (`containerStyle` notes in `api_utils/general.py`)
// and cave_app ("Prop minimum width" in the `layout-design` skill, and the
// `compactSizing` pane of the `layout_sizing` example)
export const PROP_MIN_WIDTH = 200

export const MIN_ZOOM = 0
export const MAX_ZOOM = 22

export const MIN_PITCH = 0
export const MAX_PITCH = 60

export const MIN_BEARING = -180
export const MAX_BEARING = 180

export const ICON_RESOLUTION = 50

// Number of chart configurations stored in memory
// Higher values can increase dashboard switching performance
// At the cost of system memory (RAM)
export const MAX_MEMOIZED_CHARTS = 16

export const DEFAULT_VIEWPORT = {
  longitude: -71.08463,
  latitude: 42.36157,
  zoom: 13,
  pitch: 0,
  bearing: 0,
  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,
  minPitch: MIN_PITCH,
  maxPitch: MAX_PITCH,
  minBearing: MIN_BEARING,
  maxBearing: MAX_BEARING,
}

export const DARK_GLOBE_FOG = {
  range: [0.5, 10],
  color: '#ffffff',
  'high-color': '#245cdf',
  'space-color': [
    'interpolate',
    ['linear'],
    ['zoom'],
    3,
    '#010b19',
    6,
    '#367ab9',
  ],
  'horizon-blend': [
    'interpolate',
    ['exponential', 1.2],
    ['zoom'],
    5,
    0.02,
    7,
    0.08,
  ],
  'star-intensity': ['interpolate', ['linear'], ['zoom'], 5, 0.35, 6, 0],
}

export const LIGHT_GLOBE_FOG = {
  range: [2, 20],
  color: 'hsl(0, 0%, 100%)',
  'high-color': 'hsl(210, 100%, 80%)',
  'space-color': [
    'interpolate',
    ['exponential', 1.2],
    ['zoom'],
    2,
    'hsl(210, 40%, 30%)',
    4,
    'hsl(210, 100%, 80%)',
  ],
  'horizon-blend': [
    'interpolate',
    ['exponential', 1.2],
    ['zoom'],
    5,
    0.02,
    7,
    0.08,
  ],
  'star-intensity': [
    'interpolate',
    ['exponential', 1.2],
    ['zoom'],
    5,
    0.1,
    7,
    0,
  ],
}
export const DEFAULT_MAP_STYLE_OBJECTS = {
  mapboxDark: {
    name: 'Mapbox Dark',
    icon: 'si/SiMapbox',
    // Full spec (via a Mapbox's guest token) available at:
    // https://api.mapbox.com/styles/v1/mapbox/dark-v11?access_token=pk.eyJ1IjoiZXhhbXBsZXMiLCJhIjoiY2xxeTBib3pyMGsxcTJpbXQ3bmo4YXU0ZiJ9.wvqlBMQSxTHgvAh6l9OXXw
    spec: 'mapbox://styles/mapbox/dark-v11',
    fog: DARK_GLOBE_FOG,
  },
  mapboxLight: {
    name: 'Mapbox Light',
    icon: 'si/SiMapbox',
    spec: 'mapbox://styles/mapbox/light-v11',
    fog: LIGHT_GLOBE_FOG,
  },
  mapboxStreets: {
    name: 'Mapbox Streets',
    icon: 'si/SiMapbox',
    spec: 'mapbox://styles/mapbox/streets-v12',
    light: true,
    fog: LIGHT_GLOBE_FOG,
  },
  mapboxSatellite: {
    name: 'Mapbox Satellite',
    icon: 'si/SiMapbox',
    spec: 'mapbox://styles/mapbox/satellite-streets-v12',
    fog: DARK_GLOBE_FOG,
  },
  mapboxNavDay: {
    name: 'Mapbox Navigation Day',
    icon: 'si/SiMapbox',
    spec: 'mapbox://styles/mapbox/navigation-day-v1',
    fog: LIGHT_GLOBE_FOG,
  },
  mapboxNavNight: {
    name: 'Mapbox Navigation Night',
    icon: 'si/SiMapbox',
    spec: 'mapbox://styles/mapbox/navigation-night-v1',
    fog: DARK_GLOBE_FOG,
  },
  cartoPositron: {
    name: 'Carto Light',
    icon: 'md/MdLightMode',
    spec: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    fog: LIGHT_GLOBE_FOG,
  },
  cartoDarkMatter: {
    name: 'Carto Dark',
    icon: 'md/MdDarkMode',
    spec: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    fog: DARK_GLOBE_FOG,
  },
  openStreetMap: {
    name: 'Open Street Maps',
    icon: 'si/SiOpenstreetmap',
    light: true,
    spec: {
      name: 'osm',
      version: 8,
      glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
      sources: {
        'osm-raster-tiles': {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        },
      },
      layers: [
        {
          id: 'osm-raster-layer',
          type: 'raster',
          source: 'osm-raster-tiles',
          minzoom: 0,
          maxzoom: 22,
        },
      ],
    },
    fog: LIGHT_GLOBE_FOG,
  },
}

export const DEFAULT_MAP_PROJECTION_OBJECTS = {
  [MAP_PROJECTIONS.GLOBE]: {
    name: 'Globe',
    icon: 'bs/BsGlobe2',
  },
  [MAP_PROJECTIONS.EQUAL_EARTH]: {
    name: 'Equal Earth',
    icon: 'gi/GiEarthAmerica',
  },
  [MAP_PROJECTIONS.NATURAL_EARTH]: {
    name: 'Natural Earth',
    icon: 'gi/GiEarthAsiaOceania',
  },
  [MAP_PROJECTIONS.WINKEL_TRIPEL]: {
    name: 'Winkel Tripel',
    icon: 'fa6/FaEarthEurope',
  },
  [MAP_PROJECTIONS.ALBERS]: {
    name: 'Albers',
    icon: 'tb/TbCone',
  },
  [MAP_PROJECTIONS.LAMBERT_CONFORMAL_CONIC]: {
    name: 'Lambert Conformal Conic',
    icon: 'md/MdPanoramaPhotosphere',
  },
  [MAP_PROJECTIONS.EQUIRECTANGULAR]: {
    name: 'Equirectangular',
  },
  [MAP_PROJECTIONS.MERCATOR]: {
    name: 'Mercator',
    icon: 'fa/FaMapMarkedAlt',
  },
  [MAP_PROJECTIONS.VERTICAL_PERSPECTIVE]: {
    name: 'Vertical Perspective',
    icon: 'tb/TbPerspective',
  },
}

export const LINE_TYPES = { solid: [1, 0], dashed: [7, 3], dotted: [2, 2] }

// The width that the menu in the top right corner of a chart covers (px): its
// buttons (42) with their margins (2 x 4) and the padding of the menu (2 x 4),
// and the 8px that the menu is moved from the edge when the layout is edited
export const CHART_MENU_CLEARANCE = 66

// The values of the controls of the charts that are not saved in them
export const DEFAULT_SYNC_AXES = true
export const DEFAULT_NUM_BUCKETS = 10

// The charts whose x-axis can be sorted with the `Sort By` control
export const SORTABLE_CHART_TYPES = [
  chartVariant.BAR,
  chartVariant.STACKED_BAR,
  chartVariant.LINE,
  chartVariant.AREA,
  chartVariant.STACKED_AREA,
  chartVariant.CUMULATIVE_LINE,
  chartVariant.BOX_PLOT,
  chartVariant.GAUGE,
  chartVariant.HEATMAP,
  chartVariant.SUNBURST,
  chartVariant.TREEMAP,
  chartVariant.WATERFALL,
  chartVariant.STACKED_WATERFALL,
  chartVariant.MIXED,
]

// The charts with controls below them (see `ChartControls`): the ones with
// `Sort By`, `Sync Axes?` (`mixed`) or `Number of Buckets` (`distribution`)
export const CHART_TYPES_WITH_CONTROLS = [
  ...SORTABLE_CHART_TYPES,
  chartVariant.DISTRIBUTION,
]

export const CHART_DEFAULTS = {
  chartType: chartVariant.BAR,
}

export const NUMBER_FORMAT_KEY_PATHS = [
  'locale',
  'precision',
  'notation',
  'notationDisplay',
  'trailingZeros',
  'unit',
  'unitPlacement',
  'fallbackValue',
  ['yAxis', 'precision'],
  ['yAxis', 'trailingZeros'],
  ['yAxis', 'notation'],
  ['yAxis', 'notationDisplay'],
]

// Number format options that can only be set on a prop (not in `settings.defaults`)
export const GRADIENT_FORMAT_KEY_PATHS = [
  ['gradient', 'precision'],
  ['gradient', 'notation'],
  ['gradient', 'notationDisplay'],
  ['gradient', 'trailingZeros'],
]

export const MESSAGE_SEVERITY_ORDER = ['error', 'warning', 'success', 'info']

export const MESSAGE_SEVERITY_ABBREV = {
  error: 'E',
  warning: 'W',
  success: 'S',
  info: 'I',
}

export const MESSAGE_FILTER_OPTIONS = [
  { label: 'All', value: null },
  { label: 'Error and above', value: 'error' },
  { label: 'Warning and above', value: 'warning' },
  { label: 'Success and above', value: 'success' },
  { label: 'Info and above', value: 'info' },
]
