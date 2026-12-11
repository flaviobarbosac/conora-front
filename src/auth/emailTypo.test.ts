import { describe, expect, it } from 'vitest'
import { suggestEmailFix } from './emailTypo'

describe('suggestEmailFix', () => {
  it.each([
    ['ana@gmial.com', 'ana@gmail.com'],
    ['ana@gmail.con', 'ana@gmail.com'],
    ['ana@gmai.com', 'ana@gmail.com'],
    ['Ana@Hotmial.com', 'ana@hotmail.com'],
    ['ana@outlok.com.br', 'ana@outlook.com.br'],
    ['ana@yaho.com.br', 'ana@yahoo.com.br'],
    ['ana@empresa.con', 'ana@empresa.com'],
    ['ana@empresa.com.bt', 'ana@empresa.com.br'],
  ])('suggests %s -> %s', (input, expected) => {
    expect(suggestEmailFix(input)).toBe(expected)
  })

  it.each(['ana@gmail.com', 'ana@hotmail.com', 'ana@empresa.com.br', 'ana@conora.com.br', 'ana@', 'ana', ''])(
    'keeps %s untouched',
    (input) => {
      expect(suggestEmailFix(input)).toBeNull()
    },
  )
})
