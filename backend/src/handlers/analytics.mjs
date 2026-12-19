import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { docClient, getHouseholdId, householdPk, json, TABLE_NAME } from '../shared/db.mjs'

/**
 * GET /analytics?memberId=all|mem-xxx
 * Dynamically computes dashboard metrics & chart series directly from DynamoDB
 * so adding/updating/deleting ANY medicine, record, vital, or cycle updates charts instantly.
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET'
  if (method === 'OPTIONS') return json(200, { ok: true })

  const householdId = getHouseholdId(event)
  const memberIdFilter = event?.queryStringParameters?.memberId || 'all'

  try {
    const res = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': householdPk(householdId) },
      })
    )

    const all = res.Items || []
    const byType = (t) => all.filter((i) => i.entityType === t)

    const members = byType('members')
    const medicines = byType('medicines')
    const records = byType('records')
    const doctors = byType('doctors')
    const allergies = byType('allergies')
    const alerts = byType('alerts')
    const vitals = byType('vitals')

    const scope = (items) =>
      memberIdFilter === 'all' ? items : items.filter((i) => i.memberId === memberIdFilter)

    const scopedMeds = scope(medicines).filter((m) => m.active !== false)
    const takenCount = scopedMeds.filter((m) => Boolean(m.takenToday)).length
    const adherenceTodayPct =
      scopedMeds.length > 0 ? Math.round((takenCount / scopedMeds.length) * 100) : 0

    const recordsByMember = members.map((m) => ({
      memberId: m.id,
      name: m.name,
      nameHi: m.nameHi || m.name,
      count: records.filter((r) => r.memberId === m.id).length,
    }))

    const lowSupplyMeds = scopedMeds.filter((m) => Number(m.daysLeft) <= 7)

    return json(200, {
      computedAt: new Date().toISOString(),
      memberId: memberIdFilter,
      summary: {
        memberCount: members.length,
        activeMedicines: scopedMeds.length,
        medsTakenToday: takenCount,
        medsDueToday: Math.max(0, scopedMeds.length - takenCount),
        adherenceTodayPct,
        lowSupplyCount: lowSupplyMeds.length,
        recordsCount: scope(records).length,
        allergiesCount: scope(allergies).length,
        upcomingAppointments: (memberIdFilter === 'all'
          ? doctors
          : doctors.filter((d) => Array.isArray(d.memberIds) && d.memberIds.includes(memberIdFilter))
        ).filter((d) => Boolean(d.nextAppointment)).length,
        activeAlertRules: scope(alerts).filter((a) => a.enabled !== false).length,
      },
      recordsByMember,
      vitals: scope(vitals),
    })
  } catch (err) {
    console.error('Analytics handler error:', err)
    return json(500, { error: 'Failed to compute analytics', detail: err.message })
  }
}
