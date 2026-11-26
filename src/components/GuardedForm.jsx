import { useRef, useState } from 'react'
import { useDraftGuard } from '../utils/draftGuard'

export default function GuardedForm({ onSubmit, onChange, onReset, children, ...props }) {
  const ref = useRef(null)
  const [dirty, setDirty] = useState(false)
  useDraftGuard(dirty, () => { ref.current?.reset(); setDirty(false) })
  return <form {...props} ref={ref} onChange={event => { setDirty(true); onChange?.(event) }} onReset={event => { setDirty(false); onReset?.(event) }} onSubmit={async event => { event.preventDefault(); const saved = await onSubmit?.(event); if (saved === true) setDirty(false) }}>{children}</form>
}
