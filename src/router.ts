import type { Message } from '@photon-ai/imessage-kit'
import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { EchoConfig } from './config'
import { draftReply, editPendingDraft, sendPendingDraft } from './draft'
import { classifyIntent } from './intent'
import type { LLMClient } from './llm'
import { answerMemoryQuestion } from './memory'
import { sendToEcho } from './nudge'
import type { StateStore } from './state'
import { findGhostedThreads, formatNudge } from './unghost'
import { log } from './util/log'

export interface RouterDeps {
    sdk: IMessageSDK
    llm: LLMClient
    state: StateStore
    config: EchoConfig
}

export async function handleIncomingMessage(msg: Message, deps: RouterDeps): Promise<void> {
    const { sdk, llm, state, config } = deps

    if (msg.chatId !== config.echoChatId) return
    if (!msg.isFromMe) return
    if (msg.text === null || msg.isReaction) return
    if (msg.text.startsWith('[echo]')) return // anti-loop

    log.debug('incoming command', { text: msg.text.slice(0, 60) })

    try {
        const intent = await classifyIntent(msg.text, llm, state.snapshot.pendingDraft !== null)
        log.info('intent', { kind: intent.kind })

        switch (intent.kind) {
            case 'memoryQuery': {
                const answer = await answerMemoryQuestion(intent.question, sdk, llm)
                await sendToEcho(answer, sdk, config)
                break
            }

            case 'unghostCheck': {
                const nudges = await findGhostedThreads(sdk, state, config)
                if (nudges.length === 0) {
                    await sendToEcho('Inbox is clean — no one waiting on you.', sdk, config)
                } else {
                    const lines = nudges.map(formatNudge).join('\n\n')
                    const header = `You might be ghosting ${nudges.length}:\n\n`
                    await sendToEcho(`${header + lines}\n\nReply 'help me reply to {name}' to draft.`, sdk, config)
                    await state.update((s) => {
                        for (const n of nudges) {
                            s.nudges[n.chatId] = { handle: n.handle, lastNudgedAt: new Date().toISOString() }
                        }
                    })
                }
                break
            }

            case 'draftHelp': {
                const result = await draftReply(intent.who, sdk, llm, state)
                if ('error' in result) {
                    await sendToEcho(result.error, sdk, config)
                } else {
                    const name = result.displayName ?? result.handle
                    const body = `Draft to ${name}:\n\n${result.draft}\n\nReply 'send' to send, or tell me what to change.`
                    await sendToEcho(body, sdk, config)
                }
                break
            }

            case 'confirmDraft': {
                const pending = state.snapshot.pendingDraft
                if (!pending) {
                    await sendToEcho('No draft waiting — ask me to help you reply to someone first.', sdk, config)
                    break
                }
                const result = await sendPendingDraft(sdk, state, config)
                const name = pending.displayName ?? pending.to
                await sendToEcho(
                    result.success ? `sent to ${name}` : `error sending: ${result.error ?? 'unknown'}`,
                    sdk,
                    config
                )
                break
            }

            case 'editDraft': {
                if (!state.snapshot.pendingDraft) {
                    await sendToEcho('No draft to edit — ask me to help you reply to someone first.', sdk, config)
                    break
                }
                const revised = await editPendingDraft(intent.edits, llm, state)
                await sendToEcho(`updated draft:\n\n${revised}\n\nReply 'send' to send, or keep editing.`, sdk, config)
                break
            }

            case 'cancelDraft': {
                await state.update((s) => {
                    s.pendingDraft = null
                })
                await sendToEcho('cancelled', sdk, config)
                break
            }

            case 'ignore':
                break
        }
    } catch (err) {
        log.error('handler error', { err: String(err) })
        await sendToEcho(`error: ${err instanceof Error ? err.message : String(err)}`, sdk, config)
    }
}
