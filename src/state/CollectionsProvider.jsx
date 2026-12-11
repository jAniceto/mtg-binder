import { useEffect, useMemo, useReducer, useState } from 'react'
import { CollectionsContext } from './context.js'
import { reducer } from './reducer.js'
import { loadState, saveState } from './storage.js'

const SAVE_DELAY_MS = 300

export default function CollectionsProvider({ children }) {
  const [loaded] = useState(loadState)
  const [state, dispatch] = useReducer(reducer, loaded.state)
  const [loadProblem, setLoadProblem] = useState(loaded.problem)
  const [saveError, setSaveError] = useState(null)

  // Save shortly after each change.
  useEffect(() => {
    const id = setTimeout(() => setSaveError(saveState(state)), SAVE_DELAY_MS)
    return () => clearTimeout(id)
  }, [state])

  const value = useMemo(
    () => ({
      state,
      dispatch,
      activeCollection: state.collections.find((c) => c.id === state.activeCollectionId),
      storageNotice: saveError ?? loadProblem,
      dismissStorageNotice: () => {
        setLoadProblem(null)
        setSaveError(null)
      },
    }),
    [state, saveError, loadProblem],
  )

  return <CollectionsContext.Provider value={value}>{children}</CollectionsContext.Provider>
}
