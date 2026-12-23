import {
  createAsyncThunk,
  createSlice,
  isDraft,
  original,
} from '@reduxjs/toolkit'

import websocket from '../../utils/websockets'
import { overrideSync } from '../local/actions'

const areVersionsEqual = (v1, v2) => {
  if (v1 === v2) return true
  if (!v1 || !v2) return false
  const k1 = Object.keys(v1)
  const k2 = Object.keys(v2)
  if (k1.length !== k2.length) return false
  for (let i = 0; i < k1.length; i++) {
    const k = k1[i]
    if (v1[k] !== v2[k]) return false
  }
  return true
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

const deepMerge = (target, source) => {
  if (!source || typeof source !== 'object') return target
  const result = { ...(target || {}) }
  const sourceKeys = Object.keys(source)
  for (let i = 0; i < sourceKeys.length; i++) {
    const key = sourceKeys[i]
    const val = source[key]
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      result[key] = deepMerge(result[key], val)
    } else {
      result[key] = val
    }
  }
  return result
}

// True when a mutateData/overwriteData action would be ignored by the data
// reducer (versions already match). Other slices use this to skip reconciling.
export const isNoOpVersionedUpdate = (dataState, action) => {
  const isMutate = action.type === mutateData.type
  const isOverwrite = action.type === overwriteData.type
  if (!isMutate && !isOverwrite) return false
  const arg = action.payload || {}
  const versions = arg.versions || {}
  if (isMutate && arg.data?.data_name == null) return true
  if (isOverwrite && Boolean(arg.forceOverwrite)) return false
  return areVersionsEqual(versions, dataState?.versions)
}

// Plain (non-proxy) view of the pre-update state. Avoids Immer proxy overhead
// for large slices and keeps values safe to pass to deferred actions.
const baseOf = (state) => (isDraft(state) ? original(state) : state)

const extractDesynced = (syncObj) => {
  const desynced = {}
  if (!syncObj || typeof syncObj !== 'object') return desynced
  for (const [k, v] of Object.entries(syncObj)) {
    if (v && !v.value && v.data) {
      desynced[k] = v.data
    }
  }
  return desynced
}

const applyVersionedUpdate = (
  state,
  action,
  payloadData,
  versions,
  newLocalVersions,
  noOperation
) => {
  // Check if the new localVersions match the passed versions and fix errors by syncing with the server.
  if (!areVersionsEqual(versions, newLocalVersions)) {
    action.asyncDispatch?.(
      sendCommand({
        command: 'get_session_data',
        data: { data_versions: newLocalVersions },
      })
    )
  }
  // Apply any mutation/overwrite if the resulting output is not a noop
  if (!noOperation) {
    const versionKeys = Object.keys(versions)
    const base = baseOf(state)
    const nextState = {}
    for (let i = 0; i < versionKeys.length; i++) {
      const k = versionKeys[i]
      nextState[k] = payloadData[k] !== undefined ? payloadData[k] : base[k]
    }
    nextState.versions = newLocalVersions
    return nextState
  }
  return state
}

export const sendCommand = createAsyncThunk(
  'data/sendCommand',
  async (arg, { getState }) => {
    const localVersions = getState()?.data?.versions
    const fullArg = assocPath(['data', 'data_versions'], localVersions, arg)
    websocket.send(fullArg)
  }
)

const toggleLoadingFx = (action, value) => {
  const url = action.meta?.arg?.url || ''
  return url.includes('/get_session_data/')
    ? (state) => ({ ...state, ignore: { ...state.ignore, loading: value } })
    : (state) => state
}

export const dataSlice = createSlice({
  name: 'data',
  initialState: {
    settings: {},
    categories: {},
    appBar: {},
    versions: {},
    arcs: {},
    nodes: {},
    geos: {},
    stats: {},
    globalOutputs: {},
    ignore: {},
    associated: {},
  },
  reducers: {
    clearVersions: (state) => {
      state.versions = {}
    },
    // Synchronous reducers so back-to-back WebSocket mutations/overwrites always
    // apply against the latest committed state instead of a stale async snapshot.
    mutateData: (state, action) => {
      const arg = action.payload || {}
      const localVersions = state.versions
      const versions = arg.versions || {}
      const data_name = arg.data?.data_name
      if (areVersionsEqual(versions, localVersions) || data_name == null) {
        return applyVersionedUpdate(
          state,
          action,
          {},
          versions,
          localVersions,
          true
        )
      }
      const mutation = arg.data || {}
      const mutatedSlice = assocPath(
        mutation.data_path,
        mutation.data_value,
        baseOf(state)[data_name]
      )
      const newLocalVersions = {}
      const vKeys = Object.keys(versions)
      for (let i = 0; i < vKeys.length; i++) {
        const k = vKeys[i]
        if (localVersions && k in localVersions) {
          newLocalVersions[k] = localVersions[k]
        }
      }
      if (data_name in versions) {
        newLocalVersions[data_name] = versions[data_name]
      }
      return applyVersionedUpdate(
        state,
        action,
        { [data_name]: mutatedSlice },
        versions,
        newLocalVersions,
        false
      )
    },
    overwriteData: (state, action) => {
      const arg = action.payload || {}
      const localVersions = state.versions
      const versions = arg.versions || {}
      const forceOverwrite = Boolean(arg.forceOverwrite)
      if (areVersionsEqual(versions, localVersions) && !forceOverwrite) {
        return applyVersionedUpdate(
          state,
          action,
          {},
          versions,
          localVersions,
          true
        )
      }
      const data = arg.data || {}

      if ('settings' in data) {
        // Plain snapshot: `overrideSync` is dispatched after this reducer
        // returns, when any draft proxies would already be revoked.
        const snapshot = baseOf(state)
        const desyncedPaths = extractDesynced(data.settings?.sync)
        const pathsToSync = extractDesynced(snapshot.settings?.sync)

        const dataState = { ...snapshot }
        for (const k of Object.keys(data)) {
          dataState[k] =
            typeof data[k] === 'object' &&
            data[k] !== null &&
            !Array.isArray(data[k])
              ? deepMerge(snapshot[k] || {}, data[k])
              : data[k]
        }

        action.asyncDispatch?.(
          overrideSync({
            pathsToSync,
            desyncedPaths,
            dataState,
          })
        )
      }

      const newLocalVersions = {}
      const vKeys = Object.keys(versions)
      for (let i = 0; i < vKeys.length; i++) {
        const k = vKeys[i]
        if (localVersions && k in localVersions) {
          newLocalVersions[k] = localVersions[k]
        }
      }
      const dataKeys = Object.keys(data)
      for (let i = 0; i < dataKeys.length; i++) {
        const k = dataKeys[i]
        if (k in versions) {
          newLocalVersions[k] = versions[k]
        }
      }

      return applyVersionedUpdate(
        state,
        action,
        data,
        versions,
        newLocalVersions,
        false
      )
    },
  },
  extraReducers: (builder) => {
    // Data fetching
    builder.addCase(sendCommand.pending, (state, action) => {
      return toggleLoadingFx(action, true)(state)
    })
    builder.addCase(sendCommand.fulfilled, (state, action) => {
      return toggleLoadingFx(action, false)(state)
    })
    builder.addCase(sendCommand.rejected, (state, action) => {
      console.error('Unable to fetch data from session')
      return toggleLoadingFx(action, false)(state)
    })
  },
})

export const { clearVersions, mutateData, overwriteData } = dataSlice.actions

export default dataSlice.reducer
