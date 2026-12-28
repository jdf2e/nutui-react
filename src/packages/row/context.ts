import { createContext } from 'react'

export const DataContext = createContext<{
  gutter?: number | string
  rtl?: boolean
}>({})
