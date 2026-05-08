import { useEffect, useId, useMemo, useState } from 'react'
import type { Material } from '../lib/types'

export default function MaterialPicker({
  materials,
  value,
  onChange,
  placeholder = 'Search material…',
}: {
  materials: Material[]
  value: number | ''
  onChange: (next: number | '') => void
  placeholder?: string
}) {
  const listId = useId()
  const byId = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials])
  const [text, setText] = useState('')

  // Keep input text in sync when value changes (e.g. after refresh/reset).
  useEffect(() => {
    if (!value) {
      setText('')
      return
    }
    const m = byId.get(value)
    setText(m ? `${m.name}` : '')
  }, [value, byId])

  const byName = useMemo(() => {
    const map = new Map<string, Material>()
    for (const m of materials) map.set(m.name.toLowerCase(), m)
    return map
  }, [materials])

  return (
    <div>
      <input
        value={text}
        placeholder={placeholder}
        title={placeholder}
        aria-label={placeholder}
        onChange={(e) => {
          const v = e.target.value
          setText(v)
          const m = byName.get(v.trim().toLowerCase())
          onChange(m ? m.id : '')
        }}
        list={listId}
      />
      <datalist id={listId}>
        {materials.map((m) => (
          <option key={m.id} value={m.name}>
            {m.unit}
          </option>
        ))}
      </datalist>
    </div>
  )
}

