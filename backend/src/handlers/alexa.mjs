import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { docClient, householdPk, TABLE_NAME } from '../shared/db.mjs'

/**
 * POST /alexa/webhook
 * Ready-to-connect Alexa Skills Kit endpoint.
 * Handles LaunchRequest, CheckMedicinesIntent, and EmergencyHelpIntent.
 */
export async function handler(event) {
  let body = {}
  try {
    body = typeof event?.body === 'string' ? JSON.parse(event.body) : event?.body || {}
  } catch {
    body = {}
  }

  const requestType = body?.request?.type || 'LaunchRequest'
  const intentName = body?.request?.intent?.name || ''
  const householdId =
    body?.context?.System?.user?.userId || process.env.DEFAULT_HOUSEHOLD_ID || 'demo-household'

  let speech =
    'Welcome to Ashwini Kumar Shivir. You can ask what medicines are due today or trigger a family alert.'

  try {
    if (intentName === 'CheckMedicinesIntent') {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: {
            ':pk': householdPk(householdId),
            ':prefix': 'MEDICINE#',
          },
        })
      )
      const due = (res.Items || []).filter((m) => m.active !== false && !m.takenToday)
      speech =
        due.length === 0
          ? 'All scheduled medicines for today are already marked taken.'
          : `There are ${due.length} medicines remaining today: ${due
              .slice(0, 4)
              .map((m) => m.name)
              .join(', ')}.`
    } else if (intentName === 'EmergencyHelpIntent') {
      speech =
        'Emergency alert noted. Please open the Ashwini Kumar Shivir app to broadcast an SOS SMS to your primary contact.'
    } else if (requestType === 'SessionEndedRequest') {
      return { statusCode: 200, body: '{}' }
    }
  } catch (err) {
    console.error('Alexa handler error:', err)
    speech = 'Sorry, I could not reach your family health records right now.'
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      version: '1.0',
      response: {
        outputSpeech: {
          type: 'PlainText',
          text: speech,
        },
        shouldEndSession: intentName === 'EmergencyHelpIntent',
      },
    }),
  }
}
