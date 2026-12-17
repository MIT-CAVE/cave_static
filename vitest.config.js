import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config.js'

const getMapboxToken = () => {
  const tokPath = path.resolve(process.cwd(), 'mapbox.tok')
  if (!fs.existsSync(tokPath)) {
    throw new Error(
      "Missing 'mapbox.tok' file in the project root. You must have that token set as mapbox.tok in the project root with the structure: MAPBOX_TOKEN='pk.mytokenhere'"
    )
  }
  const content = fs.readFileSync(tokPath, 'utf8')
  const match = content.match(/MAPBOX_TOKEN\s*=\s*['"]?([^'"\r\n]+)['"]?/)
  if (!match || !match[1]) {
    throw new Error(
      "Invalid 'mapbox.tok' file in the project root. You must have that token set as mapbox.tok in the project root with the structure: MAPBOX_TOKEN='pk.mytokenhere'"
    )
  }
  return match[1].trim()
}

export default defineConfig((env) => {
  const baseConfig =
    typeof viteConfig === 'function' ? viteConfig(env) : viteConfig

  const mapboxToken = getMapboxToken()

  return mergeConfig(
    baseConfig,
    defineConfig({
      define: {
        __MAPBOX_TOKEN__: JSON.stringify(mapboxToken),
      },
      optimizeDeps: {
        // NOTE: `mergeConfig` concatenates this list with the one inherited
        // from vite.config.js, so entries listed there are not repeated here.
        include: [
          'react',
          'react-dom',
          '@mui/x-data-grid',
          'dayjs/plugin/customParseFormat',
          'dayjs/plugin/timezone',
          'dayjs/plugin/utc',
          'earcut',
          'echarts-for-react/lib/core',
          'echarts/charts',
          'echarts/components',
          'echarts/core',
          'echarts/renderers',
          'mapbox-gl',
          'mui-color-input',
          'react-draggable',
          'react-grid-layout',
          'react-grid-layout/core',
          'react-icons/ai',
          'react-icons/bs',
          'react-icons/fa',
          'react-icons/io',
          'react-icons/lu',
          'react-icons/pi',
          'react-icons/ri',
          'react-markdown',
          'react-simple-keyboard',
          'react-syntax-highlighter',
          'react-map-gl/mapbox',
          'react-map-gl/maplibre',
          'react-syntax-highlighter/dist/esm/styles/prism',
          'react-transition-group',
          'react-virtualized-auto-sizer',
          'react-window',
          'rehype-katex',
          'rehype-raw',
          'rehype-sanitize',
          'remark-gfm',
          'remark-math',
          'three',
        ],
        exclude: ['maplibre-gl'],
      },
      test: {
        projects: [
          {
            extends: true,
            plugins: [
              storybookTest({
                configDir: '.storybook',
              }),
            ],
            test: {
              name: 'storybook',
              // Map stories wait on several WebGL maps in sequence, which is
              // slow with software rendering (`--disable-gpu`) in headless
              testTimeout: 40000,
              browser: {
                enabled: true,
                provider: playwright({
                  launch: {
                    args: [
                      '--disable-dev-shm-usage',
                      '--no-sandbox',
                      '--disable-gpu',
                    ],
                  },
                }),
                instances: [{ browser: 'chromium' }],
              },
            },
          },
          {
            extends: false,
            test: {
              name: 'unit',
              include: ['src/**/*.test.js'],
              environment: 'node',
            },
          },
        ],
      },
    })
  )
})
