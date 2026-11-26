import { useEffect, useRef } from 'react'

export default function UnsavedChangesDialog({ pending, onStay, onDiscard }) {
  const ref = useRef(null)
  useEffect(() => { const previous = document.activeElement; const dialog = ref.current; dialog.showModal(); return () => { dialog.close(); previous?.focus() } }, [])
  return <dialog ref={ref} className="prototype-recipient-dialog" aria-label="Unsaved changes" onCancel={onStay}><h3>Keep your unsaved changes?</h3><p>Stay to save your edits, or discard them before continuing.</p><div className="prototype-inline-actions"><button autoFocus className="btn btn-primary" onClick={onStay}>Stay and save</button><button className="btn btn-secondary" onClick={() => onDiscard(pending)}>Discard changes and continue</button></div></dialog>
}
