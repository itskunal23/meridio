import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from './api'

interface Auth {
  /** undefined while the first check is in flight, null when signed out. */
  user: { email: string } | null | undefined
  signIn: (mode: 'login' | 'signup', email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Auth['user']>(undefined)

  useEffect(() => {
    api<{ user: { email: string } | null }>('/me')
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
  }, [])

  const signIn = useCallback<Auth['signIn']>(async (mode, email, password) => {
    const r = await api<{ user: { email: string } }>(`/auth/${mode}`, { method: 'POST', body: { email, password } })
    setUser(r.user)
  }, [])

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST', body: {} }).catch(() => undefined)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, signIn, signOut }), [user, signIn, signOut])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const a = useContext(Ctx)
  if (!a) throw new Error('useAuth outside AuthProvider')
  return a
}
