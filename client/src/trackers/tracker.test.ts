import { describe, expect, it } from 'vitest'
import { canEdit } from './tracker.ts'

describe('canEdit', () => {
  it.each([
    ['OWNER', true],
    ['EDITOR', true],
    ['VIEWER', false],
  ] as const)('is for %s: %s', (role, expected) => {
    expect(canEdit(role)).toBe(expected)
  })
})
