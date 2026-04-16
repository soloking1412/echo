import type { LLMClient } from './llm'
import { INTENT_CLASSIFIER_SYSTEM } from './prompts'
import type { Intent } from './types'
import { log } from './util/log'

const UNGHOST_RE = /^(un-?ghost|who am i ghosting|check ghosts?|sweep now|ghosting check)$/i
const CONFIRM_RE = /^(send|send it|yes|ya|yep|yup|ok|okay|do it|go)$/i
const CANCEL_RE = /^(cancel|nvm|nevermind|never mind|stop|no|nope)$/i

export async function classifyIntent(text: string, llm: LLMClient, hasPendingDraft: boolean): Promise<Intent> {
    const trimmed = text.trim()

    if (UNGHOST_RE.test(trimmed)) return { kind: 'unghostCheck' }

    if (hasPendingDraft) {
        if (CONFIRM_RE.test(trimmed)) return { kind: 'confirmDraft' }
        if (CANCEL_RE.test(trimmed)) return { kind: 'cancelDraft' }
    }

    try {
        const context = hasPendingDraft
            ? 'Note: the user has a draft pending. "send", "yes", etc. → confirmDraft. Edit instructions → editDraft.'
            : ''

        const messages = [
            { role: 'system' as const, content: INTENT_CLASSIFIER_SYSTEM + (context ? `\n\n${context}` : '') },
            { role: 'user' as const, content: trimmed },
        ]

        const result = await llm.chatJSON<Intent>(messages, {
            schemaHint:
                '{"kind":"memoryQuery"|"unghostCheck"|"draftHelp"|"confirmDraft"|"editDraft"|"cancelDraft"|"ignore"}',
        })

        if (
            ['memoryQuery', 'unghostCheck', 'draftHelp', 'confirmDraft', 'editDraft', 'cancelDraft', 'ignore'].includes(
                result.kind
            )
        ) {
            return result
        }
    } catch (err) {
        log.warn('intent classification failed, falling back to memoryQuery', { err: String(err) })
    }

    return { kind: 'memoryQuery', question: trimmed }
}
