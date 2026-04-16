import type { IMessageSDK } from '@photon-ai/imessage-kit'
import { computeCadence } from './cadence'
import type { StateStore } from './state'
import type { ContactStats } from './types'

function extractHandle(chatId: string): string {
    // chatId formats: "iMessage;+15551234567", "iMessage;+;chat123", raw phone/email
    const parts = chatId.split(';')
    if (parts.length >= 2) {
        const last = parts[parts.length - 1] ?? ''
        // group chats have chatNNN pattern — not a handle
        if (last.startsWith('chat') || last === '+') return chatId
        if (last.length > 0) return last
    }
    return chatId
}

export async function resolveHandle(
    name: string,
    sdk: IMessageSDK
): Promise<{ handle: string; displayName: string | null } | null> {
    const chats = await sdk.listChats({ search: name, limit: 20, sortBy: 'recent' })

    const dms = chats.filter((c) => !c.isGroup)
    const nameL = name.toLowerCase()

    // prefer exact display name match in DMs
    const exact = dms.find((c) => c.displayName?.toLowerCase() === nameL)
    if (exact) {
        return { handle: extractHandle(exact.chatId), displayName: exact.displayName }
    }

    // partial match
    const partial = dms.find((c) => c.displayName?.toLowerCase().includes(nameL))
    if (partial) {
        return { handle: extractHandle(partial.chatId), displayName: partial.displayName }
    }

    // fallback: search message text for the name and infer from most common sender
    const result = await sdk.getMessages({ search: name, limit: 30, excludeOwnMessages: false })
    const inbound = result.messages.filter((m) => !m.isFromMe)

    if (inbound.length === 0) return null

    const freq: Record<string, number> = {}
    for (const m of inbound) {
        freq[m.sender] = (freq[m.sender] ?? 0) + 1
    }

    const topSender = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]
    if (!topSender) return null

    const [handle] = topSender
    const nameFromMsg = inbound.find((m) => m.sender === handle)?.senderName ?? null
    return { handle, displayName: nameFromMsg }
}

export async function getContactStats(handle: string, state: StateStore, sdk: IMessageSDK): Promise<ContactStats> {
    const cached = state.snapshot.contacts[handle]
    if (cached) {
        const age = Date.now() - new Date(cached.lastComputedAt).getTime()
        if (age < 24 * 3_600_000) return cached
    }

    const stats = await computeCadence(handle, sdk)
    await state.update((s) => {
        s.contacts[handle] = stats
    })
    return stats
}
