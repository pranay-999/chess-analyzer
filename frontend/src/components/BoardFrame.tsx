// Puts the coordinates OUTSIDE the board: ranks down the left side, files along the
// bottom (the board itself is drawn with showNotation: false). Also the corner handle that
// resizes the board: drag it and the board grows or shrinks (remembered, see theme.tsx).

import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { useTheme } from '../theme'

/**
 * Pointer events cover mouse, touch and pen at once. setPointerCapture keeps the events coming to
 * the handle even when the pointer moves off it, so a fast drag doesn't "drop" the handle.
 */
function useResizeHandle() {
  const { setBoardSize } = useTheme()
  return (e: ReactPointerEvent<HTMLSpanElement>) => {
    const column = e.currentTarget.closest('.board-column')
    if (!column) return
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startY = e.clientY
    const startWidth = column.getBoundingClientRect().width
    const move = (ev: PointerEvent) => {
      // Dragging right OR down makes it bigger; the larger of the two movements wins.
      const delta = Math.abs(ev.clientX - startX) > Math.abs(ev.clientY - startY) ? ev.clientX - startX : ev.clientY - startY
      setBoardSize(startWidth + delta)
    }
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }
}

export default function BoardFrame({ flipped, children }: { flipped: boolean; children: ReactNode }) {
  const startResize = useResizeHandle()
  const { coordsInside } = useTheme()
  if (coordsInside) {   // the board shows its own coordinates in the squares' corners
    return (
      <div className="board-frame inside">
        {children}
        <span className="resize-handle" title="Drag to resize the board" aria-hidden="true" onPointerDown={startResize} />
      </div>
    )
  }
  const ranks = flipped ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1']
  const files = flipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  return (
    <div className="board-frame">
      <div className="coords-ranks" aria-hidden="true">{ranks.map((r) => <span key={r}>{r}</span>)}</div>
      {children}
      <span />
      <div className="coords-files" aria-hidden="true">{files.map((f) => <span key={f}>{f}</span>)}</div>
      <span className="resize-handle" title="Drag to resize the board" aria-hidden="true" onPointerDown={startResize} />
    </div>
  )
}
