import type { IMessageSDK } from '@photon-ai/imessage-kit'
import type { Message } from '@photon-ai/imessage-kit'
import { truncate } from './util/text'

export interface VoiceProfile {
    handle: string
    samples: string[]
}

export function buildVoiceProfileFromMessages(messages: Message[], handle: string, count: number): VoiceProfile {
    const outbound = messages
        .filter((m) => m.isFromMe && !m.isReaction && m.text !== null && m.text.trim().length > 0)
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, count)
        .map((m) => truncate(m.text!, 400))

    return { handle, samples: outbound }
}

export async function buildVoiceProfile(
    handle: string,
    sdk: IMessageSDK,
    opts?: { count?: number }
): Promise<VoiceProfile> {
    const count = opts?.count ?? 20
    const result = await sdk.getMessages({ sender: handle, excludeOwnMessages: false, limit: 100 })
    return buildVoiceProfileFromMessages([...result.messages], handle, count)
}
