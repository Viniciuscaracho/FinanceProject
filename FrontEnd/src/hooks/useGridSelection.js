import { useCallback, useEffect, useRef, useState } from 'react'

/* Seleção de itens em grade, como nas galerias de fotos:
 * - toque longo começa a selecionar; arrastando o dedo, marca o intervalo;
 * - com a seleção ativa, um toque marca ou desmarca;
 * - no computador, caixa de seleção, Shift+clique para intervalo e Esc para sair.
 * Cada item precisa do atributo data-select-id. */

const LONG_PRESS_MS = 400
const MOVE_TOLERANCE = 10
const SCROLL_EDGE = 90
// Barra de ações + navegação inferior cobrem o rodapé no celular.
const SCROLL_EDGE_BOTTOM = 260

export function useGridSelection(ids) {
  const [selected, setSelected] = useState(() => new Set())
  const [active, setActive] = useState(false)
  const [grid, setGrid] = useState(null)
  const anchor = useRef(null)
  const latest = useRef({ ids, selected })
  latest.current = { ids, selected }
  const swallowClick = useRef(false)

  const clear = useCallback(() => {
    setSelected(new Set())
    setActive(false)
    anchor.current = null
  }, [])

  const range = (from, to, base, select) => {
    const all = latest.current.ids
    const [a, b] = [all.indexOf(from), all.indexOf(to)].sort((x, y) => x - y)
    const next = new Set(base)
    if (a < 0) return next
    for (const id of all.slice(a, b + 1)) select ? next.add(id) : next.delete(id)
    return next
  }

  const toggle = useCallback((id, { shift = false } = {}) => {
    const from = anchor.current
    setActive(true)
    setSelected((current) => {
      if (shift && from !== null) return range(from, id, current, true)
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
    anchor.current = id
  }, [])

  const selectAll = () => { setActive(true); setSelected(new Set(latest.current.ids)) }

  // Itens apagados saem da seleção.
  const key = ids.join(',')
  useEffect(() => {
    setSelected((current) => new Set([...current].filter((id) => latest.current.ids.includes(id))))
  }, [key])

  useEffect(() => {
    if (!active) return undefined
    const onKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) clear() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, clear])

  useEffect(() => {
    if (!grid) return undefined
    let timer = null
    let start = null
    let drag = null
    let frame = null
    let point = null

    const idAt = (x, y) => {
      const node = document.elementFromPoint(x, y)?.closest('[data-select-id]')
      return node && grid.contains(node) ? Number(node.dataset.selectId) : null
    }
    const extend = () => {
      const id = point && idAt(point.x, point.y)
      if (drag && id !== null) setSelected(range(drag.from, id, drag.base, drag.select))
    }
    // Rola a página quando o dedo chega perto da borda.
    const autoScroll = () => {
      if (!drag) return
      const bottom = window.innerHeight - SCROLL_EDGE_BOTTOM
      const step = point.y < SCROLL_EDGE ? -10 : point.y > bottom ? 10 : 0
      if (step) { window.scrollBy({ top: step, behavior: 'instant' }); extend() }
      frame = requestAnimationFrame(autoScroll)
    }

    const onStart = (e) => {
      swallowClick.current = false
      clearTimeout(timer)
      const item = e.target.closest('[data-select-id]')
      if (e.touches.length !== 1 || !item) return
      const { clientX: x, clientY: y } = e.touches[0]
      start = { x, y }
      point = start
      const id = Number(item.dataset.selectId)
      timer = setTimeout(() => {
        const base = latest.current.selected
        drag = { from: id, base, select: !base.has(id) }
        anchor.current = id
        swallowClick.current = true
        setActive(true)
        setSelected(range(id, id, base, drag.select))
        navigator.vibrate?.(15)
        frame = requestAnimationFrame(autoScroll)
      }, LONG_PRESS_MS)
    }
    const onMove = (e) => {
      const { clientX: x, clientY: y } = e.touches[0]
      if (drag) {
        e.preventDefault()
        point = { x, y }
        extend()
      } else if (start && Math.hypot(x - start.x, y - start.y) > MOVE_TOLERANCE) {
        clearTimeout(timer) // é rolagem, não toque longo
      }
    }
    const onEnd = (e) => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      if (drag && e.cancelable) e.preventDefault() // evita o clique depois do toque longo
      drag = null
      start = null
    }
    const onContextMenu = (e) => { if (start || swallowClick.current) e.preventDefault() }

    grid.addEventListener('touchstart', onStart, { passive: true })
    grid.addEventListener('touchmove', onMove, { passive: false })
    grid.addEventListener('touchend', onEnd)
    grid.addEventListener('touchcancel', onEnd)
    grid.addEventListener('contextmenu', onContextMenu)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      grid.removeEventListener('touchstart', onStart)
      grid.removeEventListener('touchmove', onMove)
      grid.removeEventListener('touchend', onEnd)
      grid.removeEventListener('touchcancel', onEnd)
      grid.removeEventListener('contextmenu', onContextMenu)
    }
  }, [grid])

  // true se o clique é sobra de um toque longo e deve ser ignorado.
  const consumeClick = () => {
    const swallow = swallowClick.current
    swallowClick.current = false
    return swallow
  }

  return { selected, active: active || selected.size > 0, start: () => setActive(true), toggle, selectAll, clear, gridRef: setGrid, consumeClick }
}
