import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { CommandManager } from '../commands/command'
import { AddConnectionCommand, AddElementCommand } from '../commands/commands'
import { createKeyboardShortcutHandler } from '../commands/keyboard-shortcuts'
import { createEmptyDocument } from '../types/document'
import type { ActorElement } from '../types/document'
import { createConnection } from '../uml-use-case/factory'

const actor = (id: string): ActorElement => ({
  id,
  type: 'uml.actor',
  position: { x: 40, y: 40 },
  size: { width: 70, height: 110 },
  zIndex: 10,
  style: { fill: 'none', stroke: '#222', strokeWidth: 2, fontSize: 14 },
  data: { label: 'Korisnik' },
})

/**
 * vitest environment ovog projekta je 'node' (bez jsdom), pa se KeyboardEvent
 * ne može konstruirati stvarnim DOM API-jem — gradimo minimalni plain-object
 * koji zadovoljava oblik koji handler koristi.
 */
function makeEvent(init: {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  repeat?: boolean
  onStop?: () => void
  target?: { tagName?: string; isContentEditable?: boolean } | null
}): KeyboardEvent {
  return {
    key: init.key,
    ctrlKey: init.ctrlKey ?? false,
    metaKey: init.metaKey ?? false,
    shiftKey: init.shiftKey ?? false,
    altKey: false,
    repeat: init.repeat ?? false,
    target: init.target ?? null,
    preventDefault: () => {},
    stopPropagation: () => init.onStop?.(),
  } as unknown as KeyboardEvent
}

describe('createKeyboardShortcutHandler', () => {
  it('Ctrl/Cmd+Z poziva undo', () => {
    const doc = createEmptyDocument('Test')
    const cm = new CommandManager(doc)
    cm.dispatch(new AddElementCommand(actor('a1')))
    const selection = ref<string[]>([])
    const handle = createKeyboardShortcutHandler(cm, selection)

    handle(makeEvent({ key: 'z', ctrlKey: true }))

    expect(doc.elements).toHaveLength(0)
  })

  it('Ctrl/Cmd+Shift+Z poziva redo', () => {
    const doc = createEmptyDocument('Test')
    const cm = new CommandManager(doc)
    cm.dispatch(new AddElementCommand(actor('a1')))
    cm.undo()
    const selection = ref<string[]>([])
    const handle = createKeyboardShortcutHandler(cm, selection)

    handle(makeEvent({ key: 'z', ctrlKey: true, shiftKey: true }))

    expect(doc.elements).toHaveLength(1)
  })

  it('Delete briše selektirane elemente kad selekcija nije prazna', () => {
    const doc = createEmptyDocument('Test')
    const cm = new CommandManager(doc)
    cm.dispatch(new AddElementCommand(actor('a1')))
    const selection = ref<string[]>(['a1'])
    const handle = createKeyboardShortcutHandler(cm, selection)

    handle(makeEvent({ key: 'Delete' }))

    expect(doc.elements).toHaveLength(0)
    expect(selection.value).toEqual([])
  })

  it('Delete ne radi ništa kad je selekcija prazna', () => {
    const doc = createEmptyDocument('Test')
    const cm = new CommandManager(doc)
    cm.dispatch(new AddElementCommand(actor('a1')))
    const selection = ref<string[]>([])
    const handle = createKeyboardShortcutHandler(cm, selection)

    handle(makeEvent({ key: 'Backspace' }))

    expect(doc.elements).toHaveLength(1)
  })

  it('Escape prazni selekciju', () => {
    const doc = createEmptyDocument('Test')
    const cm = new CommandManager(doc)
    const selection = ref<string[]>(['a1', 'a2'])
    const handle = createKeyboardShortcutHandler(cm, selection)

    handle(makeEvent({ key: 'Escape' }))

    expect(selection.value).toEqual([])
  })

  it('ignorira prečace dok korisnik tipka u input polje', () => {
    const doc = createEmptyDocument('Test')
    const cm = new CommandManager(doc)
    cm.dispatch(new AddElementCommand(actor('a1')))
    const selection = ref<string[]>(['a1'])
    const handle = createKeyboardShortcutHandler(cm, selection)

    handle(makeEvent({ key: 'Delete', target: { tagName: 'INPUT' } }))

    expect(doc.elements).toHaveLength(1)
    expect(selection.value).toEqual(['a1'])
  })

  it.each(['INPUT', 'TEXTAREA', 'SELECT'])(
    'nijedan prečac ne djeluje na dijagram dok je fokus u %s',
    (tagName) => {
      const { doc, cm, selection, connectionSelection, handle } =
        setupConnected()
      connectionSelection.value = ['c1']
      const target = { tagName }

      handle(makeEvent({ key: 'Delete', target }))
      handle(makeEvent({ key: 'Backspace', target }))
      handle(makeEvent({ key: 'Escape', target }))
      handle(makeEvent({ key: 'z', ctrlKey: true, target }))

      expect(doc.connections).toHaveLength(1)
      expect(connectionSelection.value).toEqual(['c1'])

      cm.undo()
      handle(makeEvent({ key: 'z', ctrlKey: true, shiftKey: true, target }))
      expect(doc.connections).toHaveLength(0)
      expect(selection.value).toEqual([])
    },
  )

  it('Delete briše odabranu vezu, undo je vraća, redo ponovo briše', () => {
    const { doc, cm, connectionSelection, handle } = setupConnected()
    connectionSelection.value = ['c1']

    handle(makeEvent({ key: 'Delete' }))
    expect(doc.connections).toHaveLength(0)
    expect(doc.elements).toHaveLength(2)
    expect(connectionSelection.value).toEqual([])

    cm.undo()
    expect(doc.connections.map((c) => c.id)).toEqual(['c1'])

    cm.redo()
    expect(doc.connections).toHaveLength(0)
  })

  it('mješovita selekcija briše se kao jedan undo korak', () => {
    const { doc, cm, selection, connectionSelection, handle } =
      setupConnected()
    cm.dispatch(new AddElementCommand(actor('a3')))
    selection.value = ['a3']
    connectionSelection.value = ['c1']

    handle(makeEvent({ key: 'Backspace' }))
    expect(doc.elements.map((e) => e.id)).toEqual(['a1', 'a2'])
    expect(doc.connections).toHaveLength(0)

    cm.undo()
    expect(doc.elements).toHaveLength(3)
    expect(doc.connections).toHaveLength(1)
  })
})

