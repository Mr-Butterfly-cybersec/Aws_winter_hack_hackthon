/**
 * Lambda handler for Amazon Bedrock Data Automation (BDA)
 * + Amazon Bedrock Converse normalization & resilient fallback for Ashwini Kumar Shivir.
 *
 * Routes:
 *   POST /records/extract  (also supports POST /bda/analyze, POST /records/analyze)
 *     Body: { s3Key: string, memberId: string, memberName?: string, recordId: string, scan?: boolean }
 *     - If scan === false: returns 200 { jobId: '', memberId, recordId, status: 'SKIPPED' }
 *     - Otherwise:         returns 202 { jobId, invocationArn, memberId, recordId, status: 'IN_PROGRESS' }
 *                          (or 200 COMPLETED immediately if BDA falls back to Bedrock Converse)
 *
 *   GET /records/extract/{jobId}  (also supports GET /bda/status/{invocationId})
 *     Returns: 200 { jobId, memberId, recordId, status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED', extracted?, error? }
 *
 *   GET /records/extract?recordId=<recordId>
 *     Recovers the most recent extraction job for a specific record (scoped to caller's household).
 */

import {
  BedrockDataAutomationRuntimeClient,
  GetDataAutomationStatusCommand,
  InvokeDataAutomationAsyncCommand,
} from '@aws-sdk/client-bedrock-data-automation-runtime'
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import {
  BUCKET_NAME,
  docClient,
  getHouseholdId,
  householdPk,
  json,
  newId,
  parseBody,
  TABLE_NAME,
} from '../shared/db.mjs'

const AWS_REGION = process.env.AWS_REGION || 'ap-south-1'
const BDA_PROJECT_ARN = process.env.BDA_PROJECT_ARN || ''
const BDA_PROFILE_ARN =
  process.env.BDA_PROFILE_ARN ||
  ''
const BDA_STAGE = process.env.BDA_STAGE || 'LIVE'
const BEDROCK_MODEL_ID = process.env.BEDROCK_MODEL_ID || 'apac.amazon.nova-lite-v1:0'
const BEDROCK_REGION = process.env.BEDROCK_REGION || AWS_REGION

const bdaClient = new BedrockDataAutomationRuntimeClient({ region: AWS_REGION })
const bedrockClient = new BedrockRuntimeClient({ region: BEDROCK_REGION })
const s3 = new S3Client({ region: AWS_REGION })

const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp'])
const IMAGE_FORMAT_MAP = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
}

const VALID_CATEGORIES = new Set([
  'Lab Report',
  'Prescription',
  'Imaging',
  'Vaccination',
  'Vet Record',
])

const VALID_STATUSES = new Set(['normal', 'borderline', 'high', 'low'])
const VALID_ALLERGY_TYPES = new Set(['Medicine', 'Food', 'Environmental', 'Vaccine'])
const VALID_SEVERITIES = new Set(['Mild', 'Moderate', 'Severe'])

