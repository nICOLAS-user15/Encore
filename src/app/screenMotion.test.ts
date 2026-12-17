import { describe, expect, it } from 'vitest'
import { screenMotion } from './screenMotion'

describe('screenMotion', () => {
  it('follows the order of the tabs', () => {
    expect(screenMotion('/treino', '/historico', 'PUSH')).toBe('forward')
    expect(screenMotion('/historico', '/rotinas', 'PUSH')).toBe('back')
    // Also from an inner screen of one tab to another tab.
    expect(screenMotion('/treino/abc', '/exercicios', 'PUSH')).toBe('forward')
  })

  it('opens an inner screen from the right and leaves it to the left', () => {
    expect(screenMotion('/historico', '/historico/abc', 'PUSH')).toBe('forward')
    expect(screenMotion('/historico/abc', '/historico', 'POP')).toBe('back')
    // "Voltar" without history replaces the page instead of going back.
    expect(screenMotion('/treino/abc', '/treino', 'REPLACE')).toBe('back')
  })

  it('treats the screens outside the tabs as further in', () => {
    expect(screenMotion('/rotinas', '/peso', 'PUSH')).toBe('forward')
    expect(screenMotion('/peso', '/treino', 'PUSH')).toBe('back')
    expect(screenMotion('/configuracoes', '/configuracoes/meta', 'PUSH')).toBe('forward')
    expect(screenMotion('/configuracoes/meta', '/configuracoes', 'POP')).toBe('back')
  })

  it('only rises between screens of the same level', () => {
    expect(screenMotion('/peso', '/sobre', 'PUSH')).toBe('rise')
  })
})
