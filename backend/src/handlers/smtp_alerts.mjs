/**
 * Lambda handler for direct email alerts & family health summary reports via SMTP (Nodemailer).
 *
 * Routes:
 *   POST /alerts/email
 *     Body: { toEmail, memberName?, subject?, message, priority?, s3Key?, memberDetails?, medicines?, vitals?, bdaInsights? }
 *     Returns: 200 { ok: true, messageId, toEmail, source: 'SMTP (Nodemailer)' }
 *
 *   POST /reports/email
 *     Body: { toEmail (or recipientEmail), memberName?, subject?, message?, s3Key?, memberDetails?, medicines?, vitals?, bdaInsights? }
 *     Returns: 200 { ok: true, messageId, toEmail, attachmentUrlIncluded, source: 'SMTP (Nodemailer)' }
 */

import { PutCommand } from '@aws-sdk/lib-dynamodb'
import {
  docClient,
  getHouseholdId,
  householdPk,
  json,
  newId,
  parseBody,
  TABLE_NAME,
} from '../shared/db.mjs'
import { isSmtpConfigured, isValidEmail, sendHealthEmail } from '../shared/mailer.mjs'

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'POST'
  const path = event?.requestContext?.http?.path || event?.rawPath || event?.path || ''
  if (method === 'OPTIONS') return json(200, { ok: true })
  if (method !== 'POST') return json(405, { error: `Method ${method} not allowed` })

  if (!isSmtpConfigured()) {
    return json(500, {
      error: 'SMTP_USER and SMTP_PASS environment variables are not configured',
    })
  }

  const householdId = getHouseholdId(event)
  const body = parseBody(event)
  const isReport = path.endsWith('/reports/email')

  const toEmail = String(body.toEmail || body.recipientEmail || '').trim().toLowerCase()
  const memberName = String(body.memberName || 'Household').trim().slice(0, 120)
  const priority = body.priority === 'urgent' ? 'urgent' : 'normal'
  const subject = String(
    body.subject ||
      (isReport
        ? `Family Health Summary: ${memberName}`
        : priority === 'urgent'
        ? `URGENT SOS Alert: ${memberName}`
        : `Ashwini Kumar Shivir Health Reminder: ${memberName}`)
  )
    .trim()
    .slice(0, 180)
  const message = String(
    body.message ||
      (isReport
        ? `Here is the latest Family Health Summary for ${memberName} from Ashwini Kumar Shivir.`
        : '')
  )
    .trim()
    .slice(0, 2000)

  if (!isValidEmail(toEmail)) {
    return json(400, { error: 'Please provide a valid recipient email address.' })
  }
  if (!message && !isReport) {
    return json(400, { error: 'Alert message is required.' })
  }

  try {
    const result = await sendHealthEmail({
      toEmail,
      memberName,
      subject,
      message,
      priority,
      memberDetails: body.memberDetails || null,
      medicines: Array.isArray(body.medicines) ? body.medicines : [],
      vitals: body.vitals || null,
      bdaInsights: body.bdaInsights || null,
      s3Key: body.s3Key || null,
      householdId,
      attachmentLabel: body.attachmentLabel,
    })

    const logId = newId('log')
    const timestamp = new Date().toISOString()

    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: householdPk(householdId),
          SK: `ALERTLOG#${timestamp}#${logId}`,
          entityType: 'alertLogs',
          id: logId,
          timestamp,
          memberName,
          channel: 'Email',
          message: `SMTP ${isReport ? 'report' : 'email'} sent to ${result.toEmail}: ${result.subject}`,
          status: 'Sent',
          messageId: result.messageId,
        },
      })
    )

    return json(200, {
      ok: true,
      messageId: result.messageId,
      toEmail: result.toEmail,
      attachmentUrlIncluded: result.attachmentUrlIncluded,
      source: 'SMTP (Nodemailer)',
    })
  } catch (err) {
    console.error('SMTP email alert error:', err)
    return json(500, { error: err?.message || 'SMTP email delivery failed' })
  }
}
