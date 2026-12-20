/**
 * Plug-and-play API adapter for Ashwini Kumar Shivir.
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
  ocrFallbackUrl: (import.meta.env.VITE_OCR_FALLBACK_URL || 'http://localhost:8787').replace(/\/$/, ''),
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

export function toE164Phone(raw?: string): string | undefined {
  if (!raw) return undefined
  const cleaned = raw.replace(/[\s\-()]/g, '')
  if (!cleaned) return undefined
  if (cleaned.startsWith('+')) return cleaned
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`
  return `+${cleaned}`
}

export interface ExtractedAllergyHint {
  allergen: string
  type?: 'Medicine' | 'Food' | 'Environmental' | 'Vaccine'
  severity?: 'Mild' | 'Moderate' | 'Severe'
  reaction?: string
}

export interface ExtractedMedicineHint {
  name: string
  dosage?: string
  frequency?: string
  purpose?: string
}

export interface ExtractedLabData {
  memberId?: string
  patientName?: string
  category?: 'Lab Report' | 'Prescription' | 'Imaging' | 'Vaccination' | 'Vet Record'
  provider?: string
  date?: string
  summary?: string
  vitals?: {
    date?: string
    systolic?: number
    diastolic?: number
    sugar?: number
    heartRate?: number
    weight?: number
  }
  markers?: Array<{
    name: string
    value: number
    unit: string
    normalRange: string
    status: 'normal' | 'borderline' | 'high' | 'low'
  }>
  detectedAllergies?: ExtractedAllergyHint[]
  detectedMedications?: ExtractedMedicineHint[]
  warnings?: string[]
  source?: string
}

export interface ExtractionJobResponse {
  jobId: string
  invocationArn?: string
  memberId?: string
  recordId?: string
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'SKIPPED'
  extracted?: ExtractedLabData
  error?: string
}

const VALID_RECORD_CATEGORIES = new Set<NonNullable<ExtractedLabData['category']>>([
  'Lab Report',
  'Prescription',
  'Imaging',
  'Vaccination',
  'Vet Record',
])

const VALID_MARKER_STATUSES = new Set<'normal' | 'borderline' | 'high' | 'low'>([
  'normal',
  'borderline',
  'high',
  'low',
])

function toPositiveNumber(val: unknown): number | undefined {
  if (val === null || val === undefined || val === '') return undefined
  if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : undefined
  const m = String(val).replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  if (!m) return undefined
  const n = Number(m[0])
  return Number.isFinite(n) && n > 0 ? n : undefined
}

function toFiniteNumber(val: unknown): number | undefined {
  if (val === null || val === undefined || val === '') return undefined
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined
  const m = String(val).replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  if (!m) return undefined
  const n = Number(m[0])
  return Number.isFinite(n) ? n : undefined
}

/**
 * Normalizes YYYY-MM-DD, DD/MM/YYYY, or DD-MM-YYYY (common in Indian lab PDFs) -> YYYY-MM-DD.
 */
