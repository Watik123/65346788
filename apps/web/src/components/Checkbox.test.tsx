import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'

const box = () => screen.getByRole('checkbox') as HTMLInputElement

describe('Checkbox', () => {
  it('ставить галочку одразу, не чекаючи, поки оновиться фільтр', () => {
    const onChange = vi.fn()
    render(<Checkbox checked={false} onChange={onChange} />)
    fireEvent.click(box())
    expect(box().checked).toBe(true)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('знімається, коли фільтр скинули з іншого місця', () => {
    const { rerender } = render(<Checkbox checked onChange={() => {}} />)
    expect(box().checked).toBe(true)
    rerender(<Checkbox checked={false} onChange={() => {}} />)
    expect(box().checked).toBe(false)
  })
})
