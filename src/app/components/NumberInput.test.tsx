// @vitest-environment jsdom
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Field } from './Field'
import { NumberInput } from './NumberInput'

function Harness({
  unit,
  onChange,
  initial = 0,
}: {
  unit: 'euro' | 'percent'
  onChange: (v: number) => void
  initial?: number
}) {
  const [value, setValue] = useState<number | null>(initial)
  return (
    <Field label="Amount">
      <NumberInput
        unit={unit}
        value={value}
        onChange={(v) => {
          setValue(v)
          onChange(v)
        }}
        onClear={() => setValue(null)}
      />
    </Field>
  )
}

describe('NumberInput', () => {
  it('accepts shorthand like 62k and shows grouping once done', async () => {
    const onChange = vi.fn()
    render(<Harness unit="euro" onChange={onChange} />)
    const input = screen.getByLabelText('Amount')
    await userEvent.clear(input)
    await userEvent.type(input, '62k')
    expect(onChange).toHaveBeenLastCalledWith(62_000)
    await userEvent.tab()
    expect(input).toHaveValue('62,000')
  })

  it('stores percentages as decimals', async () => {
    const onChange = vi.fn()
    render(<Harness unit="percent" onChange={onChange} initial={0.02} />)
    const input = screen.getByLabelText('Amount')
    expect(input).toHaveValue('2')
    await userEvent.clear(input)
    await userEvent.type(input, '4.5')
    expect(onChange).toHaveBeenLastCalledWith(0.045)
  })

  it('keeps what is being typed while focused', async () => {
    render(<Harness unit="euro" onChange={() => {}} />)
    const input = screen.getByLabelText('Amount')
    await userEvent.clear(input)
    await userEvent.type(input, '1,5')
    expect(input).toHaveValue('1,5')
  })
})