export function normalizeReportDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const s = raw.trim()
  if (!s) return undefined
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (dmy) {
    const [, dd, mm, yyyy] = dmy
    const mNum = Number(mm)
    const dNum = Number(dd)
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`
    }
  }
  const parsed = new Date(s)
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear()
    const mm = String(parsed.getMonth() + 1).padStart(2, '0')
    const dd = String(parsed.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }
  return undefined
}

/**
 * Infers normal / high / low status when the report gives a numeric range without an explicit flag.
 */
export function inferMarkerStatus(
  value: number,
  normalRange: string
): 'normal' | 'borderline' | 'high' | 'low' {
  const r = normalRange.replace(/,/g, '').trim()
  if (!r) return 'normal'
  const rangeMatch = r.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/i)
  if (rangeMatch) {
    const lo = Number(rangeMatch[1])
    const hi = Number(rangeMatch[2])
    if (value < lo) return 'low'
    if (value > hi) return 'high'
    return 'normal'
  }
  const ltMatch = r.match(/(?:<|≤|below|less than)\s*(\d+(?:\.\d+)?)/i)
  if (ltMatch) {
    const max = Number(ltMatch[1])
    return value > max ? 'high' : 'normal'
  }
  const gtMatch = r.match(/(?:>|≥|above|greater than)\s*(\d+(?:\.\d+)?)/i)
  if (gtMatch) {
    const min = Number(gtMatch[1])
    return value < min ? 'low' : 'normal'
  }
  return 'normal'
}

/**
 * Strictly validates and normalizes BDA / Bedrock JSON (supports camelCase or snake_case,
 * numeric strings, Indian DD/MM/YYYY dates, and deduplicates markers).
 */
export function normalizeExtractedLabData(
  rawInput: unknown,
  fallbackMemberId?: string
): ExtractedLabData {
  const raw =
    rawInput && typeof rawInput === 'object' ? (rawInput as Record<string, unknown>) : {}
  const inner =
    raw.extracted && typeof raw.extracted === 'object'
      ? (raw.extracted as Record<string, unknown>)
      : raw

  const rawCat = String(inner.category || '').trim() as NonNullable<ExtractedLabData['category']>
  const category = VALID_RECORD_CATEGORIES.has(rawCat) ? rawCat : undefined
  const date = normalizeReportDate(inner.date ?? inner.report_date ?? inner.reportDate)
  const provider = String(inner.provider ?? inner.lab_name ?? inner.labName ?? '').trim() || undefined
  const patientName =
    String(inner.patientName ?? inner.patient_name ?? '').trim() || undefined
  const memberId =
    String(inner.memberId ?? inner.member_id ?? fallbackMemberId ?? '').trim() || undefined
  const summary = String(inner.summary ?? inner.notes ?? '').trim() || undefined

  const rawVitals = (inner.vitals && typeof inner.vitals === 'object'
    ? inner.vitals
    : {}) as Record<string, unknown>
  const vitals: NonNullable<ExtractedLabData['vitals']> = {}
  const sys = toPositiveNumber(rawVitals.systolic ?? rawVitals.bp_systolic)
  const dia = toPositiveNumber(rawVitals.diastolic ?? rawVitals.bp_diastolic)
  const sug = toPositiveNumber(rawVitals.sugar ?? rawVitals.fasting_sugar ?? rawVitals.glucose)
  const hr = toPositiveNumber(rawVitals.heartRate ?? rawVitals.heart_rate ?? rawVitals.pulse)
  const wt = toPositiveNumber(rawVitals.weight ?? rawVitals.weight_kg ?? rawVitals.weightKg)
  if (sys && sys <= 300) vitals.systolic = sys
  if (dia && dia <= 200) vitals.diastolic = dia
  if (sug && sug <= 1000) vitals.sugar = sug
  if (hr && hr <= 260) vitals.heartRate = hr
  if (wt && wt <= 400) vitals.weight = wt
  const vDate = normalizeReportDate(rawVitals.date) || date
  if (Object.keys(vitals).length > 0 && vDate) vitals.date = vDate

  const rawMarkers = Array.isArray(inner.markers)
    ? inner.markers
    : Array.isArray(inner.biomarkers)
    ? inner.biomarkers
    : []
  const seen = new Set<string>()
  const markers: NonNullable<ExtractedLabData['markers']> = []
  for (const item of rawMarkers) {
    if (!item || typeof item !== 'object') continue
    const mk = item as Record<string, unknown>
    const name = String(mk.name ?? mk.test ?? mk.parameter ?? '').trim().slice(0, 80)
    const value = toFiniteNumber(mk.value ?? mk.result)
    if (!name || value === undefined) continue
    const dedupeKey = name.toLowerCase()
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    const unit = String(mk.unit ?? mk.units ?? '').trim().slice(0, 32)
    const normalRange = String(mk.normalRange ?? mk.normal_range ?? mk.reference_range ?? '').trim().slice(0, 48)
    const rawStatus = String(mk.status ?? '').toLowerCase().trim()
    const status = VALID_MARKER_STATUSES.has(rawStatus as 'normal' | 'borderline' | 'high' | 'low')
      ? (rawStatus as 'normal' | 'borderline' | 'high' | 'low')
      : inferMarkerStatus(value, normalRange)
    markers.push({ name, value, unit, normalRange, status })
  }

  const detectedAllergies: ExtractedAllergyHint[] = Array.isArray(inner.detectedAllergies ?? inner.allergies)
    ? ((inner.detectedAllergies ?? inner.allergies) as unknown[])
        .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
        .map((a) => ({
          allergen: String(a.allergen ?? a.name ?? '').trim().slice(0, 80),
          type: (['Medicine', 'Food', 'Environmental', 'Vaccine'].includes(String(a.type))
            ? String(a.type)
            : 'Medicine') as ExtractedAllergyHint['type'],
          severity: (['Mild', 'Moderate', 'Severe'].includes(String(a.severity))
            ? String(a.severity)
            : 'Moderate') as ExtractedAllergyHint['severity'],
          reaction: String(a.reaction ?? '').trim().slice(0, 120) || undefined,
        }))
        .filter((a) => a.allergen.length > 0)
    : []

  const detectedMedications: ExtractedMedicineHint[] = Array.isArray(inner.detectedMedications ?? inner.medications)
    ? ((inner.detectedMedications ?? inner.medications) as unknown[])
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m) => ({
          name: String(m.name ?? m.medicine ?? '').trim().slice(0, 80),
          dosage: String(m.dosage ?? m.dose ?? '').trim().slice(0, 40) || undefined,
          frequency: String(m.frequency ?? '').trim().slice(0, 60) || undefined,
          purpose: String(m.purpose ?? '').trim().slice(0, 120) || undefined,
        }))
        .filter((m) => m.name.length > 0)
    : []

  const warnings = Array.isArray(inner.warnings)
    ? inner.warnings.map((w) => String(w).trim()).filter(Boolean)
    : []

  const source = typeof inner.source === 'string' && inner.source.trim() ? inner.source.trim() : undefined

  return {
    ...(memberId ? { memberId } : {}),
    ...(patientName ? { patientName } : {}),
    ...(category ? { category } : {}),
    ...(provider ? { provider } : {}),
    ...(date ? { date } : {}),
    ...(summary ? { summary } : {}),
    ...(Object.keys(vitals).length > 0 ? { vitals } : {}),
    markers,
    ...(detectedAllergies.length > 0 ? { detectedAllergies } : {}),
    ...(detectedMedications.length > 0 ? { detectedMedications } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
    ...(source ? { source } : {}),
  }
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

  broadcastSos: (payload: {
    memberName: string
    phone?: string
    phoneNumber?: string
    channel?: 'Alexa' | 'SMS' | 'Alexa + SMS'
    message?: string
  }) =>
    request('/alerts/sos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAlertLogs: () =>
    request<{
      items: Array<{
        id: string
        timestamp: string
        memberName: string
        channel: 'Alexa' | 'SMS' | 'Email' | 'Alexa + SMS'
        message: string
        status: 'Simulated' | 'Demo' | 'Sent' | 'Acknowledged' | 'Logged'
      }>
    }>('/alerts/logs'),

  // Lambda + SMTP (Nodemailer) direct email alert delivery
  sendEmailAlert: (payload: {
    toEmail: string
    memberName: string
    subject: string
    message: string
    priority?: 'normal' | 'urgent'
  }) =>
    request<{ ok: boolean; messageId?: string; toEmail?: string; source?: string }>(
      '/alerts/email',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Amazon Lex V2 voice interpretation (EN / HI)
  interpretVoice: (payload: { text: string; language: 'en' | 'hi'; memberId?: string }) =>
    request<{ ok: boolean; source: string; intent: string; reply: string }>('/voice/interpret', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Amazon Bedrock Data Automation (BDA) lab report extraction
  startExtraction: (payload: {
    s3Key: string
    memberId: string
    memberName?: string
    recordId: string
    scan?: boolean
  }) =>
    request<ExtractionJobResponse>('/records/extract', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getExtractionStatus: (jobId: string) =>
    request<ExtractionJobResponse>(`/records/extract/${encodeURIComponent(jobId)}`),

  getLatestExtraction: (recordId: string) =>
    request<ExtractionJobResponse>(`/records/extract?recordId=${encodeURIComponent(recordId)}`),

  // Local Baidu Unlimited-OCR fallback (zero AWS dependency — used automatically if BDA fails)
  extractWithUnlimitedOcr: async (payload: {
    file: File | Blob
    fileName: string
    contentType?: string
    memberId: string
    memberName?: string
    recordId: string
  }): Promise<ExtractionJobResponse> => {
    const fileBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('Could not read file for local OCR.'))
      reader.readAsDataURL(payload.file)
    })
    const res = await fetch(`${AWS_CONFIG.ocrFallbackUrl}/ocr/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileBase64,
        fileName: payload.fileName,
        contentType: payload.contentType || payload.file.type || '',
        memberId: payload.memberId,
        memberName: payload.memberName,
        recordId: payload.recordId,
      }),
    })
    if (!res.ok) {
      const txt = await res.text().catch(() => res.statusText)
      throw new Error(`Unlimited-OCR ${res.status}: ${txt}`)
    }
    return res.json() as Promise<ExtractionJobResponse>
  },
}
