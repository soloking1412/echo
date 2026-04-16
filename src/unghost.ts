import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { Message } from '@photon-ai/imessage-kit'
import type { EchoConfig } from './config'
import { getContactStats } from './contacts'
import type { StateStore } from './state'
import type { ContactStats } from './types'
import { truncate } from './util/text'
import { humanizeDuration } from './util/time'

const DEFAULT_EXPECTED_MS = 12 * 3_600_000 // 12 hours fallback
const MIN_OVERDUE_MS = 24 * 3_600_000 // 24 hours hard floor
const OVERDUE_RATIO_THRESHOLD = 3
const NUDGE_COOLDOWN_MS = 48 * 3_600_000 // don't nudge same person within 48h
const DORMANT_THRESHOLD_MS = 30 * 24 * 3_600_000 // ignore threads silent for 30+ days

export interface Nudge {
    handle: string
    displayName: string | null
    chatId: string
    overdueMs: number
    expectedMs: number | null
    lastInboundPreview: string
    severity: 'mild' | 'moderate' | 'severe'
}

function getSeverity(ratio: number): 'mild' | 'moderate' | 'severe' {
    if (ratio >= 10) return 'severe'
    if (ratio >= 5) return 'moderate'
    return 'mild'
}

export function detectGhostTail(
    messages: Message[],
    now: Date,
    stats: ContactStats
): Omit<Nudge, 'handle' | 'displayName' | 'chatId'> | null {
    const sorted = [...messages].sort((a, b) => b.date.getTime() - a.date.getTime())
    if (sorted.length === 0) return null

    // if the latest message is from me, thread is not ghosted
    if (sorted[0]?.isFromMe) return null

    // walk inbound tail
    let oldestInTail: Message | null = null
    for (const msg of sorted) {
        if (msg.isFromMe) break
        oldestInTail = msg
    }

    if (!oldestInTail) return null

    const overdueMs = now.getTime() - oldestInTail.date.getTime()
    if (overdueMs < MIN_OVERDUE_MS) return null

    const expectedMs = stats.medianReplyMs ?? DEFAULT_EXPECTED_MS
    const ratio = overdueMs / expectedMs

    if (ratio < OVERDUE_RATIO_THRESHOLD) return null

    return {
        overdueMs,
        expectedMs: stats.medianReplyMs,
        lastInboundPreview: truncate(oldestInTail.text ?? '[non-text message]', 80),
        severity: getSeverity(ratio),
    }
}

export async function findGhostedThreads(sdk: IMessageSDK, state: StateStore, config: EchoConfig): Promise<Nudge[]> {
    const chats = await sdk.listChats({ type: 'dm', sortBy: 'recent', limit: 50 })
    const now = new Date()
    const nudges: Nudge[] = []

    for (const chat of chats) {
        if (chat.chatId === config.echoChatId) continue
        if (chat.isGroup) continue
        if (!chat.lastMessageAt) continue
        if (now.getTime() - chat.lastMessageAt.getTime() > DORMANT_THRESHOLD_MS) continue

        const nudgeRecord = state.snapshot.nudges[chat.chatId]
        if (nudgeRecord && now.getTime() - new Date(nudgeRecord.lastNudgedAt).getTime() < NUDGE_COOLDOWN_MS) continue

        const result = await sdk.getMessages({ chatId: chat.chatId, limit: 10, excludeOwnMessages: false })
        if (result.messages.length === 0) continue

        // infer a handle from the first inbound message sender
        const inboundMsg = [...result.messages].find((m) => !m.isFromMe)
        const handle = inboundMsg?.sender ?? chat.chatId

        const stats = await getContactStats(handle, state, sdk)
        const tail = detectGhostTail([...result.messages], now, stats)
        if (!tail) continue

        nudges.push({
            handle,
            displayName: chat.displayName ?? inboundMsg?.senderName ?? null,
            chatId: chat.chatId,
            ...tail,
        })
    }

    return nudges
        .sort(
            (a, b) =>
                b.overdueMs / (b.expectedMs ?? DEFAULT_EXPECTED_MS) -
                a.overdueMs / (a.expectedMs ?? DEFAULT_EXPECTED_MS)
        )
        .slice(0, 5)
}

export function formatNudge(n: Nudge): string {
    const name = n.displayName ?? n.handle
    const overdue = humanizeDuration(n.overdueMs)
    const expected = n.expectedMs ? `~${humanizeDuration(n.expectedMs)}` : 'usually quick'
    return `• ${name} — ${overdue} overdue (usually ${expected}).\n  "${n.lastInboundPreview}"`
}
