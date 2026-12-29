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
import type { Vec2 } from '../types/document'
import type { CommandManager } from './command'
import { DeleteConnectionCommand, DeleteElementsCommand } from './commands'

export type SelectionState = Ref<string[]>

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

const ARROW_DIRECTIONS: Record<string, Vec2> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}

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

export function isSaveShortcut(event: KeyboardEvent): boolean {
  return (
    (event.metaKey || event.ctrlKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === 's'
  )
}

/**
 * Vraća handler koji se zakači na @keydown. Rukuje:
 *  - Cmd/Ctrl+Z → undo
 *  - Cmd/Ctrl+Shift+Z → redo
 *  - Cmd/Ctrl+S → `onSave`, jedini prečac koji radi i iz polja za unos
 *  - Delete/Backspace → briše odabrane elemente i/ili veze (jedan Command)
 *  - Escape → prazni selekciju
 *  - strelice → `onNudge` za odabrane elemente (Shift = veći korak)
 *
 * Mora se zakačiti u CAPTURE fazi: Vue Flow na strelice sam pomiče čvorove u
 * svom storeu, mimo modela (ADR-0002), pa događaj ne smije stići do njega.
 */
export function createKeyboardShortcutHandler(
  commandManager: CommandManager,
  selection: SelectionState,
  connectionSelection: SelectionState = ref([]),
  onNudge?: (direction: Vec2, large: boolean) => void,
  onSave?: () => void,
): (event: KeyboardEvent) => void {
  return function handleKeydown(event: KeyboardEvent): void {
    if (onSave && isSaveShortcut(event)) {
      // I pri držanju tipke, da se ne otvori "Save page" preglednika.
      event.preventDefault()

      if (!event.repeat) {
        onSave()
      }

      return
    }

    if (isEditingText(event.target)) {
      return
    }

    const direction = ARROW_DIRECTIONS[event.key]

    if (direction) {
      if (selection.value.length === 0) {
        return
      }

      event.stopPropagation()

      // Cmd/Ctrl/Alt+strelica pripadaju browseru, ne editoru.
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return
      }

      event.preventDefault()

      // Jedan pritisak = jedan Command: držanje tipke ne puni undo history.
      if (!event.repeat) {
        onNudge?.(direction, event.shiftKey)
      }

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
