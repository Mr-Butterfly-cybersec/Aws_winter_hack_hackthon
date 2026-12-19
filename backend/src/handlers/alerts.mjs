import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns'
import {
  ALERTS_TOPIC_ARN,
  docClient,
  getHouseholdId,
  householdPk,
  json,
  newId,
  parseBody,
  TABLE_NAME,
} from '../shared/db.mjs'
import { isSmtpConfigured, isValidEmail, sendHealthEmail } from '../shared/mailer.mjs'

const sns = new SNSClient({})

function stripLog(item) {
  if (!item) return null
  const { PK, SK, entityType, ...rest } = item
  return rest
}

/**
 * GET  /alerts/logs  — returns recent SMS/Alexa/Email alert logs
 * POST /alerts/send  — sends a single medicine/appointment reminder via SNS SMS + optional SMTP email
 * POST /alerts/sos   — broadcasts an Emergency SOS alert via SNS topic + SMS + optional SMTP email
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'POST'
  const path = event?.requestContext?.http?.path || event?.rawPath || event?.path || ''
  if (method === 'OPTIONS') return json(200, { ok: true })

  const householdId = getHouseholdId(event)
  const pk = householdPk(householdId)

  try {
    if (method === 'GET' && path.endsWith('/logs')) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: { ':pk': pk, ':prefix': 'ALERTLOG#' },
          ScanIndexForward: false,
          Limit: 40,
        })
      )
      return json(200, { items: (res.Items || []).map(stripLog) })
    }

    const body = parseBody(event)
    const isSos = path.endsWith('/sos')
    const memberName = body.memberName || 'Household'
    const message =
      body.message ||
      (isSos
        ? `EMERGENCY SOS (ASH): ${memberName} needs immediate assistance. Contact ${body.phone || body.phoneNumber || 'primary caregiver'}.`
        : `ASH Health Reminder: ${body.title || 'Scheduled check-in'}`)

    const errors = []
    let snsMessageId = null
    let smsError = null
    let topicMessageId = null
    let emailResult = null

    // 1. Direct SMS (wrapped in try/catch so SMS Sandbox blocks do not break Email/Topic/Logging)
    if (body.channel !== 'Alexa' && body.phoneNumber) {
      const normalizedPhone = String(body.phoneNumber).replace(/\s+/g, '')
      try {
        const res = await sns.send(
          new PublishCommand({
            PhoneNumber: normalizedPhone,
            Message: message,
            MessageAttributes: {
              'AWS.SNS.SMS.SMSType': {
                DataType: 'String',
                StringValue: 'Transactional',
              },
            },
          })
        )
        snsMessageId = res.MessageId
      } catch (err) {
        smsError = err?.message || String(err)
        console.warn('Direct SMS publish failed (continuing with Topic/Email):', smsError)
        errors.push(`SMS: ${smsError}`)
      }
    }

    // 2. SNS Topic broadcast (always attempt on SOS, or when no direct SMS succeeded)
    if (ALERTS_TOPIC_ARN && (isSos || !snsMessageId)) {
      try {
        const res = await sns.send(
          new PublishCommand({
            TopicArn: ALERTS_TOPIC_ARN,
            Subject: isSos ? 'ASH Emergency SOS' : 'ASH Health Reminder',
            Message: message,
          })
        )
        topicMessageId = res.MessageId
        if (!snsMessageId) snsMessageId = res.MessageId
      } catch (err) {
        const msg = err?.message || String(err)
        console.warn('SNS Topic publish failed:', msg)
        errors.push(`SNS Topic: ${msg}`)
      }
    }

    // 3. Optional Nodemailer SMTP email delivery
    const recipientEmail = String(body.recipientEmail || body.toEmail || '').trim().toLowerCase()
    if (recipientEmail && isValidEmail(recipientEmail)) {
      if (isSmtpConfigured()) {
        try {
          emailResult = await sendHealthEmail({
            toEmail: recipientEmail,
            memberName,
            subject: isSos
              ? `URGENT SOS Alert: ${memberName}`
              : body.title || `ASH Health Reminder: ${memberName}`,
            message,
            priority: isSos ? 'urgent' : 'normal',
            memberDetails: body.memberDetails || null,
            medicines: Array.isArray(body.medicines) ? body.medicines : [],
            vitals: body.vitals || null,
            bdaInsights: body.bdaInsights || null,
            s3Key: body.s3Key || null,
            householdId,
          })
        } catch (err) {
          const msg = err?.message || String(err)
          console.warn('SMTP email dispatch failed:', msg)
          errors.push(`Email: ${msg}`)
        }
      } else {
        errors.push('Email: SMTP_USER/SMTP_PASS not configured')
      }
    }

    const id = newId('log')
    const timestamp = new Date().toISOString()
    const anyDelivered = Boolean(snsMessageId || topicMessageId || emailResult?.messageId)
    const logItem = {
      PK: pk,
      SK: `ALERTLOG#${timestamp}#${id}`,
      entityType: 'alertLogs',
      id,
      timestamp,
      memberName,
      channel: isSos ? 'Alexa + SMS' : body.channel || (emailResult ? 'Email' : 'SMS'),
      message,
      status: anyDelivered ? 'Sent' : 'Logged',
      snsMessageId,
      ...(topicMessageId ? { topicMessageId } : {}),
      ...(emailResult ? { emailMessageId: emailResult.messageId, recipientEmail: emailResult.toEmail } : {}),
      ...(errors.length > 0 ? { warnings: errors } : {}),
    }
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: logItem }))

    return json(200, {
      ok: true,
      log: stripLog(logItem),
      ...(emailResult ? { email: emailResult } : {}),
      ...(smsError ? { smsWarning: smsError } : {}),
      ...(errors.length > 0 ? { warnings: errors } : {}),
    })
  } catch (err) {
    console.error('Alerts handler error:', err)
    return json(500, { error: 'Failed to dispatch alert', detail: err.message })
  }
}
