import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'

import dataReducer, { mutateData, overwriteData } from '.'

import localReducer from '../local'

const createTestStore = () =>
  configureStore({
    reducer: combineReducers({
      data: dataReducer,
      local: localReducer,
    }),
  })

describe('dataReducer synchronous mutations', () => {
  it('preserves both back-to-back mutations to panes.paneState without clobbering', () => {
    const store = createTestStore()

    store.dispatch(
      overwriteData({
        data: {
          panes: {
            data: { myPane: { name: 'My Pane' } },
            paneState: {
              left: {},
              center: { open: 'mapFeature', type: 'mapFeature' },
            },
          },
        },
        versions: { panes: 1 },
      })
    )

    // Two mutations dispatched synchronously in the same tick (e.g., modal
    // click-away closing `center` + AppBar tab opening `left`)
    store.dispatch(
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'center'],
          data_value: {},
        },
        versions: { panes: 2 },
      })
    )
    store.dispatch(
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'left'],
          data_value: { open: 'myPane', pin: false },
        },
        versions: { panes: 3 },
      })
    )

    const { panes, versions } = store.getState().data
    expect(panes.paneState.center).toEqual({})
    expect(panes.paneState.left).toEqual({ open: 'myPane', pin: false })
    expect(versions.panes).toBe(3)
  })

  it('preserves versions across back-to-back mutations on different slices', () => {
    const store = createTestStore()

    store.dispatch(
      overwriteData({
        data: {
          pages: { currentPage: 'map' },
          panes: { paneState: { left: { open: 'myPane', pin: false } } },
        },
        versions: { pages: 1, panes: 1 },
      })
    )

    // Switching page while closing an unpinned pane on the same click
    store.dispatch(
      mutateData({
        data: {
          data_name: 'pages',
          data_path: ['currentPage'],
          data_value: 'dashboard',
        },
        versions: { pages: 2, panes: 1 },
      })
    )
    store.dispatch(
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'left'],
          data_value: {},
        },
        versions: { pages: 2, panes: 2 },
      })
    )

    const state = store.getState().data
    expect(state.pages.currentPage).toBe('dashboard')
    expect(state.panes.paneState.left).toEqual({})
    expect(state.versions).toEqual({ pages: 2, panes: 2 })
  })
})
