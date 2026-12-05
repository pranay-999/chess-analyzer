// Puts the coordinates OUTSIDE the board: ranks down the left side, files along the
// bottom (the board itself is drawn with showNotation: false). Also the corner handle that
// resizes the board: drag it and the board grows or shrinks (remembered, see theme.tsx).

import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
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

/**
 * The board never makes the page scroll: it shrinks until the whole board column (names, clocks,
 * board, coordinates, hint line) fits in the page area without scrolling, whatever the page puts above or
 * below it. The board is square, so narrowing the column by N pixels makes it N pixels shorter.
 *
 * It only ever shrinks while the page is shown (no grow/shrink loop); a window resize starts again from
 * the CSS default. Phones keep the normal full-width board (the page scrolls there).
 */
function useFitToScreen(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const column = ref.current?.closest<HTMLElement>('.board-column')
    const main = ref.current?.closest<HTMLElement>('main')
    if (!column || !main) return
    if (!enabled) {
      column.style.maxWidth = ''
      return
    }
    function fit(reset: boolean) {
      if (!column || !main) return
      if (window.innerWidth <= 700) {
        column.style.maxWidth = ''
        return
      }
      if (reset) column.style.maxWidth = ''
      const mainBox = main.getBoundingClientRect()
      const bottom = column.getBoundingClientRect().bottom - mainBox.top + main.scrollTop   // in the page area
      const room = main.clientHeight - parseFloat(getComputedStyle(main).paddingBottom)
      const excess = bottom - room
      if (excess > 0.5) column.style.maxWidth = `${Math.max(280, Math.floor(column.getBoundingClientRect().width - excess))}px`
    }
    fit(true)
    const later = setTimeout(() => fit(false), 400)   // names, clocks and fonts may arrive a moment later
    const onResize = () => fit(true)
    window.addEventListener('resize', onResize)
    const watcher = new ResizeObserver(() => fit(false))
    watcher.observe(column)
    return () => {
      clearTimeout(later)
      window.removeEventListener('resize', onResize)
      watcher.disconnect()
      column.style.maxWidth = ''
    }
  }, [enabled])
  return ref
}

export default function BoardFrame({ flipped, children }: { flipped: boolean; children: ReactNode }) {
  const startResize = useResizeHandle()
  const { coordsInside } = useTheme()
  // Always on: a size you chose (🎨 slider or the corner handle) is respected only as far as it fits.
  const fitRef = useFitToScreen(true)
  if (coordsInside) {   // the board shows its own coordinates in the squares' corners
    return (
      <div className="board-frame inside" ref={fitRef}>
        {children}
        <span className="resize-handle" title="Drag to resize the board" aria-hidden="true" onPointerDown={startResize} />
      </div>
    )
  }
  const ranks = flipped ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1']
  const files = flipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  return (
    <div className="board-frame" ref={fitRef}>
      <div className="coords-ranks" aria-hidden="true">{ranks.map((r) => <span key={r}>{r}</span>)}</div>
      {children}
      <span />
      <div className="coords-files" aria-hidden="true">{files.map((f) => <span key={f}>{f}</span>)}</div>
      <span className="resize-handle" title="Drag to resize the board" aria-hidden="true" onPointerDown={startResize} />
    </div>
  )
}