const NORMALIZATION_PROMPT = `You are a medical lab report and prescription parser for a family health app.
Extract structured data from the provided document output and return ONLY valid JSON (no markdown fences, no commentary).

Schema:
{
  "patientName": "Patient name printed on the document, if visible (omit if absent)",
  "category": "Lab Report" | "Prescription" | "Imaging" | "Vaccination" | "Vet Record",
  "provider": "Lab, hospital, or clinic name (string)",
  "date": "YYYY-MM-DD (convert DD/MM/YYYY if needed; omit if unknown)",
  "summary": "1-2 short plain-language sentences summarizing key findings",
  "vitals": {
    "date": "YYYY-MM-DD",
    "systolic": number,
    "diastolic": number,
    "sugar": number,
    "heartRate": number,
    "weight": number
  },
  "markers": [
    {
      "name": "Standard short name e.g. LDL, HDL, HbA1c, Vitamin D, Hemoglobin, TSH, Creatinine, Ferritin, Fasting Glucose",
      "value": number,
      "unit": "mg/dL | g/dL | ng/mL | % | mIU/L | etc.",
      "normalRange": "e.g. < 100 or 30-100",
      "status": "normal" | "borderline" | "high" | "low"
    }
  ],
  "detectedAllergies": [
    {
      "allergen": "e.g. Penicillin",
      "type": "Medicine" | "Food" | "Environmental" | "Vaccine",
      "severity": "Mild" | "Moderate" | "Severe",
      "reaction": "short note if printed"
    }
  ],
  "detectedMedications": [
    {
      "name": "Medicine name",
      "dosage": "e.g. 500 mg",
      "frequency": "e.g. Twice daily",
      "purpose": "short reason if visible"
    }
  ],
  "warnings": ["Short warning e.g. if the file appears to be an imaging scan without printed lab values"]
}

Rules:
- Omit any vitals key that is NOT present in the document (never output 0 or null).
- Convert Indian DD/MM/YYYY dates to YYYY-MM-DD.
- Normalize synonyms: "FBS" / "Fasting Blood Sugar" / "Glucose Fasting" -> vitals.sugar (mg/dL) AND optionally a marker "Fasting Glucose".
- "BP 130/85" -> vitals.systolic: 130, vitals.diastolic: 85.
- "LDL-C" / "LDL Cholesterol" -> marker name "LDL".
- "25-OH Vitamin D" / "Vit D Total" -> marker name "Vitamin D".
- Only include numeric lab markers with clear values. Never invent values.
- Omit detectedAllergies / detectedMedications / warnings if empty.`

function parseS3Uri(uri) {
  if (!uri || !uri.startsWith('s3://')) return null
  const withoutScheme = uri.slice(5)
  const slashIdx = withoutScheme.indexOf('/')
  if (slashIdx === -1) return null
  return {
    bucket: withoutScheme.slice(0, slashIdx),
    key: withoutScheme.slice(slashIdx + 1),
  }
}

async function readS3Json(s3Uri) {
  const parsed = parseS3Uri(s3Uri)
  if (!parsed) throw new Error(`Invalid S3 URI: ${s3Uri}`)
  const res = await s3.send(new GetObjectCommand({ Bucket: parsed.bucket, Key: parsed.key }))
  const text = await res.Body.transformToString()
  return JSON.parse(text)
}

async function readS3Bytes(key) {
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }))
  return res.Body.transformToByteArray()
}

function normalizeDate(raw) {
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
  return undefined
}

function toFiniteNumber(val) {
  if (val === null || val === undefined || val === '') return undefined
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined
  const m = String(val).replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  if (!m) return undefined
  const n = Number(m[0])
  return Number.isFinite(n) ? n : undefined
}

function inferStatus(value, normalRange) {
  const r = String(normalRange || '').replace(/,/g, '').trim()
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
  if (ltMatch) return value > Number(ltMatch[1]) ? 'high' : 'normal'
  const gtMatch = r.match(/(?:>|≥|above|greater than)\s*(\d+(?:\.\d+)?)/i)
  if (gtMatch) return value < Number(gtMatch[1]) ? 'low' : 'normal'
  return 'normal'
}

