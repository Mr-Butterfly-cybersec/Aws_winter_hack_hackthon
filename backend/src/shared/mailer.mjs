import nodemailer from 'nodemailer'
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { BUCKET_NAME } from './db.mjs'

const AWS_REGION = process.env.AWS_REGION || 'ap-south-1'
const s3 = new S3Client({ region: AWS_REGION })

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Cache transporter across warm Lambda invocations keyed by config
let cachedTransporter = null
let cachedConfigKey = ''

export function isValidEmail(email) {
  return EMAIL_RE.test(String(email || '').trim())
}

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS)
}

export function getSmtpFromEmail() {
  return (process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || '').trim()
}

export function getTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com'
  const port = Number(process.env.SMTP_PORT || '465')
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465
  const user = process.env.SMTP_USER || ''
  const pass = process.env.SMTP_PASS || ''

  const configKey = `${host}:${port}:${secure}:${user}`
  if (!cachedTransporter || cachedConfigKey !== configKey) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    })
    cachedConfigKey = configKey
  }
  return cachedTransporter
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Generates a 24-hour S3 presigned download URL if a valid household-scoped s3Key is provided.
 */
export async function createAttachmentPresignedUrl(s3Key, householdId, expiresIn = 86400) {
  if (!s3Key || !BUCKET_NAME) return null
  const key = String(s3Key).trim()
  if (!key || key.includes('..')) return null
  if (householdId && !key.startsWith(`${householdId}/`)) {
    console.warn('Skipping presigned URL for key outside household prefix:', { key, householdId })
    return null
  }
  try {
    return await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }),
      { expiresIn }
    )
  } catch (err) {
    console.error('Failed to generate 24h presigned attachment URL:', err)
    return null
  }
}

