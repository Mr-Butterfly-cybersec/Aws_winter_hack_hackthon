/**
 * Plug-and-play API adapter for Ashwini Kumar Shivir (ASH).
 *
 * - When `VITE_USE_AWS_BACKEND !== 'true'` (default), all calls stay safely local
 *   in React/localStorage so the demo UI never fails without AWS credentials.
 * - When `VITE_USE_AWS_BACKEND === 'true'`, calls route to your deployed SAM
 *   HTTP API Gateway (Cognito JWT -> DynamoDB / S3 / SNS / Lex V2).
 */

export const AWS_CONFIG = {
  enabled: import.meta.env.VITE_USE_AWS_BACKEND === 'true',
  region: import.meta.env.VITE_AWS_REGION || 'ap-south-1',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, ''),
  userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || '',
  userPoolClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '',
}

export type EntityName =
  | 'members'
  | 'medicines'
  | 'records'
  | 'doctors'
  | 'allergies'
  | 'conditions'
  | 'cycles'
  | 'vitals'
  | 'alerts'
  | 'notes'

let authTokenProvider: () => Promise<string | null> | string | null = () => null
let activeHouseholdId = 'demo-household'

export function configureAuthTokenProvider(fn: () => Promise<string | null> | string | null) {
  authTokenProvider = fn
}

export function setActiveHouseholdId(id: string) {
  activeHouseholdId = id
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await authTokenProvider()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Household-Id': activeHouseholdId,
    ...(init.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${AWS_CONFIG.apiBaseUrl}${path}`, {
    ...init,
    headers,
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText)
    throw new Error(`API ${res.status}: ${errText}`)
  }
  return res.json() as Promise<T>
}

export const ashApi = {
  isEnabled: () => AWS_CONFIG.enabled && Boolean(AWS_CONFIG.apiBaseUrl),

  // Household name & metadata
  getHousehold: () => request<{ household: { id: string; name: string; primaryPhone?: string } }>('/household'),
  updateHousehold: (payload: { name: string; primaryPhone?: string; language?: 'en' | 'hi' }) =>
    request<{ household: { id: string; name: string } }>('/household', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Generic CRUD for all DynamoDB collections
  list: <T>(entity: EntityName, memberId?: string) =>
    request<{ items: T[]; count: number }>(
      `/${entity}${memberId && memberId !== 'all' ? `?memberId=${encodeURIComponent(memberId)}` : ''}`
    ),
  create: <T>(entity: EntityName, item: T) =>
    request<{ item: T }>(`/${entity}`, {
      method: 'POST',
      body: JSON.stringify(item),
    }),
  update: <T>(entity: EntityName, id: string, patch: Partial<T>) =>
    request<{ item: T }>(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  remove: (entity: EntityName, id: string) =>
    request<{ deleted: boolean; id: string }>(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Live DynamoDB analytics aggregation
  getAnalytics: (memberId = 'all') =>
    request<{
      computedAt: string
      summary: {
        memberCount: number
        activeMedicines: number
        medsTakenToday: number
        medsDueToday: number
        adherenceTodayPct: number
        lowSupplyCount: number
        recordsCount: number
        allergiesCount: number
        upcomingAppointments: number
        activeAlertRules: number
      }
      recordsByMember: Array<{ memberId: string; name: string; nameHi: string; count: number }>
    }>(`/analytics?memberId=${encodeURIComponent(memberId)}`),

  // S3 presigned document / member photo upload
  uploadFileToS3: async (file: File, folder: 'records' | 'photos', memberId?: string) => {
    const presign = await request<{ uploadUrl: string; viewUrl: string; key: string }>(
      '/uploads/presign',
      {
        method: 'POST',
        body: JSON.stringify({
          folder,
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          memberId,
        }),
      }
    )
    const putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    })
    if (!putRes.ok) {
      throw new Error(`S3 upload failed: ${putRes.status}`)
    }
    return presign
  },

  getViewUrl: (key: string) =>
    request<{ viewUrl: string; key: string }>(`/uploads/view?key=${encodeURIComponent(key)}`),

  // SNS SMS / Alexa reminders & Emergency SOS
  sendAlert: (payload: {
    memberName: string
    title: string
    channel: 'Alexa' | 'SMS' | 'Alexa + SMS'
    phoneNumber?: string
    message?: string
  }) =>
    request('/alerts/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  broadcastSos: (payload: { memberName: string; phone?: string; message?: string }) =>
    request('/alerts/sos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Amazon Lex V2 voice interpretation (EN / HI)
  interpretVoice: (payload: { text: string; language: 'en' | 'hi'; memberId?: string }) =>
    request<{ ok: boolean; source: string; intent: string; reply: string }>('/voice/interpret', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}
