import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { BUCKET_NAME, getHouseholdId, json, newId, parseBody } from '../shared/db.mjs'

const s3 = new S3Client({})

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

/**
 * POST /uploads/presign
 *   Body: { folder: 'records' | 'photos', fileName: string, contentType: string, memberId?: string }
 *   Returns: { uploadUrl, viewUrl, key, expiresInSeconds }
 *
 * GET /uploads/view?key=<s3Key>
 *   Refreshes a short-lived signed GET URL (scoped strictly to caller's household prefix).
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'POST'
  if (method === 'OPTIONS') return json(200, { ok: true })

  if (!BUCKET_NAME) {
    return json(500, { error: 'BUCKET_NAME environment variable is not configured' })
  }

  const householdId = getHouseholdId(event)

  try {
    // Refresh view URL securely (prevents cross-household access)
    if (method === 'GET') {
      const key = String(event?.queryStringParameters?.key || '').trim()
      if (!key || !key.startsWith(`${householdId}/`) || key.includes('..')) {
        return json(403, { error: 'Invalid or unauthorized object key' })
      }
      const viewUrl = await getSignedUrl(
        s3,
        new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }),
        { expiresIn: 3600 }
      )
      return json(200, { viewUrl, key, expiresInSeconds: 3600 })
    }

    const body = parseBody(event)
    const folder = body.folder === 'photos' ? 'photos' : 'records'
    const rawName = String(body.fileName || 'file.bin').split(/[\\/]/).pop() || 'file.bin'
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const contentType = String(body.contentType || 'application/octet-stream').toLowerCase()

    if (!ALLOWED_TYPES.has(contentType)) {
      return json(400, {
        error: `Unsupported file type: ${contentType}. Allowed: PDF, JPEG, PNG, WebP.`,
      })
    }

    const safeMemberId = body.memberId
      ? String(body.memberId).replace(/[^a-zA-Z0-9_-]/g, '')
      : ''
    const memberSegment = safeMemberId ? `${safeMemberId}/` : ''
    const key = `${householdId}/${folder}/${memberSegment}${newId('obj')}-${safeName}`

    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn: 300 }
    )

    const viewUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
      }),
      { expiresIn: 3600 }
    )

    return json(200, {
      uploadUrl,
      viewUrl,
      key,
      expiresInSeconds: 300,
    })
  } catch (err) {
    console.error('Presign error:', err)
    return json(500, { error: 'Failed to generate S3 URL', detail: err.message })
  }
}