function sanitizeExtracted(raw, sourceLabel, jobMeta = {}) {
  const obj = raw && typeof raw === 'object' ? raw : {}
  const category = VALID_CATEGORIES.has(obj.category) ? obj.category : 'Lab Report'
  const date = normalizeDate(obj.date ?? obj.report_date ?? obj.reportDate)
  const provider =
    typeof (obj.provider ?? obj.lab_name) === 'string'
      ? String(obj.provider ?? obj.lab_name).trim().slice(0, 120)
      : undefined
  const patientName =
    typeof (obj.patientName ?? obj.patient_name) === 'string'
      ? String(obj.patientName ?? obj.patient_name).trim().slice(0, 120)
      : undefined
  const summary =
    typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 600) : undefined

  const vitals = {}
  const rawVitals = obj.vitals && typeof obj.vitals === 'object' ? obj.vitals : {}
  const vitalLimits = {
    systolic: 300,
    diastolic: 200,
    sugar: 1000,
    heartRate: 260,
    weight: 400,
  }
  for (const [field, max] of Object.entries(vitalLimits)) {
    const n = toFiniteNumber(rawVitals[field])
    if (n !== undefined && n > 0 && n <= max) vitals[field] = n
  }
  const vDate = normalizeDate(rawVitals.date) || date
  if (Object.keys(vitals).length > 0 && vDate) vitals.date = vDate

  const seen = new Set()
  const markers = []
  for (const mk of Array.isArray(obj.markers) ? obj.markers : []) {
    const name = String(mk?.name ?? mk?.parameter ?? '').trim().slice(0, 80)
    const value = toFiniteNumber(mk?.value ?? mk?.result)
    if (!name || value === undefined) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const normalRange = String(mk?.normalRange ?? mk?.normal_range ?? '').trim().slice(0, 48)
    const rawStatus = String(mk?.status || '').toLowerCase().trim()
    const status = VALID_STATUSES.has(rawStatus) ? rawStatus : inferStatus(value, normalRange)
    markers.push({
      name,
      value,
      unit: String(mk?.unit ?? '').trim().slice(0, 32),
      normalRange,
      status,
    })
  }

  const detectedAllergies = (Array.isArray(obj.detectedAllergies) ? obj.detectedAllergies : [])
    .map((a) => ({
      allergen: String(a?.allergen ?? '').trim().slice(0, 80),
      type: VALID_ALLERGY_TYPES.has(a?.type) ? a.type : 'Medicine',
      severity: VALID_SEVERITIES.has(a?.severity) ? a.severity : 'Moderate',
      reaction: String(a?.reaction ?? '').trim().slice(0, 120) || undefined,
    }))
    .filter((a) => a.allergen.length > 0)

  const detectedMedications = (Array.isArray(obj.detectedMedications) ? obj.detectedMedications : [])
    .map((m) => ({
      name: String(m?.name ?? '').trim().slice(0, 80),
      dosage: String(m?.dosage ?? '').trim().slice(0, 40) || undefined,
      frequency: String(m?.frequency ?? '').trim().slice(0, 60) || undefined,
      purpose: String(m?.purpose ?? '').trim().slice(0, 120) || undefined,
    }))
    .filter((m) => m.name.length > 0)

  const warnings = (Array.isArray(obj.warnings) ? obj.warnings : [])
    .map((w) => String(w || '').trim())
    .filter(Boolean)

  if (markers.length === 0 && Object.keys(vitals).length === 0 && detectedMedications.length === 0) {
    warnings.push(
      'No numeric lab markers or vitals were detected. Scanned X-rays or handwritten photos may need manual entry.'
    )
  }

  return {
    memberId: jobMeta.memberId || undefined,
    ...(patientName ? { patientName } : {}),
    category,
    ...(provider ? { provider } : {}),
    ...(date ? { date } : {}),
    ...(summary ? { summary } : {}),
    ...(Object.keys(vitals).length > 0 ? { vitals } : {}),
    markers,
    ...(detectedAllergies.length > 0 ? { detectedAllergies } : {}),
    ...(detectedMedications.length > 0 ? { detectedMedications } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
    source: sourceLabel,
  }
}

function extractTextFromStandardOutput(standardJson) {
  if (!standardJson || typeof standardJson !== 'object') return ''
  const docRep = standardJson?.document?.representation
  if (typeof docRep?.markdown === 'string' && docRep.markdown.trim()) {
    return docRep.markdown
  }
  if (typeof docRep?.text === 'string' && docRep.text.trim()) {
    return docRep.text
  }
  if (Array.isArray(standardJson?.pages)) {
    return standardJson.pages
      .map((p) => p?.representation?.markdown || p?.representation?.text || '')
      .filter(Boolean)
      .join('\n\n')
  }
  return JSON.stringify(standardJson).slice(0, 24000)
}

function extractJsonObject(text) {
  const cleaned = String(text || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new Error('Model response did not contain valid JSON')
  }
}

