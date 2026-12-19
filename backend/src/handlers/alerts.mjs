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

const sns = new SNSClient({})

function stripLog(item) {
  if (!item) return null
  const { PK, SK, entityType, ...rest } = item
  return rest
}

/**
 * GET  /alerts/logs  — returns recent SMS/Alexa alert logs
 * POST /alerts/send  — sends a single medicine/appointment reminder via SNS SMS
 * POST /alerts/sos   — broadcasts an Emergency SOS alert via SNS topic + SMS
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
    const message =
      body.message ||
      (isSos
        ? `EMERGENCY SOS (ASH): ${body.memberName || 'Family member'} needs immediate assistance. Contact ${body.phone || 'primary caregiver'}.`
        : `ASH Health Reminder: ${body.title || 'Scheduled check-in'}`)

    let snsMessageId = null
    if (body.channel !== 'Alexa' && body.phoneNumber) {
      const normalizedPhone = String(body.phoneNumber).replace(/\s+/g, '')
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
    } else if (ALERTS_TOPIC_ARN) {
      const res = await sns.send(
        new PublishCommand({
          TopicArn: ALERTS_TOPIC_ARN,
          Subject: isSos ? 'ASH Emergency SOS' : 'ASH Health Reminder',
          Message: message,
        })
      )
      snsMessageId = res.MessageId
    }

    const id = newId('log')
    const timestamp = new Date().toISOString()
    const logItem = {
      PK: pk,
      SK: `ALERTLOG#${timestamp}#${id}`,
      entityType: 'alertLogs',
      id,
      timestamp,
      memberName: body.memberName || 'Household',
      channel: isSos ? 'Alexa + SMS' : body.channel || 'SMS',
      message,
      status: snsMessageId ? 'Sent' : 'Logged',
      snsMessageId,
    }
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: logItem }))

    return json(200, { ok: true, log: stripLog(logItem) })
  } catch (err) {
    console.error('Alerts handler error:', err)
    return json(500, { error: 'Failed to dispatch alert', detail: err.message })
  }
}
