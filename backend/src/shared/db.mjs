import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'

export const TABLE_NAME = process.env.TABLE_NAME || 'ash-health-dev'
export const BUCKET_NAME = process.env.BUCKET_NAME || ''
export const ALERTS_TOPIC_ARN = process.env.ALERTS_TOPIC_ARN || ''
export const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*'

const rawClient = new DynamoDBClient({})
export const docClient = DynamoDBDocumentClient.from(rawClient, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertEmptyValues: false,
  },
})

export function corsHeaders() {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Household-Id',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  }
}

export function json(statusCode, body) {
  return {
    statusCode,
    headers: corsHeaders(),
    body: JSON.stringify(body),
  }
}

export function parseBody(event) {
  if (!event?.body) return {}
  try {
    return typeof event.body === 'string' ? JSON.parse(event.body) : event.body
  } catch {
    return {}
  }
}

/**
 * Extracts householdId from Cognito JWT claims (`custom:householdId` or `sub`).
 * Falls back to `X-Household-Id` header for local SAM testing.
 */
export function getHouseholdId(event) {
  const claims = event?.requestContext?.authorizer?.jwt?.claims || {}
  const fromClaims = claims['custom:householdId'] || claims.sub
  const fromHeader =
    event?.headers?.['x-household-id'] || event?.headers?.['X-Household-Id']
  return String(fromClaims || fromHeader || 'demo-household').trim()
}

export function householdPk(householdId) {
  return `HOUSEHOLD#${householdId}`
}

export function newId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}
