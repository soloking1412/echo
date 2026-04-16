import { IMessageSDK } from '@photon-ai/imessage-kit'
import { loadConfig } from './config'
import { createLLM } from './llm'
import { sendToEcho } from './nudge'
import { handleIncomingMessage } from './router'
import { StateStore } from './state'
import { startDailySweepTimer } from './sweep'
import { log } from './util/log'

async function main(): Promise<void> {
    const config = loadConfig()
    const state = new StateStore(config.statePath)
    await state.load()

    const llm = createLLM(config.ollamaHost, config.ollamaModel)
    const llmReady = await llm.ping()

    if (!llmReady) {
        log.warn('Ollama unreachable', { host: config.ollamaHost })
    }

    const sdk = new IMessageSDK({
        watcher: { excludeOwnMessages: false, pollInterval: 2000 },
    })

    await sdk.startWatching({
        onMessage: async (msg) => {
            await handleIncomingMessage(msg, { sdk, llm, state, config })
        },
        onError: (err) => {
            log.error('watcher error', { err: err.message })
        },
    })

    const sweep = startDailySweepTimer({ sdk, state, llm, config })

    const startMsg = llmReady
        ? `online — model: ${config.ollamaModel}`
        : `warning: Ollama unreachable at ${config.ollamaHost}. Start with \`ollama serve\``

    await sendToEcho(startMsg, sdk, config)
    log.info('Echo started', { chatId: config.echoChatId, dryRun: config.dryRun })

    async function shutdown(): Promise<void> {
        log.info('shutting down')
        sweep.stop()
        sdk.stopWatching()
        await sdk.close()
        process.exit(0)
    }

    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
}

main().catch((err) => {
    log.error('fatal', { err: String(err) })
    process.exit(1)
})
