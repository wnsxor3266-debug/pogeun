import { createContext, useContext } from 'react'

export type Member = { id: string; email?: string; sessionId: string }
export type Account = {
  configured: boolean
  loading: boolean
  user: Member | null
  recovery: boolean
  callbackError: string
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  resend: (email: string) => Promise<void>
  verifyCode: (email: string, token: string, type: 'signup' | 'recovery') => Promise<void>
  requestReset: (email: string) => Promise<void>
  changePassword: (password: string) => Promise<void>
  signOut: () => Promise<void>
  deleteAccount: (password: string) => Promise<void>
}

export const AccountContext = createContext<Account | null>(null)
export function useAccount() {
  const value = useContext(AccountContext)
  if (!value) throw new Error('Missing AccountProvider')
  return value
}