async function normalizeWithBedrock(textContent, memberName) {
  const userHint = memberName
    ? `Assigned family member hint: "${memberName}". Still report the exact patientName printed on the document if different.\n\n`
    : ''

  const cmd = new ConverseCommand({
    modelId: BEDROCK_MODEL_ID,
    system: [{ text: NORMALIZATION_PROMPT }],
    messages: [
      {
        role: 'user',
        content: [
          {
            text: `${userHint}Extract the structured data from this document:\n\n${textContent.slice(0, 24000)}`,
          },
        ],
      },
    ],
    inferenceConfig: {
      maxTokens: 1800,
      temperature: 0,
    },
  })

  const res = await bedrockClient.send(cmd)
  const outputText = (res?.output?.message?.content || [])
    .map((block) => block?.text || '')
    .join('')
    .trim()

  return extractJsonObject(outputText)
}

/**
 * Resilient fallback: directly inspect the uploaded PDF/image with Bedrock Nova Lite Converse
 * if BDA async processing fails or is unavailable on a file type.
 */
async function fallbackConverseFromS3(s3Key, memberName, memberId) {
  const ext = s3Key.split('.').pop()?.toLowerCase() || ''
  const bytes = await readS3Bytes(s3Key)
  const userHint = memberName
    ? `Assigned family member hint: "${memberName}". Still report the exact patientName printed on the document if different.`
    : ''

  const contentBlocks = [{ text: `${userHint}\nExtract the structured medical data from this attached file.` }]
  if (ext === 'pdf') {
    contentBlocks.push({
      document: {
        format: 'pdf',
        name: 'medical_report',
        source: { bytes },
      },
    })
  } else if (IMAGE_FORMAT_MAP[ext]) {
    contentBlocks.push({
      image: {
        format: IMAGE_FORMAT_MAP[ext],
        source: { bytes },
      },
    })
  } else {
    throw new Error(`Unsupported file extension for fallback analysis: .${ext}`)
  }

  const cmd = new ConverseCommand({
    modelId: BEDROCK_MODEL_ID,
    system: [{ text: NORMALIZATION_PROMPT }],
    messages: [{ role: 'user', content: contentBlocks }],
    inferenceConfig: {
      maxTokens: 1800,
      temperature: 0,
    },
  })

  const res = await bedrockClient.send(cmd)
  const outputText = (res?.output?.message?.content || [])
    .map((block) => block?.text || '')
    .join('')
    .trim()

  const parsed = extractJsonObject(outputText)
  return sanitizeExtracted(parsed, `Amazon Bedrock Converse Fallback (${BEDROCK_MODEL_ID})`, { memberId })
}

function getProfileCandidates() {
  const candidates = []
  if (BDA_PROFILE_ARN) {
    candidates.push(BDA_PROFILE_ARN)
    if (BDA_PROFILE_ARN.includes('apac.data-automation-v1')) {
      candidates.push(BDA_PROFILE_ARN.replace('apac.data-automation-v1', 'global.data-automation-v1'))
    }
  }
  candidates.push('') // allow account default profile if accepted
  return [...new Set(candidates)]
}

