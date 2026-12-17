import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LineChart } from './LineChart'

/** The chart as wide as the fallback (320px): x 12 is the first point and 308 the last. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    width: 320,
  } as DOMRect)
})
afterEach(() => vi.restoreAllMocks())

function renderChart(values = [60, 62.5, 70]) {
  const dates = ['2 de nov.', '9 de nov.', '16 de nov.'].slice(0, values.length)
  const props = {
    dates,
    formatValue: (value: number) => `${value} kg`,
    label: 'Carga',
  }
  const view = render(<LineChart values={values} {...props} />)
  const area = screen.getByRole('img', { name: 'Carga' }).parentElement as HTMLElement
  return { area, props, ...view }
}

describe('LineChart', () => {
  it('shows the first and last dates, and no value until pointed at', () => {
    renderChart()
    expect(screen.getByText('2 de nov.')).toBeInTheDocument()
    expect(screen.getByText('16 de nov.')).toBeInTheDocument()
    expect(screen.queryByText('62.5 kg')).toBeNull()
  })

  it('the mouse reads the nearest point and takes the value away when it leaves', () => {
    const { area } = renderChart()
    fireEvent.pointerMove(area, { clientX: 150, pointerType: 'mouse' })
    expect(screen.getByText('62.5 kg')).toBeInTheDocument()
    expect(screen.getByText('9 de nov.')).toBeInTheDocument()

    fireEvent.pointerLeave(area, { pointerType: 'mouse' })
    expect(screen.queryByText('62.5 kg')).toBeNull()
  })

  it('after a touch the value stays until touching somewhere else', () => {
    const { area } = renderChart()
    fireEvent.pointerDown(area, { clientX: 160, pointerType: 'touch' })
    fireEvent.pointerLeave(area, { pointerType: 'touch' })
    expect(screen.getByText('62.5 kg')).toBeInTheDocument()

    fireEvent.pointerDown(document.body)
    expect(screen.queryByText('62.5 kg')).toBeNull()
  })

  it('outside the line it reads the closest end', () => {
    const { area } = renderChart([60, 62.5, 65])
    fireEvent.pointerMove(area, { clientX: 320, pointerType: 'mouse' })
    // The highest value label and the one being read.
    expect(screen.getAllByText('65 kg')).toHaveLength(2)
  })

  it('a shorter period does not break a value being read', () => {
    const { area, rerender, props } = renderChart()
    fireEvent.pointerDown(area, { clientX: 308, pointerType: 'touch' })
    rerender(<LineChart values={[60, 62.5]} {...props} dates={['a', 'b']} />)
    expect(screen.getByRole('img', { name: 'Carga' })).toBeInTheDocument()
  })
})
