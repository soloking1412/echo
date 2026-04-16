import { describe, expect, test } from 'bun:test'
import { extractKeywords, normalizeHandle, truncate } from '../src/util/text'

describe('extractKeywords', () => {
    test('removes stopwords', () => {
        const kw = extractKeywords('what restaurant did the cat visit')
        expect(kw).not.toContain('what')
        expect(kw).not.toContain('the')
        expect(kw).not.toContain('did')
        expect(kw).toContain('restaurant')
        expect(kw).toContain('cat')
        expect(kw).toContain('visit')
    })

    test('lowercases', () => {
        const kw = extractKeywords('Williamsburg')
        expect(kw).toContain('williamsburg')
    })

    test('deduplicates', () => {
        const kw = extractKeywords('restaurant restaurant cafe')
        expect(kw.filter((k) => k === 'restaurant').length).toBe(1)
    })

    test('empty string returns empty', () => {
        expect(extractKeywords('')).toEqual([])
    })
})

describe('truncate', () => {
    test('short string unchanged', () => {
        expect(truncate('hello', 10)).toBe('hello')
    })

    test('long string truncated with ellipsis', () => {
        const result = truncate('hello world', 8)
        expect(result.length).toBe(8)
        expect(result.endsWith('…')).toBe(true)
    })

    test('exact max length unchanged', () => {
        expect(truncate('hello', 5)).toBe('hello')
    })
})

describe('normalizeHandle', () => {
    test('trims whitespace', () => {
        expect(normalizeHandle('  +15551234 ')).toBe('+15551234')
    })

    test('lowercases emails', () => {
        expect(normalizeHandle('User@Example.COM')).toBe('user@example.com')
    })
})
