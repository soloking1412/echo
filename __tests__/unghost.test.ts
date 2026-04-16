import { describe, expect, test } from 'bun:test'
import type { Message } from '@photon-ai/imessage-kit'
import type { ContactStats } from '../src/types'
import { detectGhostTail } from '../src/unghost'

function makeMsg(opts: { isFromMe: boolean; date: Date; text?: string }): Message {
    return {
        id: Math.random().toString(),
        guid: Math.random().toString(),
        text: opts.text ?? 'hi',
        sender: opts.isFromMe ? 'me' : '+15551234567',
        senderName: opts.isFromMe ? null : 'Alex',
        chatId: 'iMessage;+15551234567',
        isGroupChat: false,
        service: 'iMessage',
        isRead: true,
        isFromMe: opts.isFromMe,
        isReaction: false,
        reactionType: null,
        isReactionRemoval: false,
        associatedMessageGuid: null,
        attachments: [],
        date: opts.date,
    }
}

const stats: ContactStats = {
    handle: '+15551234567',
    displayName: 'Alex',
    medianReplyMs: 3_600_000, // 1 hour
    sampleCount: 10,
    lastComputedAt: new Date().toISOString(),
}

describe('detectGhostTail', () => {
    test('empty messages returns null', () => {
        expect(detectGhostTail([], new Date(), stats)).toBeNull()
    })

    test('latest message from me — not ghosted', () => {
        const now = new Date()
        const msgs = [
            makeMsg({ isFromMe: false, date: new Date(now.getTime() - 48 * 3_600_000) }),
            makeMsg({ isFromMe: true, date: new Date(now.getTime() - 1 * 3_600_000) }),
        ]
        expect(detectGhostTail(msgs, now, stats)).toBeNull()
    })

    test('overdue thread detected', () => {
        const now = new Date()
        // 6 days ago they texted, no reply (medianReplyMs=1h, 6days/1h = 144x overdue)
        const msgs = [
            makeMsg({ isFromMe: true, date: new Date(now.getTime() - 10 * 24 * 3_600_000) }),
            makeMsg({ isFromMe: false, date: new Date(now.getTime() - 6 * 24 * 3_600_000) }),
        ]
        const result = detectGhostTail(msgs, now, stats)
        expect(result).not.toBeNull()
        expect(result!.severity).toBe('severe')
        expect(result!.overdueMs).toBeGreaterThan(5 * 24 * 3_600_000)
    })

    test('slightly overdue but within ratio threshold — null', () => {
        const now = new Date()
        // 2h overdue, medianReplyMs=1h → ratio=2 < threshold of 3
        const msgs = [
            makeMsg({ isFromMe: false, date: new Date(now.getTime() - 26 * 3_600_000) }), // 26h ago
        ]
        // medianReplyMs = 10h, overdueMs = 26h, ratio = 2.6 < 3
        const statsLong: ContactStats = { ...stats, medianReplyMs: 10 * 3_600_000 }
        expect(detectGhostTail(msgs, now, statsLong)).toBeNull()
    })

    test('under 24h floor — null even if high ratio', () => {
        const now = new Date()
        // 12h overdue, medianReplyMs=1min → huge ratio but <24h floor
        const msgs = [makeMsg({ isFromMe: false, date: new Date(now.getTime() - 12 * 3_600_000) })]
        const statsQuick: ContactStats = { ...stats, medianReplyMs: 60_000 }
        expect(detectGhostTail(msgs, now, statsQuick)).toBeNull()
    })
})