async function handleStart(event, householdId) {
  const body = parseBody(event)
  const memberId = String(body.memberId || '').trim()
  const memberName = String(body.memberName || '').trim().slice(0, 100)
  const recordId = String(body.recordId || '').trim()

  // Respect explicit user choice: "Store only (no scan)"
  if (body.scan === false) {
    return json(200, {
      jobId: '',
      memberId,
      recordId,
      status: 'SKIPPED',
    })
  }

  if (!BUCKET_NAME) {
    return json(500, { error: 'BUCKET_NAME environment variable is not configured' })
  }

  const s3Key = String(body.s3Key || '').trim()
  if (!s3Key || !s3Key.startsWith(`${householdId}/`) || s3Key.includes('..')) {
    return json(403, { error: 'Invalid or unauthorized S3 object key' })
  }
  const ext = s3Key.split('.').pop()?.toLowerCase() || ''
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return json(400, { error: `Unsupported file type ".${ext}". Allowed: pdf, jpg, jpeg, png, webp.` })
  }

  const jobId = newId('bda')
  const inputUri = `s3://${BUCKET_NAME}/${s3Key}`
  const outputUri = `s3://${BUCKET_NAME}/${householdId}/bda-results/${jobId}/`

  // Attempt Amazon Bedrock Data Automation first (trying APAC profile -> Global fallback)
  let invocationArn = null
  let lastBdaError = null
  if (BDA_PROJECT_ARN) {
    for (const profileArn of getProfileCandidates()) {
      try {
        const params = {
          inputConfiguration: { s3Uri: inputUri },
          outputConfiguration: { s3Uri: outputUri },
          dataAutomationConfiguration: {
            dataAutomationProjectArn: BDA_PROJECT_ARN,
            stage: BDA_STAGE,
          },
        }
        if (profileArn) params.dataAutomationProfileArn = profileArn
        const bdaRes = await bdaClient.send(new InvokeDataAutomationAsyncCommand(params))
        invocationArn = bdaRes.invocationArn
        break
      } catch (err) {
        lastBdaError = err
        console.warn('BDA async invoke attempt failed:', { profileArn: profileArn || '(none)', err: err?.message })
      }
    }
  }

  if (invocationArn) {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: householdPk(householdId),
          SK: `BDAJOB#${jobId}`,
          jobId,
          invocationArn,
          s3Key,
          outputUri,
          memberId,
          memberName,
          recordId,
          status: 'IN_PROGRESS',
          createdAt: new Date().toISOString(),
        },
      })
    )

    return json(202, {
      jobId,
      invocationArn,
      memberId,
      recordId,
      status: 'IN_PROGRESS',
    })
  }

  // Fallback directly to Bedrock Converse (apac.amazon.nova-lite-v1:0) so the UI demo never fails
  console.warn('Falling back to Bedrock Converse direct extraction:', lastBdaError?.message || 'BDA_PROJECT_ARN unset')
  const extracted = await fallbackConverseFromS3(s3Key, memberName, memberId)
  if (lastBdaError) {
    extracted.warnings = [
      ...(extracted.warnings || []),
      'Extracted via Bedrock Nova Lite fallback because BDA async was unavailable for this file.',
    ]
  }

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: householdPk(householdId),
        SK: `BDAJOB#${jobId}`,
        jobId,
        invocationArn: '',
        s3Key,
        outputUri: '',
        memberId,
        memberName,
        recordId,
        status: 'COMPLETED',
        extracted,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    })
  )

  return json(200, {
    jobId,
    memberId,
    recordId,
    status: 'COMPLETED',
    extracted,
  })
}

