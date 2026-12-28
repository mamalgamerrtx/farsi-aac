import type { ReactNode } from 'react'

interface Props<T extends string> {
  title: string
  options: [T, ReactNode][]
  value: T
  onChange: (value: T) => void
}

/** One of a few, all in sight. */
export function Choice<T extends string>({ title, options, value, onChange }: Props<T>) {
  return (
    <fieldset className="options">
      <legend>{title}</legend>
      <div>
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={title} className="sr-only" checked={value === option} onChange={() => onChange(option)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
