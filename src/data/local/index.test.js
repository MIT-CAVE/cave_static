import { describe, expect, it } from 'vitest'

import localReducer, { deleteLocal, mutateLocal } from '.'
import { overrideSync } from './actions'

import { paneId } from '../../utils/enums'
import { mutateData, overwriteData } from '../data'

describe('localReducer reconcileLocalState', () => {
  it('preserves built-in session and settings panes on overwriteData', () => {
    let state = localReducer(
      undefined,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: paneId.SESSION, pin: false },
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'right'],
        value: { open: paneId.APP_SETTINGS, pin: false },
        sync: false,
      })
    )

    const next = localReducer(
      state,
      overwriteData({
        data: {
          panes: {
            data: { customPane: { name: 'Custom' } },
            paneState: {
              left: { open: 'customPane', pin: false },
              right: {},
            },
          },
        },
      })
    )

    expect(next.panes.paneState.left.open).toBe(paneId.SESSION)
    expect(next.panes.paneState.right.open).toBe(paneId.APP_SETTINGS)
  })

  it('removes stale custom pane side entry on synced side so it cannot shadow server state', () => {
    const state = localReducer(
      undefined,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: 'removedPane', pin: false },
        sync: false,
      })
    )

    const next = localReducer(
      state,
      overwriteData({
        data: {
          panes: {
            data: { customPane: { name: 'Custom' } },
          },
        },
      })
    )

    expect(next.panes.paneState.left).toBeUndefined()
  })

  it('clears only open on a desynced side when a custom pane is removed from server data', () => {
    let state = localReducer(
      undefined,
      mutateLocal({
        path: ['settings', 'sync', 'panesLeft'],
        value: ['panes', 'paneState', 'left'],
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: 'removedPane', pin: true },
        sync: false,
      })
    )

    const next = localReducer(
      state,
      overwriteData({
        data: {
          panes: {
            data: { customPane: { name: 'Custom' } },
          },
        },
      })
    )

    expect(next.panes.paneState.left).toEqual({ pin: true })
  })

  it('clears lingering local overrides on synced sides when server paneState updates arrive', () => {
    // Simulates an empty `{}` left after closing the Session pane during loading
    // (stuck closed) and a stale `{ open: 'paneA' }` (stuck open) on synced sides
    let state = localReducer(
      undefined,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: {},
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'right'],
        value: { open: 'paneA', pin: false },
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'center'],
        value: { open: 'modalA', type: 'pane' },
        sync: false,
      })
    )

    let next = localReducer(
      state,
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'left'],
          data_value: { open: 'paneB', pin: false },
        },
      })
    )
    next = localReducer(
      next,
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'right'],
          data_value: {},
        },
      })
    )
    next = localReducer(
      next,
      mutateData({
        data: {
          data_name: 'panes',
          data_path: ['paneState', 'center'],
          data_value: {},
        },
      })
    )

    expect(next.panes.paneState.left).toBeUndefined()
    expect(next.panes.paneState.right).toBeUndefined()
    expect(next.panes.paneState.center).toBeUndefined()
  })

  it('preserves local paneState for desynced sides on server paneState updates', () => {
    let state = localReducer(
      undefined,
      mutateLocal({
        path: ['settings', 'sync', 'panesLeft'],
        value: ['panes', 'paneState', 'left'],
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: 'paneA', pin: false },
        sync: false,
      })
    )

    const next = localReducer(
      state,
      overwriteData({
        data: {
          panes: {
            data: { paneA: { name: 'Pane A' } },
            paneState: { left: {} },
          },
        },
      })
    )

    expect(next.panes.paneState.left).toEqual({ open: 'paneA', pin: false })
  })
})

describe('localReducer overrideSync', () => {
  it('removes previously desynced paths when re-synced by server or local toggles', () => {
    let state = localReducer(
      undefined,
      mutateLocal({
        path: ['settings', 'sync', 'localOnly'],
        value: ['panes', 'paneState', 'right'],
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: 'stuckOpenPane', pin: false },
        sync: false,
      })
    )
    state = localReducer(
      state,
      mutateLocal({
        path: ['panes', 'paneState', 'right'],
        value: {},
        sync: false,
      })
    )

    const next = localReducer(
      state,
      overrideSync({
        pathsToSync: {
          panes: { left: ['panes', 'paneState', 'left'] },
        },
        desyncedPaths: {},
        dataState: {
          panes: {
            paneState: {
              left: {},
              right: { open: 'serverPane', pin: false },
            },
          },
        },
      })
    )

    expect(next.panes.paneState.left).toBeUndefined()
    expect(next.panes.paneState.right).toBeUndefined()
  })

  it('is a referential no-op when deleteLocal targets a missing path', () => {
    const state = localReducer(undefined, { type: 'init' })
    const next = localReducer(
      state,
      deleteLocal({ path: ['panes', 'paneState', 'left'] })
    )
    expect(next).toBe(state)
  })
})
