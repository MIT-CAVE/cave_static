import { createSlice } from '@reduxjs/toolkit'

import { overrideSync } from './actions'
import globalOutputsReducer from './globalOutputsSlice'
import mapReducer from './mapSlice'
import settingsReducer, { initialState } from './settingsSlice'

import { paneId } from '../../utils/enums'
import { sendCommand, mutateData, overwriteData } from '../data'

const BUILTIN_PANES = new Set([paneId.SESSION, paneId.APP_SETTINGS])
const PANE_SIDES = ['left', 'right', 'center']

const isPathDesynced = (syncPaths, path) => {
  const joined = path.join(',')
  return syncPaths.some((sub) => {
    if (!Array.isArray(sub)) return false
    const prefix = sub.join(',')
    return joined === prefix || joined.startsWith(`${prefix},`)
  })
}

const getPath = (obj, path) => {
  if (!obj || !path) return undefined
  let current = obj
  for (let i = 0; i < path.length; i++) {
    if (current == null) return undefined
    current = current[path[i]]
  }
  return current
}

const assocPath = (path, value, obj) => {
  if (!path || path.length === 0) return value
  const [head, ...tail] = path
  if (tail.length === 0) {
    if (Array.isArray(obj)) {
      const copy = [...obj]
      copy[head] = value
      return copy
    }
    return { ...obj, [head]: value }
  }
  const nextObj = obj && typeof obj === 'object' ? obj[head] : undefined
  const child = assocPath(
    tail,
    value,
    typeof nextObj === 'object' && nextObj !== null
      ? nextObj
      : typeof tail[0] === 'number'
        ? []
        : {}
  )
  if (Array.isArray(obj)) {
    const copy = [...obj]
    copy[head] = child
    return copy
  }
  return { ...obj, [head]: child }
}

const dissocPath = (path, obj) => {
  if (!obj || !path || path.length === 0) return obj
  const [head, ...tail] = path
  if (tail.length === 0) {
    if (Array.isArray(obj)) {
      const copy = [...obj]
      copy.splice(head, 1)
      return copy
    }
    if (!(head in obj)) return obj
    const copy = { ...obj }
    delete copy[head]
    return copy
  }
  if (obj[head] == null || typeof obj[head] !== 'object') return obj
  const child = dissocPath(tail, obj[head])
  if (child === obj[head]) return obj
  if (Array.isArray(obj)) {
    const copy = [...obj]
    copy[head] = child
    return copy
  }
  return { ...obj, [head]: child }
}

const reconcileLocalState = (localState, serverData) => {
  if (!localState || !serverData) return localState

  let nextState = localState

  // 1. Reconcile current page against server pages or appBar
  if (nextState.pages?.currentPage) {
    const serverPages = serverData.pages?.data || serverData.appBar?.data
    if (serverPages && Object.keys(serverPages).length > 0) {
      if (!serverPages[nextState.pages.currentPage]) {
        nextState = dissocPath(['pages', 'currentPage'], nextState)
      }
    }
  }

  // 2. Reconcile maps (stale map controls / viewports)
  if (nextState.maps?.data && serverData.maps?.data) {
    const validMaps = serverData.maps.data
    const localMapIds = Object.keys(nextState.maps.data)
    for (let i = 0; i < localMapIds.length; i++) {
      const mapId = localMapIds[i]
      if (!validMaps[mapId]) {
        nextState = dissocPath(['maps', 'data', mapId], nextState)
      }
    }
  }

  // 3. Reconcile panes (exempt built-in client panes like session/settings)
  if (nextState.panes?.paneState && serverData.panes) {
    const syncPaths = Object.values(nextState.settings?.sync ?? {})
    const validPanes = serverData.panes.data
    const hasServerPaneState = serverData.panes.paneState != null
    for (let i = 0; i < PANE_SIDES.length; i++) {
      const side = PANE_SIDES[i]
      const localSide = nextState.panes.paneState[side]
      if (localSide === undefined) continue
      const open = localSide?.open
      const isBuiltin = open && BUILTIN_PANES.has(open)
      const isDesynced = isPathDesynced(syncPaths, ['panes', 'paneState', side])
      if (!isDesynced && !isBuiltin && hasServerPaneState) {
        // Synced side: drop any lingering local override (e.g. `{}` left after
        // closing the Session pane while loading, or a stale open pane) so it
        // cannot shadow server `paneState`.
        nextState = dissocPath(['panes', 'paneState', side], nextState)
      } else if (
        validPanes &&
        open &&
        !isBuiltin &&
        (side !== 'center' || localSide?.type === 'pane') &&
        !validPanes[open]
      ) {
        nextState = isDesynced
          ? dissocPath(['panes', 'paneState', side, 'open'], nextState)
          : dissocPath(['panes', 'paneState', side], nextState)
      }
    }
  }

  // 4. Reconcile draggables
  if (nextState.draggables?.data && serverData.draggables?.data) {
    const validDraggables = serverData.draggables.data
    const localDraggableIds = Object.keys(nextState.draggables.data)
    for (let i = 0; i < localDraggableIds.length; i++) {
      const dragId = localDraggableIds[i]
      if (!validDraggables[dragId]) {
        nextState = dissocPath(['draggables', 'data', dragId], nextState)
      }
    }
  }

  return nextState
}

