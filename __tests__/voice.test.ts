import { describe, expect, test } from 'bun:test'
import type { Message } from '@photon-ai/imessage-kit'
import { buildVoiceProfileFromMessages } from '../src/voice'

function makeMsg(opts: { isFromMe: boolean; text: string | null; isReaction?: boolean }): Message {
    return {
        id: Math.random().toString(),
        guid: Math.random().toString(),
        text: opts.text,
        sender: opts.isFromMe ? 'me' : '+15551234567',
        senderName: null,
        chatId: 'iMessage;+15551234567',
        isGroupChat: false,
        service: 'iMessage',
        isRead: true,
        isFromMe: opts.isFromMe,
        isReaction: opts.isReaction ?? false,
        reactionType: null,
        isReactionRemoval: false,
        associatedMessageGuid: null,
        attachments: [],
        date: new Date(),
    }
}

describe('buildVoiceProfileFromMessages', () => {
    test('only includes outbound non-reaction messages with text', () => {
        const messages: Message[] = [
            makeMsg({ isFromMe: true, text: 'hey!' }),
            makeMsg({ isFromMe: false, text: 'hi back' }),
            makeMsg({ isFromMe: true, text: null }), // no text — excluded
            makeMsg({ isFromMe: true, text: 'lol', isReaction: true }), // reaction — excluded
            makeMsg({ isFromMe: true, text: 'ya for sure' }),
        ]
        const profile = buildVoiceProfileFromMessages(messages, '+15551234567', 20)
        expect(profile.samples).toHaveLength(2)
        expect(profile.samples).toContain('hey!')
        expect(profile.samples).toContain('ya for sure')
    })

    test('respects count limit', () => {
        const messages: Message[] = Array.from({ length: 30 }, (_, i) => makeMsg({ isFromMe: true, text: `msg ${i}` }))
        const profile = buildVoiceProfileFromMessages(messages, '+15551234567', 5)
        expect(profile.samples).toHaveLength(5)
    })

    test('empty messages returns empty samples', () => {
        const profile = buildVoiceProfileFromMessages([], '+15551234567', 20)
        expect(profile.samples).toHaveLength(0)
    })
})
