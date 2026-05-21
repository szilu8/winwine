import { useState, useEffect, useCallback } from 'react'

let _addToast = null
export function toast(msg) { _addToast?.(msg) }

export function ToastProvider() {
  const [toasts, setToasts] = useState([])

  _addToast = useCallback((msg) => {
    const id = Date.now()
    setToasts(t => [...t, { id, msg }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2500)
  }, [])

  return (
    <div className="toast-wrap">
      {toasts.map(t => <div key={t.id} className="toast">{t.msg}</div>)}
    </div>
  )
}
