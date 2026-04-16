export type Intent =
    | { kind: 'memoryQuery'; question: string }
    | { kind: 'unghostCheck' }
    | { kind: 'draftHelp'; who: string }
    | { kind: 'confirmDraft' }
    | { kind: 'editDraft'; edits: string }
    | { kind: 'cancelDraft' }
    | { kind: 'ignore'; reason: string }

export interface ContactStats {
    handle: string
    displayName: string | null
    medianReplyMs: number | null
    sampleCount: number
    lastComputedAt: string
}

export interface PendingDraft {
    to: string
    displayName: string | null
    draftText: string
    contextMessageIds: string[]
    createdAt: string
}

export interface NudgeRecord {
    handle: string
    lastNudgedAt: string
}

export interface EchoState {
    version: 1
    contacts: Record<string, ContactStats>
    nudges: Record<string, NudgeRecord>
    pendingDraft: PendingDraft | null
    lastSweepAt: string | null
}
