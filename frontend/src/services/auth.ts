/**
 * Minimal browser-only Amazon Cognito auth for the Ashwini Kumar Shivir frontend.
 * Uses the Cognito Identity Provider REST API directly (no extra npm packages).
 *
 * Requires the SAM stack outputs:
 *   VITE_AWS_REGION, VITE_COGNITO_USER_POOL_ID, VITE_COGNITO_CLIENT_ID
 * and supports self sign-up + email verification via Cognito.
 */
import { AWS_CONFIG } from './api'

const SESSION_KEY = 'ash_cognito_session_v1'

export interface AuthSession {
  idToken: string
  accessToken: string
  refreshToken: string
  expiresAt: number
  email: string
  householdId: string
}

interface CognitoAuthResult {
  AccessToken?: string
  IdToken?: string
  RefreshToken?: string
  ExpiresIn?: number
}

interface CognitoResponse {
  AuthenticationResult?: CognitoAuthResult
  UserConfirmed?: boolean
  UserSub?: string
  CodeDeliveryDetails?: {
    Destination?: string
    DeliveryMedium?: string
    AttributeName?: string
  }
  message?: string
  __type?: string
}

function endpoint(): string {
  if (!AWS_CONFIG.userPoolClientId) {
    throw new Error('Missing VITE_COGNITO_CLIENT_ID. Copy the SAM output UserPoolClientId into Amplify env vars.')
  }
  const regionFromPool = (AWS_CONFIG.userPoolId || '').split('_')[0]
  const region = regionFromPool || AWS_CONFIG.region || 'ap-south-1'
  return `https://cognito-idp.${region}.amazonaws.com/`
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1]
    if (!part) return {}
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>
  } catch {
    return {}
  }
}

async function cognitoCall(target: string, body: Record<string, unknown>): Promise<CognitoResponse> {
  const res = await fetch(endpoint(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as CognitoResponse
  if (!res.ok) {
    const raw = data.message || data.__type || `HTTP ${res.status}`
    if (/UsernameExistsException/i.test(raw)) {
      throw new Error('An account with this email already exists. Sign in or use a different email.')
    }
    if (/CodeMismatchException|ExpiredCodeException/i.test(raw)) {
      throw new Error('That verification code is invalid or expired. Request a new code and try again.')
    }
    if (/InvalidPasswordException/i.test(raw)) {
      throw new Error('Password must be at least 8 characters and include uppercase, lowercase, and a number.')
    }
    if (/NotAuthorizedException|UserNotFoundException|InvalidParameterException/i.test(raw)) {
      throw new Error(
        'Sign-in failed: check the email/password and that the account is confirmed.'
      )
    }
    throw new Error(`Cognito error: ${raw}`)
  }
  return data
}

function toSession(result: CognitoAuthResult, previousRefreshToken = ''): AuthSession {
  const idToken = result.IdToken || ''
  const accessToken = result.AccessToken || ''
  const refreshToken = result.RefreshToken || previousRefreshToken
  if (!idToken || !accessToken) {
    throw new Error('Cognito did not return tokens. Confirm the user status is CONFIRMED and try again.')
  }
  const claims = decodeJwtPayload(idToken)
  return {
    idToken,
    accessToken,
    refreshToken,
    expiresAt: Date.now() + (result.ExpiresIn || 3600) * 1000,
    email: String(claims.email || claims['cognito:username'] || ''),
    householdId: String(
      claims['custom:householdId'] || claims.sub || claims.email || 'demo-household'
    ),
  }
}

function saveSession(session: AuthSession) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // ignore storage errors
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore storage errors
  }
}

function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    if (!parsed?.idToken || !parsed?.refreshToken) return null
    return parsed
  } catch {
    return null
  }
}

export function restoreSession(): AuthSession | null {
  return loadSession()
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  const data = await cognitoCall('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: AWS_CONFIG.userPoolClientId,
    AuthParameters: {
      USERNAME: email.trim(),
      PASSWORD: password,
    },
  })
  if (!data.AuthenticationResult) {
    throw new Error('Cognito did not complete sign-in. Confirm the user is CONFIRMED in the User Pool.')
  }
  const session = toSession(data.AuthenticationResult)
  saveSession(session)
  return session
}

let refreshInFlight: Promise<AuthSession> | null = null

async function refreshSession(session: AuthSession): Promise<AuthSession> {
  if (!session.refreshToken) throw new Error('Session expired. Please sign in again.')
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    const data = await cognitoCall('InitiateAuth', {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: AWS_CONFIG.userPoolClientId,
      AuthParameters: { REFRESH_TOKEN: session.refreshToken },
    })
    if (!data.AuthenticationResult) throw new Error('Could not refresh Cognito session.')
    const next = toSession(data.AuthenticationResult, session.refreshToken)
    saveSession(next)
    return next
  })()
  try {
    return await refreshInFlight
  } finally {
    refreshInFlight = null
  }
}

/**
 * Returns a valid ID token, refreshing it automatically 60 seconds before expiry.
 * Passed to configureAuthTokenProvider() so api.ts can attach `Authorization: Bearer <token>`.
 */
export async function getIdToken(): Promise<string | null> {
  let session = loadSession()
  if (!session) return null
  if (Date.now() > session.expiresAt - 60_000) {
    try {
      session = await refreshSession(session)
    } catch {
      clearSession()
      return null
    }
  }
  return session.idToken
}

export async function signUp(
  email: string,
  password: string
): Promise<{ needsConfirmation: boolean; destination?: string }> {
  const data = await cognitoCall('SignUp', {
    ClientId: AWS_CONFIG.userPoolClientId,
    Username: email.trim(),
    Password: password,
    UserAttributes: [{ Name: 'email', Value: email.trim() }],
  })
  return {
    needsConfirmation: data.UserConfirmed === false,
    destination: data.CodeDeliveryDetails?.Destination,
  }
}

export async function confirmSignUp(email: string, code: string): Promise<void> {
  await cognitoCall('ConfirmSignUp', {
    ClientId: AWS_CONFIG.userPoolClientId,
    Username: email.trim(),
    ConfirmationCode: code.trim(),
  })
}

export async function resendConfirmationCode(email: string): Promise<string | undefined> {
  const data = await cognitoCall('ResendConfirmationCode', {
    ClientId: AWS_CONFIG.userPoolClientId,
    Username: email.trim(),
  })
  return data.CodeDeliveryDetails?.Destination
}

export function signOut() {
  clearSession()
}
