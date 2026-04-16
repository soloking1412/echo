import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { EchoState } from './types'

const DEFAULT_STATE: EchoState = {
    version: 1,
    contacts: {},
    nudges: {},
    pendingDraft: null,
    lastSweepAt: null,
}

export class StateStore {
    private _snapshot: EchoState = { ...DEFAULT_STATE }

    constructor(private readonly path: string) {}

    async load(): Promise<EchoState> {
        await mkdir(dirname(this.path), { recursive: true })
        try {
            const raw = await readFile(this.path, 'utf8')
            this._snapshot = JSON.parse(raw) as EchoState
        } catch {
            this._snapshot = { ...DEFAULT_STATE }
            await this.save(this._snapshot)
        }
        return this._snapshot
    }

    async save(state: EchoState): Promise<void> {
        const tmp = `${this.path}.tmp`
        await writeFile(tmp, JSON.stringify(state, null, 2), 'utf8')
        await rename(tmp, this.path)
        this._snapshot = state
    }

    async update(mutator: (s: EchoState) => void): Promise<EchoState> {
        const next = structuredClone(this._snapshot)
        mutator(next)
        await this.save(next)
        return next
    }

    get snapshot(): EchoState {
        return this._snapshot
    }
}
