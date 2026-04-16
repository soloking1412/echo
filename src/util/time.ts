export function median(values: number[]): number | null {
    if (values.length === 0) return null
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2 : (sorted[mid] ?? 0)
}

export function percentile(values: number[], p: number): number | null {
    if (values.length === 0) return null
    const sorted = [...values].sort((a, b) => a - b)
    const idx = Math.floor(p * (sorted.length - 1))
    return sorted[idx] ?? null
}

export function humanizeDuration(ms: number): string {
    const mins = Math.round(ms / 60_000)
    if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'}`
    const hours = Math.round(ms / 3_600_000)
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`
    const days = Math.round(ms / 86_400_000)
    return `${days} day${days === 1 ? '' : 's'}`
}

export function isBusinessHours(d: Date): boolean {
    const h = d.getHours()
    return h >= 8 && h < 22
}
