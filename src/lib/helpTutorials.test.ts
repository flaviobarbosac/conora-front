import { describe, expect, it } from 'vitest'
import { HELP_TUTORIALS, helpTutorialByModule, helpTutorialBySlug } from './helpTutorials'

describe('helpTutorials', () => {
  it('resolves the three planned tutorials', () => {
    expect(HELP_TUTORIALS).toHaveLength(3)
    expect(helpTutorialBySlug('dividas')?.videoId).toBe('JhqjVyqzKAE')
    expect(helpTutorialBySlug('whatsapp')?.videoId).toBe('ZXoziJ_6UDo')
    expect(helpTutorialBySlug('convidar-conjuge')?.videoId).toBe('rwqPg34jujM')
    expect(helpTutorialBySlug('convidar-conjuge')?.title).toBe('Tutorial: Convidar para o grupo')
    expect(helpTutorialBySlug('convidar-conjuge')?.blurb).not.toMatch(/cônjuge/i)
  })

  it('maps modules to tutorials', () => {
    expect(helpTutorialByModule('dividas')?.slug).toBe('dividas')
    expect(helpTutorialByModule('patrimonio')?.slug).toBe('dividas')
    expect(helpTutorialByModule('whatsapp')?.slug).toBe('whatsapp')
    expect(helpTutorialByModule('membros')?.slug).toBe('convidar-conjuge')
  })
})
