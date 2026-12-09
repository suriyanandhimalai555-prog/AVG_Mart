import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

// Shared popup. Fixes the usual problems:
//  - closes on backdrop click ONLY when the press started on the backdrop (selecting text and
//    releasing outside no longer closes it)
//  - Escape closes, page behind does not scroll, header + footer stay put, body scrolls
//  - full-height sheet on phones, centred card on desktop
const SIZES = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-4xl' }

const Modal = ({ open, onClose, title, subtitle, icon, size = 'lg', footer, children, busy = false }) => {
  const downOnBackdrop = useRef(false)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose?.()
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, busy])

  if (!open) return null

  // Rendered on <body> through a portal. The admin layout wraps pages in a `backdrop-blur` element,
  // and CSS makes `position: fixed` children of such an element relative to THAT element (not the
  // screen) - which is why the popup used to appear far down the page.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-6"
      onMouseDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
      onMouseUp={(e) => {
        if (downOnBackdrop.current && e.target === e.currentTarget && !busy) onClose?.()
        downOnBackdrop.current = false
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex w-full ${SIZES[size] || SIZES.lg} max-h-[100dvh] sm:max-h-[90vh] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white text-left shadow-xl shadow-slate-900/10`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 sm:px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-lime-500/50 bg-lime-50 text-lime-700">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold text-slate-900">{title}</h3>
              {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => !busy && onClose?.()}
            className="shrink-0 rounded-xl bg-slate-100 p-2 text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}

export const ConfirmDialog = ({ open, title, message, confirmText = 'Confirm', danger = false, busy = false, onConfirm, onClose }) => (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    size="sm"
    busy={busy}
    footer={
      <>
        <button type="button" disabled={busy} onClick={onClose} className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer disabled:opacity-50">
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50 ${danger ? 'bg-red-600 text-slate-900 hover:bg-red-500' : 'bg-lime-400 text-slate-950 hover:bg-lime-300'}`}
        >
          {busy ? 'Please wait...' : confirmText}
        </button>
      </>
    }
  >
    <p className="text-sm leading-relaxed text-slate-700">{message}</p>
  </Modal>
)

export default Modal
