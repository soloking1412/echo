import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { Message } from '@photon-ai/imessage-kit'
import { resolveHandle } from './contacts'
import type { LLMClient } from './llm'
import { MEMORY_ANSWER_SYSTEM, MEMORY_NER_SYSTEM } from './prompts'
import { extractKeywords, truncate } from './util/text'

function formatMessage(m: Message): string {
    const date = m.date.toISOString().slice(0, 10)
    const who = m.isFromMe ? 'me' : (m.senderName ?? m.sender)
    return `[${date}] ${who}: ${truncate(m.text ?? '', 300)}`
}

function dedupe(messages: Message[]): Message[] {
    const seen = new Set<string>()
    return messages.filter((m) => {
        if (seen.has(m.id)) return false
        seen.add(m.id)
        return true
    })
}

export async function answerMemoryQuestion(question: string, sdk: IMessageSDK, llm: LLMClient): Promise<string> {
    const keywords = extractKeywords(question)
    if (keywords.length === 0) return "I couldn't find anything — try rephrasing with more specific words."

    const nerResponse = await llm.chatJSON<{ name: string | null }>(
        [
            { role: 'system', content: MEMORY_NER_SYSTEM },
            { role: 'user', content: question },
        ],
        { schemaHint: '{"name": string | null}' }
    )

    const resolved = nerResponse.name ? await resolveHandle(nerResponse.name, sdk) : null
    const handle = resolved?.handle ?? null

    const topKeyword = keywords[0] ?? ''
    const secondKeyword = keywords[1] ?? null

    const queries: Promise<readonly Message[]>[] = []

    if (handle && topKeyword) {
        queries.push(
            sdk
                .getMessages({ sender: handle, search: topKeyword, limit: 30, excludeOwnMessages: false })
                .then((r) => r.messages)
        )
    }

    if (topKeyword) {
        queries.push(
            sdk.getMessages({ search: topKeyword, limit: 50, excludeOwnMessages: false }).then((r) => r.messages)
        )
    }

    if (secondKeyword) {
        queries.push(
            sdk.getMessages({ search: secondKeyword, limit: 50, excludeOwnMessages: false }).then((r) => r.messages)
        )
    }

    const batches = await Promise.all(queries)
    const all = dedupe(batches.flat() as Message[])
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, 30)

    if (all.length === 0) return "I couldn't find anything about that in your messages."

    const history = all.map(formatMessage).join('\n')
    const answer = await llm.chat([
        { role: 'system', content: MEMORY_ANSWER_SYSTEM },
        { role: 'user', content: `Messages:\n${history}\n\nQuestion: ${question}` },
    ])

    return answer
}
