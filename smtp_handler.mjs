/**
 * Standalone drop-in Lambda handler for direct email alerts via SMTP (Nodemailer)
 * for Ashwini Kumar Shivir.
 *
 * NOTE: Placed at repo root intentionally so `backend/` stays untouched.
 * Copy this file to: backend/src/handlers/smtp_alerts.mjs
 * Then follow smtp_join.md to install `nodemailer` and wire template.yaml.
 *
 * Route:
 *   POST /alerts/email
 *     Body: {
 *       toEmail: string,
 *       memberName?: string,
 *       subject?: string,
 *       message: string,
 *       priority?: 'normal' | 'urgent'
 *     }
 *     Returns: 200 { ok: true, messageId, toEmail, source: 'SMTP (Nodemailer)' }
 */

import nodemailer from 'nodemailer'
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

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com'
const SMTP_PORT = Number(process.env.SMTP_PORT || '465')
const SMTP_SECURE = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : SMTP_PORT === 465
const SMTP_USER = process.env.SMTP_USER || ''
const SMTP_PASS = process.env.SMTP_PASS || ''
const SMTP_FROM_EMAIL = process.env.SMTP_FROM_EMAIL || SMTP_USER

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Reuse SMTP transporter across warm Lambda invocations
let cachedTransporter = null
function getTransporter() {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_SECURE,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    })
  }
  return cachedTransporter
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildHtmlEmail({ memberName, subject, message, priority }) {
  const isUrgent = priority === 'urgent'
  const accent = isUrgent ? '#9B2C2C' : '#242321'
  const badgeBg = isUrgent ? '#FEE2E2' : '#F0EFEC'
  const badgeText = isUrgent ? 'URGENT SOS' : 'HEALTH ALERT'

  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F6F5F2;font-family:Inter,Arial,sans-serif;color:#242321;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #D8D7D2;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #EAE9E4;">
          <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${badgeBg};color:${accent};font-size:11px;font-weight:700;letter-spacing:0.06em;">
            ${badgeText}
          </span>
          <h1 style="margin:12px 0 0;font-size:20px;line-height:26px;font-weight:600;color:#242321;">
            ${escapeHtml(subject)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 24px;">
          <p style="margin:0 0 12px;font-size:13px;color:#5C5B57;">
            Family member: <strong style="color:#242321;">${escapeHtml(memberName)}</strong>
          </p>
          <p style="margin:0;font-size:15px;line-height:23px;color:#242321;">
            ${escapeHtml(message)}
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;background:#F6F5F2;font-size:12px;color:#5C5B57;">
          Sent by Ashwini Kumar Shivir via SMTP (Nodemailer).
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'POST'
  if (method === 'OPTIONS') return json(200, { ok: true })
  if (method !== 'POST') return json(405, { error: `Method ${method} not allowed` })

  if (!SMTP_USER || !SMTP_PASS) {
    return json(500, {
      error: 'SMTP_USER and SMTP_PASS environment variables are not configured',
    })
  }

  const householdId = getHouseholdId(event)
  const body = parseBody(event)
  const toEmail = String(body.toEmail || '').trim().toLowerCase()
  const memberName = String(body.memberName || 'Household').trim().slice(0, 120)
  const priority = body.priority === 'urgent' ? 'urgent' : 'normal'
  const subject = String(
    body.subject ||
      (priority === 'urgent'
        ? `URGENT SOS Alert: ${memberName}`
        : `Ashwini Kumar Shivir Health Reminder: ${memberName}`)
  )
    .trim()
    .slice(0, 180)
  const message = String(body.message || '').trim().slice(0, 2000)

  if (!EMAIL_RE.test(toEmail)) {
    return json(400, { error: 'Please provide a valid recipient email address.' })
  }
  if (!message) {
    return json(400, { error: 'Alert message is required.' })
  }

  try {
    const transporter = getTransporter()
    const info = await transporter.sendMail({
      from: `Ashwini Kumar Shivir <${SMTP_FROM_EMAIL}>`,
      to: toEmail,
      subject,
      text: `[${priority === 'urgent' ? 'URGENT SOS' : 'HEALTH ALERT'}] ${memberName}\n\n${message}\n\n— Ashwini Kumar Shivir`,
      html: buildHtmlEmail({ memberName, subject, message, priority }),
    })

    const logId = newId('log')
    const timestamp = new Date().toISOString()

    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: householdPk(householdId),
          SK: `ALERTLOG#${logId}`,
          id: logId,
          timestamp,
          memberName,
          channel: 'Email',
          message: `SMTP email sent to ${toEmail}: ${subject}`,
          status: 'Sent',
          messageId: info.messageId || '',
        },
      })
    )

    return json(200, {
      ok: true,
      messageId: info.messageId || '',
      toEmail,
      source: 'SMTP (Nodemailer)',
    })
  } catch (err) {
    console.error('SMTP email alert error:', err)
    return json(500, { error: err?.message || 'SMTP email delivery failed' })
  }
}
