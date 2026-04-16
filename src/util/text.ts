const STOPWORDS = new Set([
    'a',
    'an',
    'the',
    'and',
    'or',
    'but',
    'in',
    'on',
    'at',
    'to',
    'for',
    'of',
    'with',
    'by',
    'from',
    'is',
    'was',
    'are',
    'were',
    'be',
    'been',
    'being',
    'have',
    'has',
    'had',
    'do',
    'does',
    'did',
    'will',
    'would',
    'could',
    'should',
    'may',
    'might',
    'can',
    'that',
    'this',
    'these',
    'those',
    'it',
    'its',
    'what',
    'which',
    'who',
    'whom',
    'when',
    'where',
    'why',
    'how',
    'all',
    'any',
    'both',
    'each',
    'few',
    'more',
    'most',
    'no',
    'not',
    'only',
    'same',
    'so',
    'than',
    'too',
    'very',
    'just',
    'about',
    'i',
    'me',
    'my',
    'you',
    'your',
    'he',
    'she',
    'we',
    'they',
    'said',
    'say',
    'tell',
    'told',
    'did',
    'there',
])

export function extractKeywords(text: string): string[] {
    const tokens = text
        .toLowerCase()
        .replace(/[^a-z0-9\s'-]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 1 && !STOPWORDS.has(t))

    return [...new Set(tokens)]
}

export function truncate(s: string, max: number): string {
    return s.length <= max ? s : `${s.slice(0, max - 1)}…`
}

export function normalizeHandle(h: string): string {
    return h.trim().toLowerCase()
}