describe('strelice', () => {
  function setupNudge(selected: string[]) {
    const nudges: unknown[] = []
    let stopped = 0
    const handle = createKeyboardShortcutHandler(
      new CommandManager(createEmptyDocument('Test')),
      ref(selected),
      ref([]),
      (direction, large) => nudges.push([direction.x, direction.y, large]),
    )
    const press = (init: Parameters<typeof makeEvent>[0]) =>
      handle(makeEvent({ ...init, onStop: () => stopped++ }))

    return { nudges, press, stopped: () => stopped }
  }

  it('šalju smjer i Shift, a događaj ne puštaju do Vue Flowa', () => {
    const { nudges, press, stopped } = setupNudge(['a1'])
    press({ key: 'ArrowLeft' })
    press({ key: 'ArrowDown', shiftKey: true })

    expect(nudges).toEqual([
      [-1, 0, false],
      [0, 1, true],
    ])
    expect(stopped()).toBe(2)
  })

  it('držanje tipke i Ctrl/Cmd ne pomiču, ali ni Vue Flow ne dobije događaj', () => {
    const { nudges, press, stopped } = setupNudge(['a1'])
    press({ key: 'ArrowLeft', repeat: true })
    press({ key: 'ArrowLeft', metaKey: true })

    expect(nudges).toEqual([])
    expect(stopped()).toBe(2)
  })

  it.each(['INPUT', 'TEXTAREA', 'SELECT'])(
    'ne rade ništa dok je fokus u %s',
    (tagName) => {
      const { nudges, press, stopped } = setupNudge(['a1'])
      press({ key: 'ArrowLeft', target: { tagName } })

      expect(nudges).toEqual([])
      expect(stopped()).toBe(0)
    },
  )

  it('ne rade ništa bez odabranog elementa', () => {
    const { nudges, press, stopped } = setupNudge([])
    press({ key: 'ArrowLeft' })

    expect(nudges).toEqual([])
    expect(stopped()).toBe(0)
  })
})

function setupConnected() {
  const doc = createEmptyDocument('Test')
  const cm = new CommandManager(doc)
  cm.dispatch(new AddElementCommand(actor('a1')))
  cm.dispatch(new AddElementCommand(actor('a2')))
  cm.dispatch(
    new AddConnectionCommand({
      ...createConnection(
        'uml.association',
        { elementId: 'a1', anchorId: 'right' },
        { elementId: 'a2', anchorId: 'left' },
      ),
      id: 'c1',
    }),
  )
  const selection = ref<string[]>([])
  const connectionSelection = ref<string[]>([])

  return {
    doc,
    cm,
    selection,
    connectionSelection,
    handle: createKeyboardShortcutHandler(cm, selection, connectionSelection),
  }
}