const localSlice = createSlice({
  name: 'local',
  initialState: {},
  reducers: {
    //expects {path: [...], value: any, sync: bool}
    mutateLocal: (state, action) => {
      if (action.payload.sync !== true) {
        return assocPath(action.payload.path, action.payload.value, state)
      } else {
        const path = action.payload.path || []
        if (typeof action.asyncDispatch === 'function') {
          action.asyncDispatch(
            sendCommand({
              command: 'mutate_session',
              data: {
                data_name: path[0],
                data_path: path.slice(1),
                data_value: action.payload.value,
                mutation_type: 'mutate',
              },
            })
          )
        }
        return state
      }
    },
    deleteLocal: (state, action) => {
      return dissocPath(action.payload.path, state)
    },
  },
  extraReducers: (builder) => {
    builder.addCase(overrideSync, (state, action) => {
      let nextState = { ...state, settings: initialState }
      const { pathsToSync, desyncedPaths, dataState } = action.payload || {}
      // Remove all previously desynced paths (from both the previous server
      // sync config and any client-side sync toggles) so re-synced paths do
      // not keep shadowing server state.
      if (pathsToSync && typeof pathsToSync === 'object') {
        const prevGroupKeys = Object.keys(pathsToSync)
        for (let i = 0; i < prevGroupKeys.length; i++) {
          const paths = pathsToSync[prevGroupKeys[i]]
          if (paths && typeof paths === 'object') {
            const pathKeys = Object.keys(paths)
            for (let j = 0; j < pathKeys.length; j++) {
              const path = paths[pathKeys[j]]
              if (path) {
                nextState = dissocPath(path, nextState)
              }
            }
          }
        }
      }
      if (state.settings?.sync && typeof state.settings.sync === 'object') {
        const prevLocalPaths = Object.values(state.settings.sync)
        for (let i = 0; i < prevLocalPaths.length; i++) {
          if (prevLocalPaths[i]) {
            nextState = dissocPath(prevLocalPaths[i], nextState)
          }
        }
      }
      if (desyncedPaths) {
        // Now seed all newly desynced paths from server data
        const desyncedGroupKeys = Object.keys(desyncedPaths)
        for (let i = 0; i < desyncedGroupKeys.length; i++) {
          const key = desyncedGroupKeys[i]
          const paths = desyncedPaths[key]
          if (paths && typeof paths === 'object') {
            const nameKeys = Object.keys(paths)
            for (let j = 0; j < nameKeys.length; j++) {
              const name = nameKeys[j]
              const path = paths[name]
              if (path) {
                nextState = assocPath(
                  ['settings', 'sync', key + name],
                  path,
                  nextState
                )
                nextState = assocPath(path, getPath(dataState, path), nextState)
              }
            }
          }
        }
      }
      // Seeded desynced paths come straight from server data, so prune them
      // against the same data using the NEW sync config (the reconcile that
      // ran for this payload only saw the previous one).
      return reconcileLocalState(nextState, dataState)
    })
    builder.addCase(overwriteData, (state, action) => {
      return reconcileLocalState(state, action.payload?.data)
    })
    builder.addCase(mutateData, (state, action) => {
      const mutation = action.payload?.data
      if (!mutation?.data_name) return state
      const { data_name, data_path = [], data_value } = mutation
      if (data_name === 'panes' && data_path[0] === 'paneState') {
        if (!state.panes?.paneState) return state
        const syncPaths = Object.values(state.settings?.sync ?? {})
        const sides = data_path.length >= 2 ? [data_path[1]] : PANE_SIDES
        let nextState = state
        for (let i = 0; i < sides.length; i++) {
          const side = sides[i]
          const localSide = nextState.panes?.paneState?.[side]
          if (localSide === undefined) continue
          const isBuiltin = localSide?.open && BUILTIN_PANES.has(localSide.open)
          const isDesynced = isPathDesynced(syncPaths, [
            'panes',
            'paneState',
            side,
          ])
          if (!isDesynced && !isBuiltin) {
            nextState = dissocPath(['panes', 'paneState', side], nextState)
          }
        }
        return nextState
      }
      if (data_path.length === 0) {
        return reconcileLocalState(state, { [data_name]: data_value })
      }
      if (data_path.length === 1 && data_path[0] === 'data') {
        return reconcileLocalState(state, { [data_name]: { data: data_value } })
      }
      return state
    })
  },
})

const finalReducer = (state = {}, action) => {
  const prevGlobalOutputs = state.globalOutputs
  const prevMaps = state.maps
  const prevSettings = state.settings

  const nextGlobalOutputs = globalOutputsReducer(prevGlobalOutputs, action)
  const nextMaps = mapReducer(prevMaps, action)
  const nextSettings = settingsReducer(prevSettings, action)

  let intermediateState = state
  if (
    nextGlobalOutputs !== prevGlobalOutputs ||
    nextMaps !== prevMaps ||
    nextSettings !== prevSettings
  ) {
    intermediateState = {
      ...state,
      globalOutputs: nextGlobalOutputs,
      maps: nextMaps,
      settings: nextSettings,
    }
  }

  return localSlice.reducer(intermediateState, action)
}

export const { mutateLocal, deleteLocal } = localSlice.actions

export default finalReducer
