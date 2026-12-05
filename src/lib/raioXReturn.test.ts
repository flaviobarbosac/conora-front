import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearRaioXReturn, nextRaioXTreeFilter, readRaioXReturn, safeRaioXReturnTo, saveRaioXReturn } from './raioXReturn'

const memory = new Map<string, string>()

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
    clear: () => memory.clear(),
    key: () => null,
    length: 0,
  })
})

describe('raioXReturn', () => {
  const valid = {
    path: '/raio-x?competenceYm=2026-10',
    scrollY: 120,
    openIds: ['a', 'b'],
    competenceYm: '2026-10',
    months: 3,
    treeFilter: 'leakage' as const,
  }

  it('saves and reads round-trip', () => {
    saveRaioXReturn(valid)
    expect(readRaioXReturn()).toEqual(valid)
    clearRaioXReturn()
    expect(readRaioXReturn()).toBeNull()
  })

  it('rejects unsafe paths on save and read', () => {
    saveRaioXReturn({ ...valid, path: '//evil' })
    expect(readRaioXReturn()).toBeNull()
    saveRaioXReturn({ ...valid, path: '/orcamento' })
    expect(readRaioXReturn()).toBeNull()
    memory.set('conora:raiox-return', JSON.stringify({ ...valid, path: '/lancamentos' }))
    expect(readRaioXReturn()).toBeNull()
  })

  it('keeps a single tree filter and clears it when the same one is chosen again', () => {
    expect(nextRaioXTreeFilter(null, 'leakage')).toBe('leakage')
    expect(nextRaioXTreeFilter('leakage', 'debts')).toBe('debts')
    expect(nextRaioXTreeFilter('debts', 'unposted')).toBe('unposted')
    expect(nextRaioXTreeFilter('unposted', 'unposted')).toBeNull()
  })

  it('reads the old leakage flag as the single leakage filter', () => {
    memory.set('conora:raiox-return', JSON.stringify({ ...valid, leakageOnly: true, treeFilter: undefined }))
    expect(readRaioXReturn()?.treeFilter).toBe('leakage')
  })

  it('safeRaioXReturnTo only allows /raio-x paths', () => {
    expect(safeRaioXReturnTo('/raio-x')).toBe('/raio-x')
    expect(safeRaioXReturnTo('/raio-x?x=1')).toBe('/raio-x?x=1')
    expect(safeRaioXReturnTo(null)).toBeNull()
    expect(safeRaioXReturnTo('//raio-x')).toBeNull()
    expect(safeRaioXReturnTo('/orcamento')).toBeNull()
  })
})
