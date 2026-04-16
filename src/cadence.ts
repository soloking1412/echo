import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { Message } from '@photon-ai/imessage-kit'
import type { ContactStats } from './types'
import { median } from './util/time'

const MAX_GAP_MS = 14 * 24 * 3_600_000 // 14 days — dead-thread restarts, not reply latencies
const MIN_SAMPLES = 5

export function computeCadenceFromMessages(
    messages: Message[],
    handle: string,
    displayName: string | null
): ContactStats {
    const sorted = [...messages].sort((a, b) => a.date.getTime() - b.date.getTime())
    const gaps: number[] = []
    let lastInbound: Date | null = null

    for (const msg of sorted) {
        if (!msg.isFromMe) {
            lastInbound = msg.date
        } else if (lastInbound !== null) {
            const gap = msg.date.getTime() - lastInbound.getTime()
            if (gap > 0 && gap < MAX_GAP_MS) gaps.push(gap)
            lastInbound = null
        }
    }

    return {
        handle,
        displayName,
        medianReplyMs: gaps.length >= MIN_SAMPLES ? median(gaps) : null,
        sampleCount: gaps.length,
        lastComputedAt: new Date().toISOString(),
    }
}

export async function computeCadence(handle: string, sdk: IMessageSDK): Promise<ContactStats> {
    const result = await sdk.getMessages({ sender: handle, excludeOwnMessages: false, limit: 500 })
    const displayName = result.messages.find((m) => m.senderName)?.senderName ?? null
    return computeCadenceFromMessages([...result.messages], handle, displayName)
}
