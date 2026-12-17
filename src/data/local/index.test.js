import { describe, expect, it } from 'vitest'

import localReducer, { mutateLocal } from '.'

import { paneId } from '../../utils/enums'
import { overwriteData } from '../data'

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

    const next = localReducer(state, {
      type: overwriteData.fulfilled.type,
      payload: {
        data: {
          panes: {
            data: { customPane: { name: 'Custom' } },
          },
        },
      },
    })

    expect(next.panes.paneState.left.open).toBe(paneId.SESSION)
    expect(next.panes.paneState.right.open).toBe(paneId.APP_SETTINGS)
  })

  it('clears stale custom panes missing from server data', () => {
    const state = localReducer(
      undefined,
      mutateLocal({
        path: ['panes', 'paneState', 'left'],
        value: { open: 'removedPane', pin: false },
        sync: false,
      })
    )

    const next = localReducer(state, {
      type: overwriteData.fulfilled.type,
      payload: {
        data: {
          panes: {
            data: { customPane: { name: 'Custom' } },
          },
        },
      },
    })

    expect(next.panes.paneState.left.open).toBeUndefined()
  })
})
