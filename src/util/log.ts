const verbose = process.env.DEBUG === 'echo'

function fmt(level: string, msg: string, meta?: Record<string, unknown>): string {
    const ts = new Date().toISOString()
    const base = `[echo] ${ts} ${level}: ${msg}`
    return meta && Object.keys(meta).length > 0 ? `${base} ${JSON.stringify(meta)}` : base
}

export const log = {
    info(msg: string, meta?: Record<string, unknown>): void {
        console.log(fmt('INFO', msg, meta))
    },
    warn(msg: string, meta?: Record<string, unknown>): void {
        console.warn(fmt('WARN', msg, meta))
    },
    error(msg: string, meta?: Record<string, unknown>): void {
        console.error(fmt('ERROR', msg, meta))
    },
    debug(msg: string, meta?: Record<string, unknown>): void {
        if (verbose) console.log(fmt('DEBUG', msg, meta))
    },
}
