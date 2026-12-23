import { combineReducers } from '@reduxjs/toolkit'

import dataReducer, { isNoOpVersionedUpdate, mutateData } from './data'
import localReducer, { reconcileLocalState } from './local'
import utilitiesReducer from './utilities'

const combined = combineReducers({
  data: dataReducer,
  local: localReducer,
  utilities: utilitiesReducer,
})

// Version-matched (no-op) data messages must not reconcile or prune local
// state, since the data slice itself ignores them.
const rootReducer = (state, action) => {
  const next = combined(state, action)
  if (state && isNoOpVersionedUpdate(state.data, action)) {
    return next.local === state.local ? next : { ...next, local: state.local }
  }
  // Deep server mutations (e.g. removing `panes.data.myPane`) can invalidate
  // local state that the local slice cannot see, so prune against the result.
  const mutation = action.type === mutateData.type && action.payload?.data
  if (
    mutation?.data_name != null &&
    mutation.data_path?.[0] === 'data' &&
    mutation.data_path.length > 1 &&
    next.data !== state?.data
  ) {
    const local = reconcileLocalState(next.local, {
      [mutation.data_name]: next.data[mutation.data_name],
    })
    return local === next.local ? next : { ...next, local }
  }
  return next
}

export default rootReducer
