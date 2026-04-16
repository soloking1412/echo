export interface ChatMessage {
    role: 'system' | 'user' | 'assistant'
    content: string
}

export class LLMError extends Error {
    constructor(msg: string) {
        super(msg)
        this.name = 'LLMError'
    }
}

export interface LLMClient {
    chat(messages: ChatMessage[], opts?: { temperature?: number }): Promise<string>
    chatJSON<T>(messages: ChatMessage[], opts?: { schemaHint: string }): Promise<T>
    ping(): Promise<boolean>
}

export function createLLM(host: string, model: string): LLMClient {
    async function chat(messages: ChatMessage[], opts?: { temperature?: number }): Promise<string> {
        const res = await fetch(`${host}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                messages,
                stream: false,
                options: { temperature: opts?.temperature ?? 0.3 },
            }),
        })
        if (!res.ok) throw new LLMError(`Ollama returned ${res.status}: ${await res.text()}`)
        const data = (await res.json()) as { message: { content: string } }
        return data.message.content.trim()
    }

    async function chatJSON<T>(messages: ChatMessage[], opts?: { schemaHint: string }): Promise<T> {
        const systemHint = opts?.schemaHint
            ? `Return ONLY valid JSON matching this schema: ${opts.schemaHint}`
            : 'Return ONLY valid JSON.'

        const augmented: ChatMessage[] = [...messages, { role: 'system', content: systemHint }]

        for (let attempt = 0; attempt < 2; attempt++) {
            const res = await fetch(`${host}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model, messages: augmented, stream: false, format: 'json' }),
            })
            if (!res.ok) throw new LLMError(`Ollama returned ${res.status}: ${await res.text()}`)
            const data = (await res.json()) as { message: { content: string } }
            try {
                return JSON.parse(data.message.content) as T
            } catch {
                if (attempt === 0) {
                    augmented.push({
                        role: 'user',
                        content: 'Your response was not valid JSON. Try again with ONLY valid JSON.',
                    })
                }
            }
        }
        throw new LLMError('Could not parse JSON from LLM after 2 attempts')
    }

    async function ping(): Promise<boolean> {
        try {
            const res = await fetch(`${host}/api/tags`)
            return res.ok
        } catch {
            return false
        }
    }

    return { chat, chatJSON, ping }
}
