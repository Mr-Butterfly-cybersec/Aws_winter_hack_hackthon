import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import {
  docClient,
  getHouseholdId,
  householdPk,
  json,
  newId,
  parseBody,
  TABLE_NAME,
} from '../shared/db.mjs'

/**
 * Allowed entity collections stored inside DynamoDB single-table.
 * To add a new collection later, simply add a line here!
 */
const ENTITY_PREFIX = {
  members: { prefix: 'MEMBER', idPrefix: 'mem' },
  medicines: { prefix: 'MEDICINE', idPrefix: 'med' },
  records: { prefix: 'RECORD', idPrefix: 'rec' },
  doctors: { prefix: 'DOCTOR', idPrefix: 'doc' },
  allergies: { prefix: 'ALLERGY', idPrefix: 'alg' },
  conditions: { prefix: 'CONDITION', idPrefix: 'con' },
  cycles: { prefix: 'CYCLE', idPrefix: 'cyc' },
  vitals: { prefix: 'VITAL', idPrefix: 'vit' },
  alerts: { prefix: 'ALERT', idPrefix: 'alr' },
  notes: { prefix: 'NOTE', idPrefix: 'qn' },
}

function stripKeys(item) {
  if (!item) return null
  const { PK, SK, GSI1PK, GSI1SK, entityType, ...rest } = item
  return rest
}

/**
 * Unified CRUD handler for all household collections:
 *   GET    /{entity}           (optional ?memberId=mem-xxx)
 *   POST   /{entity}
 *   GET    /{entity}/{id}
 *   PUT    /{entity}/{id}
 *   DELETE /{entity}/{id}
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET'
  if (method === 'OPTIONS') return json(200, { ok: true })

  const entity = event?.pathParameters?.entity
  const id = event?.pathParameters?.id
  const cfg = ENTITY_PREFIX[entity]

  if (!cfg) {
    return json(404, { error: `Unknown entity collection: ${entity}` })
  }

  const householdId = getHouseholdId(event)
  const pk = householdPk(householdId)
  const skPrefix = `${cfg.prefix}#`

  try {
    // LIST
    if (method === 'GET' && !id) {
      const memberIdFilter = event?.queryStringParameters?.memberId
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: {
            ':pk': pk,
            ':prefix': skPrefix,
          },
        })
      )
      let items = (res.Items || []).map(stripKeys)
      if (memberIdFilter && memberIdFilter !== 'all') {
        items = items.filter((item) => {
          if (item.memberId) return item.memberId === memberIdFilter
          if (Array.isArray(item.memberIds)) return item.memberIds.includes(memberIdFilter)
          return true
        })
      }
      return json(200, { items, count: items.length })
    }

    // GET ONE
    if (method === 'GET' && id) {
      const res = await docClient.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: pk, SK: `${skPrefix}${id}` },
        })
      )
      if (!res.Item) return json(404, { error: 'Item not found' })
      return json(200, { item: stripKeys(res.Item) })
    }

    // CREATE
    if (method === 'POST') {
      const body = parseBody(event)
      const itemId = body.id || newId(cfg.idPrefix)
      const now = new Date().toISOString()
      const item = {
        ...body,
        id: itemId,
        PK: pk,
        SK: `${skPrefix}${itemId}`,
        entityType: entity,
        createdAt: body.createdAt || now,
        updatedAt: now,
        ...(body.memberId
          ? { GSI1PK: `MEMBER#${body.memberId}`, GSI1SK: `${cfg.prefix}#${now}` }
          : {}),
      }
      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: item }))
      return json(201, { item: stripKeys(item) })
    }

    // UPDATE
    if (method === 'PUT' && id) {
      const body = parseBody(event)
      const existing = await docClient.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: pk, SK: `${skPrefix}${id}` },
        })
      )
      const now = new Date().toISOString()
      const merged = {
        ...(existing.Item || {}),
        ...body,
        id,
        PK: pk,
        SK: `${skPrefix}${id}`,
        entityType: entity,
        updatedAt: now,
      }
      if (merged.memberId) {
        merged.GSI1PK = `MEMBER#${merged.memberId}`
        merged.GSI1SK = `${cfg.prefix}#${now}`
      }
      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: merged }))
      return json(200, { item: stripKeys(merged) })
    }

    // DELETE (frontend automatically re-queries /analytics after deletes)
    if (method === 'DELETE' && id) {
      await docClient.send(
        new DeleteCommand({
          TableName: TABLE_NAME,
          Key: { PK: pk, SK: `${skPrefix}${id}` },
        })
      )
      return json(200, { deleted: true, id, entity })
    }

    return json(405, { error: `Method ${method} not allowed` })
  } catch (err) {
    console.error('CRUD handler error:', { entity, method, id, err })
    return json(500, { error: 'Database operation failed', detail: err.message })
  }
}
