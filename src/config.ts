import { homedir } from 'node:os'
import { join } from 'node:path'

export interface EchoConfig {
    echoChatId: string
    ollamaHost: string
    ollamaModel: string
    statePath: string
    stateDir: string
    dryRun: boolean
    sweepHour: number
}

export function loadConfig(): EchoConfig {
    const echoChatId = process.env.ECHO_CHAT_ID ?? ''
    if (!echoChatId) {
        console.error('Error: ECHO_CHAT_ID is not set. Run `bun run list-chats` to find it.')
        process.exit(1)
    }

    const sweepHourRaw = Number(process.env.ECHO_SWEEP_HOUR ?? '9')
    const sweepHour = Number.isFinite(sweepHourRaw) && sweepHourRaw >= 0 && sweepHourRaw <= 23 ? sweepHourRaw : 9

    const stateDir = join(homedir(), '.echo')
    const statePath = join(stateDir, 'state.json')

    return Object.freeze({
        echoChatId,
        ollamaHost: process.env.OLLAMA_HOST ?? 'http://localhost:11434',
        ollamaModel: process.env.OLLAMA_MODEL ?? 'llama3.1:8b',
        statePath,
        stateDir,
        dryRun: process.env.ECHO_DRY_RUN === '1',
        sweepHour,
    })
}
