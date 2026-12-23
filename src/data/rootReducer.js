import { combineReducers } from '@reduxjs/toolkit'

import dataReducer, { isNoOpVersionedUpdate } from './data'
import localReducer from './local'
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
  return next
}

export default rootReducer
