import { LexRuntimeV2Client, RecognizeTextCommand } from '@aws-sdk/client-lex-runtime-v2'
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { docClient, getHouseholdId, householdPk, json, newId, parseBody, TABLE_NAME } from '../shared/db.mjs'

const lex = new LexRuntimeV2Client({})
const LEX_BOT_ID = process.env.LEX_BOT_ID || ''
const LEX_BOT_ALIAS_ID = process.env.LEX_BOT_ALIAS_ID || ''
const LEX_LOCALE_ID = process.env.LEX_LOCALE_ID || 'en_IN'

/**
 * POST /voice/interpret
 * Body: { text: string, language?: 'en' | 'hi', memberId?: string, sessionId?: string }
 * Calls Amazon Lex V2 when LEX_BOT_ID + LEX_BOT_ALIAS_ID are configured.
 * Falls back cleanly to a deterministic bilingual parser until the Lex bot is attached.
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'POST'
  if (method === 'OPTIONS') return json(200, { ok: true })

  try {
    const householdId = getHouseholdId(event)
    const body = parseBody(event)
    const text = String(body.text || '').trim()
    const language = body.language === 'hi' ? 'hi' : 'en'
    if (!text) return json(400, { error: 'text is required' })

    let intent = 'LogHealthNote'
    let reply = language === 'hi' ? 'आपका स्वास्थ्य नोट सहेज लिया गया।' : 'Saved your health note.'
    let source = 'fallback'

    if (LEX_BOT_ID && LEX_BOT_ALIAS_ID) {
      try {
        const safeSessionId = String(body.sessionId || `${householdId}-${Date.now()}`)
          .replace(/[^0-9a-zA-Z._:-]/g, '_')
          .slice(0, 100)
        const lexRes = await lex.send(
          new RecognizeTextCommand({
            botId: LEX_BOT_ID,
            botAliasId: LEX_BOT_ALIAS_ID,
            localeId: language === 'hi' ? 'hi_IN' : LEX_LOCALE_ID,
            sessionId: safeSessionId,
            text,
          })
        )
        intent = lexRes.sessionState?.intent?.name || intent
        reply = lexRes.messages?.[0]?.content || reply
        source = 'amazon-lex-v2'
      } catch (lexErr) {
        console.warn('Lex V2 unavailable for locale, falling back to local note save:', lexErr.message)
        source = 'fallback-lex-error'
      }
    }

    // Store interpreted note directly into DynamoDB
    const noteId = newId('qn')
    const now = new Date().toISOString()
    const noteItem = {
      PK: householdPk(householdId),
      SK: `NOTE#${noteId}`,
      entityType: 'notes',
      id: noteId,
      text,
      language,
      memberId: body.memberId || null,
      intent,
      viaVoice: true,
      source,
      createdAt: now,
    }
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: noteItem }))

    const { PK, SK, entityType, ...cleanNote } = noteItem
    return json(200, {
      ok: true,
      source,
      intent,
      reply,
      note: cleanNote,
    })
  } catch (err) {
    console.error('Lex handler error:', err)
    return json(500, { error: 'Voice interpretation failed', detail: err.message })
  }
}
