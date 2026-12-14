import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorScreen } from './ErrorScreen'

afterEach(() => {
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

describe('ErrorScreen', () => {
  it('offers a way out of a screen that keeps failing', () => {
    window.history.replaceState(null, '', '/historico/some-workout')
    const onGoToStart = vi.fn()
    render(<ErrorScreen onGoToStart={onGoToStart} />)

    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Treino' }))
    expect(onGoToStart).toHaveBeenCalledOnce()
  })

  it('does not offer the start page when the start page is what broke', () => {
    window.history.replaceState(null, '', '/treino')
    render(<ErrorScreen />)

    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ir para Treino' })).toBeNull()
  })

  it('does not offer the start page when the database did not open', () => {
    window.history.replaceState(null, '', '/historico')
    render(<ErrorScreen database />)

    expect(screen.queryByRole('button', { name: 'Ir para Treino' })).toBeNull()
  })

  it('logs the technical error to the console', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('boom')
    render(<ErrorScreen error={error} />)

    expect(log).toHaveBeenCalledWith(error)
  })
})
