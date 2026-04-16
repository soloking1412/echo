import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { EchoConfig } from './config'
import type { LLMClient } from './llm'
import { sendToEcho } from './nudge'
import type { StateStore } from './state'
import { findGhostedThreads, formatNudge } from './unghost'
import { log } from './util/log'

const CHECK_INTERVAL_MS = 60_000 // check every minute
const MIN_SWEEP_INTERVAL_MS = 23 * 3_600_000 // at most once per 23 hours

export interface SweepTimer {
    stop(): void
    runNow(): Promise<void>
}

interface SweepDeps {
    sdk: IMessageSDK
    state: StateStore
    llm: LLMClient
    config: EchoConfig
}

export function startDailySweepTimer(deps: SweepDeps): SweepTimer {
    const { sdk, state, config } = deps

    async function runSweep(): Promise<void> {
        log.info('running un-ghost sweep')
        try {
            const nudges = await findGhostedThreads(sdk, state, config)

            if (nudges.length === 0) {
                await sendToEcho('Morning. Inbox is clean — no one waiting on you.', sdk, config)
            } else {
                const lines = nudges.map(formatNudge).join('\n\n')
                const msg = `Morning. You might be ghosting ${nudges.length}:\n\n${lines}\n\nReply 'help me reply to {name}' to draft.`
                await sendToEcho(msg, sdk, config)
                await state.update((s) => {
                    for (const n of nudges) {
                        s.nudges[n.chatId] = { handle: n.handle, lastNudgedAt: new Date().toISOString() }
                    }
                })
            }

            await state.update((s) => {
                s.lastSweepAt = new Date().toISOString()
            })
        } catch (err) {
            log.error('sweep failed', { err: String(err) })
        }
    }

    function shouldSweep(): boolean {
        const now = new Date()
        if (now.getHours() !== config.sweepHour) return false

        const lastSweep = state.snapshot.lastSweepAt
        if (!lastSweep) return true

        return Date.now() - new Date(lastSweep).getTime() >= MIN_SWEEP_INTERVAL_MS
    }

    const timer = setInterval(() => {
        if (shouldSweep()) runSweep().catch((err) => log.error('sweep error', { err: String(err) }))
    }, CHECK_INTERVAL_MS)

    return {
        stop() {
            clearInterval(timer)
        },
        runNow: runSweep,
    }
}
