import { configureStore } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'

import { mutateData, overwriteData } from '.'

import { mutateLocal } from '../local'
import rootReducer from '../rootReducer'

const createTestStore = () => configureStore({ reducer: rootReducer })

// Mimics asyncDispatchMiddleware: queued actions run after the reducer returns
// (i.e. after Immer has revoked any drafts captured by the reducer).
const dispatchWithAsync = (store, action) => {
  const queue = []
  action.asyncDispatch = (a) => queue.push(a)
  store.dispatch(action)
  queue.forEach((a) => store.dispatch(a))
}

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

  it('seeds desynced paths from an overwrite without touching revoked drafts', () => {
    const store = createTestStore()
    dispatchWithAsync(
      store,
      overwriteData({
        data: {
          settings: {
            sync: {
              panes: {
                value: false,
                data: { left: ['panes', 'paneState', 'left'] },
              },
            },
          },
          panes: {
            data: {},
            paneState: { left: { open: 'session', pin: true } },
          },
        },
        versions: { settings: 1, panes: 1 },
      })
    )
    // Second overwrite runs against non-empty state (live drafts of old slices)
    expect(() =>
      dispatchWithAsync(
        store,
        overwriteData({
          data: {
            settings: {
              sync: {
                panes: {
                  value: false,
                  data: { left: ['panes', 'paneState', 'left'] },
                },
              },
            },
          },
          versions: { settings: 2, panes: 1 },
        })
      )
    ).not.toThrow()
    expect(store.getState().local.panes.paneState.left).toEqual({
      open: 'session',
      pin: true,
    })
  })

  it('does not reconcile local state for a version-matched (no-op) mutation', () => {
    const store = createTestStore()
    store.dispatch(
      overwriteData({
        data: { panes: { data: {}, paneState: { left: { open: 'x' } } } },
        versions: { panes: 1 },
      })
    )
    // A local (client-only) override on a synced pane side
    store.dispatch(
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: 'localPane' },
        sync: false,
      })
    )
    const before = store.getState().local
    store.dispatch(
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'left'],
          data_value: {},
        },
        versions: { panes: 1 },
      })
    )
    expect(store.getState().local).toBe(before)
    expect(store.getState().local.panes.paneState.left).toEqual({
      open: 'localPane',
    })
    expect(store.getState().data.panes.paneState.left).toEqual({ open: 'x' })
  })

  it('prunes an invalid open pane on a side that the same payload newly desyncs', () => {
    const store = createTestStore()
    // Start with `left` synced (no desynced paths) and one valid pane
    dispatchWithAsync(
      store,
      overwriteData({
        data: {
          settings: { sync: {} },
          panes: {
            data: { validPane: { name: 'Valid' } },
            paneState: { left: { open: 'validPane' } },
          },
        },
        versions: { settings: 1, panes: 1 },
      })
    )
    // One payload both desyncs `left` and points it at a pane that no longer
    // exists. Reconcile must use the NEW sync config, so it only drops `open`
    // rather than seeding the stale pane into the local override.
    dispatchWithAsync(
      store,
      overwriteData({
        data: {
          settings: {
            sync: {
              panes: {
                value: false,
                data: { left: ['panes', 'paneState', 'left'] },
              },
            },
          },
          panes: {
            data: { validPane: { name: 'Valid' } },
            paneState: { left: { open: 'removedPane', pin: true } },
          },
        },
        versions: { settings: 2, panes: 2 },
      })
    )
    const left = store.getState().local.panes?.paneState?.left
    expect(left?.open).toBeUndefined()
    // The rest of the desynced side is still seeded from the server
    expect(left?.pin).toBe(true)
  })

  it('prunes local pane state when a deep mutation removes a pane', () => {
    const store = createTestStore()
    dispatchWithAsync(
      store,
      overwriteData({
        data: {
          settings: {
            sync: {
              panes: {
                value: false,
                data: { left: ['panes', 'paneState', 'left'] },
              },
            },
          },
          panes: {
            data: { myPane: { name: 'My Pane' } },
            paneState: { left: { open: 'myPane', pin: true } },
          },
        },
        versions: { settings: 1, panes: 1 },
      })
    )
    expect(store.getState().local.panes.paneState.left.open).toBe('myPane')

    store.dispatch(
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['data', 'myPane'],
          data_value: undefined,
        },
        versions: { settings: 1, panes: 2 },
      })
    )
    const left = store.getState().local.panes.paneState.left
    expect(left.open).toBeUndefined()
    expect(left.pin).toBe(true)
  })
})