async function resolveJobStatus(householdId, job) {
  const { jobId, memberId, memberName, recordId } = job

  if (job.status === 'COMPLETED' && job.extracted) {
    return json(200, { jobId, memberId, recordId, status: 'COMPLETED', extracted: job.extracted })
  }
  if (job.status === 'FAILED') {
    return json(200, {
      jobId,
      memberId,
      recordId,
      status: 'FAILED',
      error: job.error || 'Extraction failed',
    })
  }

  const statusRes = await bdaClient.send(
    new GetDataAutomationStatusCommand({ invocationArn: job.invocationArn })
  )
  const awsStatus = statusRes.status

  if (awsStatus === 'Created' || awsStatus === 'InProgress') {
    return json(200, { jobId, memberId, recordId, status: 'IN_PROGRESS' })
  }

  if (awsStatus === 'ServiceError' || awsStatus === 'ClientError') {
    const errMsg = statusRes.errorMessage || `BDA job ended with ${awsStatus}`
    // Try Bedrock Converse fallback before marking FAILED
    if (job.s3Key && BEDROCK_MODEL_ID) {
      try {
        console.warn('BDA job failed, running Bedrock Converse fallback:', errMsg)
        const extracted = await fallbackConverseFromS3(job.s3Key, memberName, memberId)
        extracted.warnings = [
          ...(extracted.warnings || []),
          'Extracted via Bedrock Nova Lite fallback after BDA could not process this file.',
        ]
        await docClient.send(
          new UpdateCommand({
            TableName: TABLE_NAME,
            Key: { PK: householdPk(householdId), SK: `BDAJOB#${jobId}` },
            UpdateExpression: 'SET #s = :s, extracted = :ex, updatedAt = :u',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: {
              ':s': 'COMPLETED',
              ':ex': extracted,
              ':u': new Date().toISOString(),
            },
          })
        )
        return json(200, { jobId, memberId, recordId, status: 'COMPLETED', extracted })
      } catch (fallbackErr) {
        console.error('Fallback Converse also failed:', fallbackErr)
      }
    }

    await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: householdPk(householdId), SK: `BDAJOB#${jobId}` },
        UpdateExpression: 'SET #s = :s, #e = :e, updatedAt = :u',
        ExpressionAttributeNames: { '#s': 'status', '#e': 'error' },
        ExpressionAttributeValues: {
          ':s': 'FAILED',
          ':e': errMsg,
          ':u': new Date().toISOString(),
        },
      })
    )
    return json(200, { jobId, memberId, recordId, status: 'FAILED', error: errMsg })
  }

  // awsStatus === 'Success'
  const metadataUri = statusRes?.outputConfiguration?.s3Uri
  const metadata = await readS3Json(metadataUri)
  const segment = metadata?.output_metadata?.[0]?.segment_metadata?.[0] || {}

  let extracted
  if (segment.custom_output_path) {
    const customJson = await readS3Json(segment.custom_output_path)
    const rawResult = customJson?.inference_result || customJson
    if (BEDROCK_MODEL_ID && !Array.isArray(rawResult?.markers)) {
      const normalized = await normalizeWithBedrock(JSON.stringify(rawResult), memberName)
      extracted = sanitizeExtracted(normalized, 'Amazon BDA + Bedrock Converse', { memberId })
    } else {
      extracted = sanitizeExtracted(rawResult, 'Amazon BDA Custom Blueprint', { memberId })
    }
  } else if (segment.standard_output_path) {
    const standardJson = await readS3Json(segment.standard_output_path)
    const markdownText = extractTextFromStandardOutput(standardJson)
    if (BEDROCK_MODEL_ID) {
      const normalized = await normalizeWithBedrock(markdownText, memberName)
      extracted = sanitizeExtracted(normalized, 'Amazon BDA + Bedrock Converse', { memberId })
    } else {
      extracted = sanitizeExtracted(
        { summary: markdownText.slice(0, 500), markers: [] },
        'Amazon BDA Standard Output',
        { memberId }
      )
    }
  } else {
    throw new Error('BDA completed but no output path was found in job_metadata.json')
  }

  await docClient.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: householdPk(householdId), SK: `BDAJOB#${jobId}` },
      UpdateExpression: 'SET #s = :s, extracted = :ex, updatedAt = :u',
      ExpressionAttributeNames: { '#s': 'status' },
      ExpressionAttributeValues: {
        ':s': 'COMPLETED',
        ':ex': extracted,
        ':u': new Date().toISOString(),
      },
    })
  )

  return json(200, { jobId, memberId, recordId, status: 'COMPLETED', extracted })
}

async function handleStatus(event, householdId) {
  const jobId = String(event?.pathParameters?.jobId || event?.pathParameters?.invocationId || '').trim()
  const recordIdQuery = String(event?.queryStringParameters?.recordId || '').trim()

  if (!jobId && recordIdQuery) {
    const res = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
        FilterExpression: 'recordId = :rid',
        ExpressionAttributeValues: {
          ':pk': householdPk(householdId),
          ':prefix': 'BDAJOB#',
          ':rid': recordIdQuery,
        },
      })
    )
    const latest = (res.Items || []).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    )[0]
    if (!latest) return json(404, { error: 'No extraction job found for this record' })
    return resolveJobStatus(householdId, latest)
  }

  if (!jobId) {
    return json(400, { error: 'Missing jobId path parameter or recordId query parameter' })
  }

  const { Item: job } = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: householdPk(householdId),
        SK: `BDAJOB#${jobId}`,
      },
    })
  )

  if (!job) {
    return json(404, { error: 'Extraction job not found' })
  }

  return resolveJobStatus(householdId, job)
}

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET'
  if (method === 'OPTIONS') return json(200, { ok: true })

  const householdId = getHouseholdId(event)

  try {
    if (method === 'POST') return await handleStart(event, householdId)
    if (method === 'GET') return await handleStatus(event, householdId)
    return json(405, { error: `Method ${method} not allowed` })
  } catch (err) {
    console.error('BDA extract handler error:', err)
    return json(500, { error: err?.message || 'Internal extraction error' })
  }
}
