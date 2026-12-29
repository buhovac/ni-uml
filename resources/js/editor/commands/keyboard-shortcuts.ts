/**
 * Tipkovnički prečaci vezani na CommandManager i selection state.
 * Samostalan, testabilan modul — ne zna ništa o Vue Flow/EditorSpike;
 * stranica ga zakači na @keydown (ili window addEventListener).
 *
 * Puni selection UI (klik, marquee, shift-click...) dolazi u kasnijem paketu
 * (P3b) — ovdje selection state je namjerno minimalan: samo niz ID-eva.
 */
import { ref } from 'vue'
import type { Ref } from 'vue'
import type { CommandManager } from './command'
import { DeleteConnectionCommand, DeleteElementsCommand } from './commands'

export type SelectionState = Ref<string[]>

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/**
 * Ne obrađuje prečace dok je korisnik u polju za unos (input/textarea/
 * select/contenteditable). Duck-typing umjesto `instanceof HTMLElement` da modul
 * ostane testabilan bez DOM-a (vitest environment ovog projekta je 'node').
 */
function isEditingText(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null

  if (!el) {
    return false
  }

  return (
    (typeof el.tagName === 'string' && EDITABLE_TAGS.has(el.tagName)) ||
    el.isContentEditable === true
  )
}

/**
 * Vraća handler koji se zakači na @keydown. Rukuje:
 *  - Cmd/Ctrl+Z → undo
 *  - Cmd/Ctrl+Shift+Z → redo
 *  - Delete/Backspace → briše odabrane elemente i/ili veze (jedan Command)
 *  - Escape → prazni selekciju
 */
export function createKeyboardShortcutHandler(
  commandManager: CommandManager,
  selection: SelectionState,
  connectionSelection: SelectionState = ref([]),
): (event: KeyboardEvent) => void {
  return function handleKeydown(event: KeyboardEvent): void {
    if (isEditingText(event.target)) {
      return
    }

    const primaryModifier = event.metaKey || event.ctrlKey

    if (primaryModifier && !event.shiftKey && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      commandManager.undo()

      return
    }

    if (primaryModifier && event.shiftKey && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      commandManager.redo()

      return
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      const elementIds = [...selection.value]
      const connectionIds = [...connectionSelection.value]

      if (elementIds.length === 0 && connectionIds.length === 0) {
        return
      }

      event.preventDefault()
      commandManager.dispatch(
        elementIds.length === 0 && connectionIds.length === 1
          ? new DeleteConnectionCommand(connectionIds[0])
          : new DeleteElementsCommand(elementIds, connectionIds),
      )
      selection.value = []
      connectionSelection.value = []

      return
    }

    if (event.key === 'Escape') {
      selection.value = []
      connectionSelection.value = []
    }
  }
}