export function buildHealthEmailHtml({
  memberName = 'Household',
  subject = 'Ashwini Kumar Shivir Health Alert',
  message = '',
  priority = 'normal',
  memberDetails = null,
  medicines = [],
  vitals = null,
  bdaInsights = null,
  attachmentUrl = null,
  attachmentLabel = 'Download attached report (valid 24 hours)',
}) {
  const isUrgent = priority === 'urgent'
  const accent = isUrgent ? '#9B2C2C' : '#242321'
  const badgeBg = isUrgent ? '#FEE2E2' : '#F0EFEC'
  const badgeText = isUrgent ? 'URGENT SOS' : 'HEALTH ALERT'

  const memberDetailsSection =
    memberDetails && typeof memberDetails === 'object'
      ? `<div style="margin-top:16px;padding:12px 14px;background:#F6F5F2;border-radius:10px;">
           <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#5C5B57;margin-bottom:6px;">Member Details</div>
           <div style="font-size:13px;line-height:20px;color:#242321;">
             ${Object.entries(memberDetails)
               .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
               .map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`)
               .join('')}
           </div>
         </div>`
      : ''

  const medicinesSection =
    Array.isArray(medicines) && medicines.length > 0
      ? `<div style="margin-top:16px;padding:12px 14px;background:#F6F5F2;border-radius:10px;">
           <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#5C5B57;margin-bottom:6px;">Medicines</div>
           <ul style="margin:0;padding-left:18px;font-size:13px;line-height:20px;color:#242321;">
             ${medicines
               .map((m) => {
                 if (typeof m === 'string') return `<li>${escapeHtml(m)}</li>`
                 const parts = [m?.name, m?.dosage, m?.frequency || m?.timing].filter(Boolean)
                 return `<li>${escapeHtml(parts.join(' — '))}</li>`
               })
               .join('')}
           </ul>
         </div>`
      : ''

  const vitalsSection =
    vitals && typeof vitals === 'object' && Object.keys(vitals).length > 0
      ? `<div style="margin-top:16px;padding:12px 14px;background:#F6F5F2;border-radius:10px;">
           <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#5C5B57;margin-bottom:6px;">Vitals</div>
           <div style="font-size:13px;line-height:20px;color:#242321;">
             ${vitals.systolic || vitals.diastolic ? `<div><strong>Blood Pressure:</strong> ${escapeHtml(vitals.systolic ?? '-')}/${escapeHtml(vitals.diastolic ?? '-')} mmHg</div>` : ''}
             ${vitals.sugar !== undefined ? `<div><strong>Blood Sugar:</strong> ${escapeHtml(vitals.sugar)} mg/dL</div>` : ''}
             ${vitals.heartRate !== undefined ? `<div><strong>Heart Rate:</strong> ${escapeHtml(vitals.heartRate)} bpm</div>` : ''}
             ${vitals.spo2 !== undefined ? `<div><strong>SpO2:</strong> ${escapeHtml(vitals.spo2)}%</div>` : ''}
             ${vitals.weight !== undefined ? `<div><strong>Weight:</strong> ${escapeHtml(vitals.weight)} kg</div>` : ''}
             ${vitals.date ? `<div style="color:#5C5B57;font-size:12px;">Recorded: ${escapeHtml(vitals.date)}</div>` : ''}
           </div>
         </div>`
      : ''

  const bdaSummary =
    bdaInsights && typeof bdaInsights === 'object'
      ? bdaInsights.summary || ''
      : typeof bdaInsights === 'string'
      ? bdaInsights
      : ''
  const bdaMarkers =
    bdaInsights && typeof bdaInsights === 'object' && Array.isArray(bdaInsights.markers)
      ? bdaInsights.markers
      : []

  const bdaSection =
    bdaSummary || bdaMarkers.length > 0
      ? `<div style="margin-top:16px;padding:12px 14px;background:#F0F6FA;border:1px solid #D3E4EF;border-radius:10px;">
           <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#234E6B;margin-bottom:6px;">Bedrock AI / BDA Insights</div>
           ${bdaSummary ? `<p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#242321;">${escapeHtml(bdaSummary)}</p>` : ''}
           ${
             bdaMarkers.length > 0
               ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="4" style="font-size:12px;border-collapse:collapse;">
                    <tr style="color:#5C5B57;text-align:left;border-bottom:1px solid #D3E4EF;">
                      <th>Marker</th><th>Value</th><th>Range</th><th>Status</th>
                    </tr>
                    ${bdaMarkers
                      .map(
                        (mk) => `<tr style="border-bottom:1px solid #E6EEF4;">
                          <td>${escapeHtml(mk?.name || '')}</td>
                          <td><strong>${escapeHtml(mk?.value ?? '')} ${escapeHtml(mk?.unit || '')}</strong></td>
                          <td>${escapeHtml(mk?.normalRange || '-')}</td>
                          <td style="text-transform:uppercase;font-weight:600;">${escapeHtml(mk?.status || 'normal')}</td>
                        </tr>`
                      )
                      .join('')}
                  </table>`
               : ''
           }
         </div>`
      : ''

  const attachmentSection = attachmentUrl
    ? `<div style="margin-top:18px;">
         <a href="${escapeHtml(attachmentUrl)}" style="display:inline-block;padding:10px 16px;background:${accent};color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">
           ${escapeHtml(attachmentLabel)}
         </a>
         <p style="margin:6px 0 0;font-size:11px;color:#5C5B57;">This secure S3 link expires automatically in 24 hours.</p>
       </div>`
    : ''

  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F6F5F2;font-family:Inter,Arial,sans-serif;color:#242321;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #D8D7D2;overflow:hidden;">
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
          ${message ? `<p style="margin:0;font-size:15px;line-height:23px;color:#242321;">${escapeHtml(message)}</p>` : ''}
          ${memberDetailsSection}
          ${vitalsSection}
          ${medicinesSection}
          ${bdaSection}
          ${attachmentSection}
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

export async function sendHealthEmail({
  toEmail,
  memberName = 'Household',
  subject,
  message = '',
  priority = 'normal',
  memberDetails = null,
  medicines = [],
  vitals = null,
  bdaInsights = null,
  s3Key = null,
  householdId = null,
  attachmentLabel,
}) {
  if (!isSmtpConfigured()) {
    throw new Error('SMTP_USER and SMTP_PASS environment variables are not configured')
  }
  const to = String(toEmail || '').trim().toLowerCase()
  if (!isValidEmail(to)) {
    throw new Error('Please provide a valid recipient email address.')
  }

  const finalSubject = String(
    subject ||
      (priority === 'urgent'
        ? `URGENT SOS Alert: ${memberName}`
        : `Ashwini Kumar Shivir Health Reminder: ${memberName}`)
  )
    .trim()
    .slice(0, 180)

  const attachmentUrl = s3Key
    ? await createAttachmentPresignedUrl(s3Key, householdId, 86400)
    : null

  const textParts = [
    `[${priority === 'urgent' ? 'URGENT SOS' : 'HEALTH ALERT'}] ${memberName}`,
    '',
    message,
  ]
  if (attachmentUrl) {
    textParts.push('', `Attached report (expires in 24h): ${attachmentUrl}`)
  }
  textParts.push('', '— Ashwini Kumar Shivir')

  const transporter = getTransporter()
  const fromEmail = getSmtpFromEmail()
  const info = await transporter.sendMail({
    from: `Ashwini Kumar Shivir <${fromEmail}>`,
    to,
    subject: finalSubject,
    text: textParts.join('\n'),
    html: buildHealthEmailHtml({
      memberName,
      subject: finalSubject,
      message,
      priority,
      memberDetails,
      medicines,
      vitals,
      bdaInsights,
      attachmentUrl,
      attachmentLabel,
    }),
  })

  return {
    messageId: info.messageId || '',
    toEmail: to,
    subject: finalSubject,
    attachmentUrlIncluded: Boolean(attachmentUrl),
  }
}
