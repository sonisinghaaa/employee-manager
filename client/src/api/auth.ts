// The auth endpoints, as plain functions. Components never build URLs themselves.

import { api, type Session } from './client'

export interface SignupInput {
  name: string
  email: string
  password: string
}

export async function loginRequest(email: string, password: string): Promise<Session> {
  const { data } = await api.post<Session>('/auth/login', { email, password })
  return data
}

export async function signupRequest(input: SignupInput): Promise<Session> {
  const { data } = await api.post<Session>('/auth/signup', input)
  return data
}

// The server revokes the refresh token and deletes the cookie.
export async function logoutRequest(): Promise<void> {
  await api.post('/auth/logout')
}
