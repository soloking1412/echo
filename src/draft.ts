import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { Message } from '@photon-ai/imessage-kit'
import type { EchoConfig } from './config'
import { resolveHandle } from './contacts'
import type { LLMClient } from './llm'
import { EDIT_DRAFT_SYSTEM, VOICE_DRAFT_SYSTEM } from './prompts'
import type { StateStore } from './state'
import { truncate } from './util/text'
import { buildVoiceProfile } from './voice'

function formatContext(messages: Message[]): string {
    return [...messages]
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .map((m) => {
            const who = m.isFromMe ? 'me' : (m.senderName ?? m.sender)
            return `${who}: ${truncate(m.text ?? '[non-text]', 300)}`
        })
        .join('\n')
}

export async function draftReply(
    targetName: string,
    sdk: IMessageSDK,
    llm: LLMClient,
    state: StateStore
): Promise<{ draft: string; displayName: string | null; handle: string } | { error: string }> {
    const resolved = await resolveHandle(targetName, sdk)
    if (!resolved) return { error: `I couldn't find "${targetName}" in your recent chats.` }

    const { handle, displayName } = resolved

    const [voiceProfile, contextResult] = await Promise.all([
        buildVoiceProfile(handle, sdk),
        sdk.getMessages({ sender: handle, limit: 10, excludeOwnMessages: false }),
    ])

    const contextText = formatContext([...contextResult.messages])
    const samplesText =
        voiceProfile.samples.length > 0
            ? voiceProfile.samples.map((s, i) => `${i + 1}. ${s}`).join('\n')
            : '(no previous messages found — draft may not match your voice)'

    const userPrompt = [
        'Recent conversation:',
        contextText,
        '',
        'Your recent messages to this person (for voice matching):',
        samplesText,
        '',
        'Write a reply to their latest message.',
    ].join('\n')

    const draft = await llm.chat(
        [
            { role: 'system', content: VOICE_DRAFT_SYSTEM },
            { role: 'user', content: userPrompt },
        ],
        { temperature: 0.7 }
    )

    const contextIds = contextResult.messages.map((m) => m.id)
    await state.update((s) => {
        s.pendingDraft = {
            to: handle,
            displayName,
            draftText: draft,
            contextMessageIds: contextIds,
            createdAt: new Date().toISOString(),
        }
    })

    return { draft, displayName, handle }
}

export async function sendPendingDraft(
    sdk: IMessageSDK,
    state: StateStore,
    config: EchoConfig
): Promise<{ success: boolean; to: string; error?: string }> {
    const pending = state.snapshot.pendingDraft
    if (!pending) return { success: false, to: '', error: 'No draft pending.' }

    if (config.dryRun) {
        console.log(`[dry-run→send] to=${pending.to}: ${pending.draftText}`)
    } else {
        await sdk.send(pending.to, pending.draftText)
    }

    await state.update((s) => {
        s.pendingDraft = null
    })

    return { success: true, to: pending.to }
}

export async function editPendingDraft(edits: string, llm: LLMClient, state: StateStore): Promise<string> {
    const pending = state.snapshot.pendingDraft
    if (!pending) throw new Error('No draft to edit.')

    const revised = await llm.chat([
        { role: 'system', content: EDIT_DRAFT_SYSTEM },
        { role: 'user', content: `Original draft:\n${pending.draftText}\n\nEdit instruction: ${edits}` },
    ])

    await state.update((s) => {
        if (s.pendingDraft) s.pendingDraft.draftText = revised
    })

    return revised
}
