import { describe, expect, test } from 'bun:test'
import type { Message } from '@photon-ai/imessage-kit'
import { computeCadenceFromMessages } from '../src/cadence'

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

const HANDLE = '+15551234567'

describe('computeCadenceFromMessages', () => {
    test('empty returns null median', () => {
        const stats = computeCadenceFromMessages([], HANDLE, null)
        expect(stats.medianReplyMs).toBeNull()
        expect(stats.sampleCount).toBe(0)
    })

    test('fewer than 5 gaps returns null median', () => {
        const base = new Date('2024-01-01T10:00:00Z').getTime()
        const messages: Message[] = [
            makeMsg({ isFromMe: false, date: new Date(base) }),
            makeMsg({ isFromMe: true, date: new Date(base + 60_000) }), // 1 min gap
            makeMsg({ isFromMe: false, date: new Date(base + 120_000) }),
            makeMsg({ isFromMe: true, date: new Date(base + 240_000) }), // 2 min gap
        ]
        const stats = computeCadenceFromMessages(messages, HANDLE, null)
        expect(stats.medianReplyMs).toBeNull()
        expect(stats.sampleCount).toBe(2)
    })

    test('computes median with sufficient samples', () => {
        const base = new Date('2024-01-01T10:00:00Z').getTime()
        const oneMin = 60_000
        const messages: Message[] = []
        // 5 exchanges with gaps: 1min, 2min, 3min, 4min, 5min → median = 3min
        const gaps = [1, 2, 3, 4, 5].map((n) => n * oneMin)
        let t = base
        for (const gap of gaps) {
            messages.push(makeMsg({ isFromMe: false, date: new Date(t) }))
            t += gap
            messages.push(makeMsg({ isFromMe: true, date: new Date(t) }))
            t += oneMin
        }
        const stats = computeCadenceFromMessages(messages, HANDLE, null)
        expect(stats.medianReplyMs).toBe(3 * oneMin)
        expect(stats.sampleCount).toBe(5)
    })

    test('filters gaps over 14 days', () => {
        const base = new Date('2024-01-01T10:00:00Z').getTime()
        const oneMin = 60_000
        const fifteenDays = 15 * 24 * 3_600_000
        // one very old gap that should be filtered, then 5 normal ones
        const messages: Message[] = [
            makeMsg({ isFromMe: false, date: new Date(base) }),
            makeMsg({ isFromMe: true, date: new Date(base + fifteenDays) }), // filtered out
        ]
        const normalBase = base + fifteenDays + oneMin
        let t = normalBase
        for (let i = 0; i < 5; i++) {
            messages.push(makeMsg({ isFromMe: false, date: new Date(t) }))
            t += oneMin
            messages.push(makeMsg({ isFromMe: true, date: new Date(t) }))
            t += oneMin
        }
        const stats = computeCadenceFromMessages(messages, HANDLE, null)
        expect(stats.medianReplyMs).toBe(oneMin)
        expect(stats.sampleCount).toBe(5) // the 15-day gap excluded
    })
})
