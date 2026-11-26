import { createContext, useContext, type ReactNode } from 'react'

import { useLifestyleStorage } from '../hooks/useLifestyleStorage'

const LifestyleContext = createContext<ReturnType<typeof useLifestyleStorage> | null>(null)

export function LifestyleProvider({ children }: { children: ReactNode }) {
  const storage = useLifestyleStorage()
  return <LifestyleContext.Provider value={storage}>{children}</LifestyleContext.Provider>
}

export function useLifestyleContext() {
  const context = useContext(LifestyleContext)
  if (!context) {
    throw new Error('useLifestyleContext must be used within a LifestyleProvider')
  }
  return context
}
