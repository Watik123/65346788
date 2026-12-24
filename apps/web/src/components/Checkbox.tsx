import { useState } from 'react'

interface Props {
  checked: boolean
  onChange: (next: boolean) => void
  id?: string
}

/**
 * Галочка, що ставиться одразу після кліку. Стан фільтра живе в адресі сторінки, а вона оновлюється на мить
 * пізніше, разом зі стрічкою: без цього на слабкому телефоні галочка спершу «відскакувала».
 */
export function Checkbox({ checked, onChange, id }: Props) {
  const [shown, setShown] = useState(checked)
  const [last, setLast] = useState(checked)
  if (last !== checked) {
    setLast(checked)
    setShown(checked)
  }
  return (
    <input
      id={id}
      type="checkbox"
      checked={shown}
      onChange={(e) => {
        setShown(e.target.checked)
        onChange(e.target.checked)
      }}
    />
  )
}
