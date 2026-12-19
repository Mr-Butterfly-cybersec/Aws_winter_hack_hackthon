import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb'
import { docClient, getHouseholdId, householdPk, json, parseBody, TABLE_NAME } from '../shared/db.mjs'

/**
 * GET /household  — returns household metadata (name, timezone, primary phone)
 * PUT /household  — creates or updates household name & settings
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET'
  if (method === 'OPTIONS') return json(200, { ok: true })

  const householdId = getHouseholdId(event)
  const pk = householdPk(householdId)

  try {
    if (method === 'GET') {
      const res = await docClient.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: pk, SK: 'META' },
        })
      )
      const { PK, SK, entityType, ...cleanHousehold } = res.Item || {}
      return json(200, {
        household: res.Item
          ? cleanHousehold
          : {
              id: householdId,
              name: 'Sharma Family',
              language: 'en',
              createdAt: new Date().toISOString(),
            },
      })
    }

    if (method === 'PUT') {
      const body = parseBody(event)
      const name = String(body.name || '').trim()
      if (!name) {
        return json(400, { error: 'household name is required' })
      }
      const item = {
        PK: pk,
        SK: 'META',
        id: householdId,
        entityType: 'household',
        name,
        primaryPhone: body.primaryPhone || '',
        language: body.language === 'hi' ? 'hi' : 'en',
        updatedAt: new Date().toISOString(),
      }
      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: item }))
      const { PK, SK, entityType, ...cleanHousehold } = item
      return json(200, { household: cleanHousehold })
    }

    return json(405, { error: `Method ${method} not allowed` })
  } catch (err) {
    console.error('Household handler error:', err)
    return json(500, { error: 'Failed to process household request', detail: err.message })
  }
}
