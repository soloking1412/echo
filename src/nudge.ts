import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { EchoConfig } from './config'

export async function sendToEcho(text: string, sdk: IMessageSDK, config: EchoConfig): Promise<void> {
    const prefixed = text.startsWith('[echo]') ? text : `[echo] ${text}`

    if (config.dryRun) {
        console.log(`[dry-run→echo] ${prefixed}`)
        return
    }

    await sdk.send(config.echoChatId, prefixed)
}
