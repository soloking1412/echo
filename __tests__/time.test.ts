import { describe, expect, test } from 'bun:test'
import { humanizeDuration, median, percentile } from '../src/util/time'

describe('median', () => {
    test('empty returns null', () => {
        expect(median([])).toBeNull()
    })

    test('single value', () => {
        expect(median([42])).toBe(42)
    })

    test('odd count', () => {
        expect(median([1, 3, 5])).toBe(3)
    })

    test('even count', () => {
        expect(median([1, 2, 3, 4])).toBe(2.5)
    })

    test('unsorted input', () => {
        expect(median([5, 1, 3])).toBe(3)
    })
})

describe('percentile', () => {
    test('empty returns null', () => {
        expect(percentile([], 0.5)).toBeNull()
    })

    test('p=0 returns min', () => {
        expect(percentile([10, 20, 30], 0)).toBe(10)
    })

    test('p=1 returns max', () => {
        expect(percentile([10, 20, 30], 1)).toBe(30)
    })
})

describe('humanizeDuration', () => {
    test('minutes', () => {
        expect(humanizeDuration(5 * 60_000)).toBe('5 mins')
    })

    test('1 minute singular', () => {
        expect(humanizeDuration(60_000)).toBe('1 min')
    })

    test('hours', () => {
        expect(humanizeDuration(3 * 3_600_000)).toBe('3 hours')
    })

    test('1 hour singular', () => {
        expect(humanizeDuration(3_600_000)).toBe('1 hour')
    })

    test('days', () => {
        expect(humanizeDuration(6 * 86_400_000)).toBe('6 days')
    })

    test('1 day singular', () => {
        expect(humanizeDuration(86_400_000)).toBe('1 day')
    })
})
