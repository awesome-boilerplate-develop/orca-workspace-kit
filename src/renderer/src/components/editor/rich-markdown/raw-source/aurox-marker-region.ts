import { Plugin } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { markerLineKind } from '../../../../../../shared/workspace-kit/marked-block'

const TOP_VAR = '--aurox-region-top'
const HEIGHT_VAR = '--aurox-region-height'

function measureRegion(view: EditorView, nodeName: string): { top: number; height: number } | null {
  const { doc } = view.state
  let begin: HTMLElement | null = null
  let offset = 0
  for (let index = 0; index < doc.childCount; index += 1) {
    const node = doc.child(index)
    const marker = node.type.name === nodeName ? markerLineKind(String(node.attrs.value)) : null
    const dom = marker ? view.nodeDOM(offset) : null
    offset += node.nodeSize
    if (!(dom instanceof HTMLElement)) {
      continue
    }
    if (marker === 'begin' && !begin) {
      begin = dom
    } else if (marker === 'end' && begin) {
      return {
        top: begin.offsetTop,
        height: dom.offsetTop + dom.offsetHeight - begin.offsetTop
      }
    }
  }
  return null
}

/** Tints the span between Aurox's begin and end markers via two CSS variables the editor stylesheet paints. */
export function createAuroxMarkerRegionPlugin(nodeName: string): Plugin {
  return new Plugin({
    view(view) {
      const paint = (): void => {
        const region = measureRegion(view, nodeName)
        if (region) {
          view.dom.style.setProperty(TOP_VAR, `${region.top}px`)
          view.dom.style.setProperty(HEIGHT_VAR, `${region.height}px`)
        } else {
          view.dom.style.removeProperty(TOP_VAR)
          view.dom.style.removeProperty(HEIGHT_VAR)
        }
      }
      paint()
      // Reflow from a width change or a late image moves the markers without a document change.
      const observer = new ResizeObserver(paint)
      observer.observe(view.dom)
      return {
        update: paint,
        destroy: () => {
          observer.disconnect()
          view.dom.style.removeProperty(TOP_VAR)
          view.dom.style.removeProperty(HEIGHT_VAR)
        }
      }
    }
  })
}
