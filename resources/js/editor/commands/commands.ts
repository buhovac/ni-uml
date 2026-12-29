import type {
  ConnectionLabel,
  ConnectionStyle,
  ConnectionType,
  DiagramConnection,
  DiagramDocument,
  DiagramElement,
  Size,
  Vec2,
} from '../types/document'
import type { Command } from './command'

/**
 * Kopija JSON podataka modela. NE structuredClone: dokument je u aplikaciji
 * Vue `reactive`, a structuredClone baca DataCloneError nad Proxyjem.
 */
const cloneJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** Kao Object.assign, ali `undefined` u patchu UKLANJA ključ. */
function applyPatch(target: object, patch: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      Reflect.deleteProperty(target, key)
    } else {
      Reflect.set(target, key, value)
    }
  }
}

/* ------------------------------------------------------------------ */

export class AddElementCommand implements Command {
  readonly name = 'add-element'
  constructor(private readonly element: DiagramElement) {}

  execute(doc: DiagramDocument): void {
    doc.elements.push(this.element)
  }

  undo(doc: DiagramDocument): void {
    doc.elements = doc.elements.filter((e) => e.id !== this.element.id)
  }
}

/* ------------------------------------------------------------------ */

export interface ElementMove {
  id: string
  from: Vec2
  to: Vec2
}

/** Kreira se na pointer-up (drag stop), NE na svaki pointermove. */
export class MoveElementsCommand implements Command {
  readonly name = 'move-elements'
  constructor(private readonly moves: ElementMove[]) {}

  execute(doc: DiagramDocument): void {
    for (const m of this.moves) {
      const el = doc.elements.find((e) => e.id === m.id)

      if (el) {
el.position = { ...m.to }
}
    }
  }

  undo(doc: DiagramDocument): void {
    for (const m of this.moves) {
      const el = doc.elements.find((e) => e.id === m.id)

      if (el) {
el.position = { ...m.from }
}
    }
  }
}

/* ------------------------------------------------------------------ */

export interface BoxState {
  position: Vec2
  size: Size
}

export class ResizeElementCommand implements Command {
  readonly name = 'resize-element'
  constructor(
    private readonly id: string,
    private readonly from: BoxState,
    private readonly to: BoxState,
  ) {}

  execute(doc: DiagramDocument): void {
    this.apply(doc, this.to)
  }

  undo(doc: DiagramDocument): void {
    this.apply(doc, this.from)
  }

  private apply(doc: DiagramDocument, s: BoxState): void {
    const el = doc.elements.find((e) => e.id === this.id)

    if (!el) {
return
}

    el.position = { ...s.position }
    el.size = { ...s.size }
  }
}

/* ------------------------------------------------------------------ */

/** Generički patch za data/style — sprema prethodno stanje za undo. */
export class UpdateElementCommand implements Command {
  readonly name = 'update-element'
  private before?: { data: unknown; style: unknown }

  constructor(
    private readonly id: string,
    private readonly patch: {
      data?: Record<string, unknown>
      style?: Record<string, unknown>
    },
  ) {}

  execute(doc: DiagramDocument): void {
    const el = doc.elements.find((e) => e.id === this.id)

    if (!el) {
return
}

    this.before ??= {
      data: cloneJson(el.data),
      style: cloneJson(el.style),
    }

    if (this.patch.data) {
applyPatch(el.data, this.patch.data)
}

    if (this.patch.style) {
applyPatch(el.style, this.patch.style)
}
  }

  undo(doc: DiagramDocument): void {
    const el = doc.elements.find((e) => e.id === this.id)

    if (!el || !this.before) {
return
}

    el.data = cloneJson(this.before.data) as typeof el.data
    el.style = cloneJson(this.before.style) as typeof el.style
  }
}

/* ------------------------------------------------------------------ */

/**
 * Brisanje elemenata:
 *  - uklanja i sve veze koje ih referenciraju (BR05);
 *  - djeci obrisanog containera skida parentId i preračunava
 *    poziciju u apsolutnu (zadržavamo djecu — UX odluka za MVP);
 *  - opcionalno briše i eksplicitno odabrane veze, da mješovita selekcija
 *    ostane JEDAN korak u undo historyju.
 */
export class DeleteElementsCommand implements Command {
  readonly name = 'delete-elements'
  private removedElements: { element: DiagramElement; index: number }[] = []
  private removedConnections: {
    connection: DiagramConnection
    index: number
  }[] = []
  private reparented: { id: string; prevParentId: string; prevPosition: Vec2 }[] =
    []

  constructor(
    private readonly ids: string[],
    private readonly connectionIds: string[] = [],
  ) {}

  execute(doc: DiagramDocument): void {
    this.removedElements = []
    this.removedConnections = []
    this.reparented = []
    const idSet = new Set(this.ids)
    const connectionIdSet = new Set(this.connectionIds)

    // 1) veze prema obrisanim elementima i eksplicitno odabrane veze
    for (let i = doc.connections.length - 1; i >= 0; i--) {
      const c = doc.connections[i]

      if (
        connectionIdSet.has(c.id) ||
        idSet.has(c.source.elementId) ||
        idSet.has(c.target.elementId)
      ) {
        this.removedConnections.push({ connection: c, index: i })
        doc.connections.splice(i, 1)
      }
    }

    // 2) djeca obrisanih containera → root, apsolutna pozicija
    for (const el of doc.elements) {
      if (el.parentId && idSet.has(el.parentId) && !idSet.has(el.id)) {
        const parent = doc.elements.find((p) => p.id === el.parentId)
        this.reparented.push({
          id: el.id,
          prevParentId: el.parentId,
          prevPosition: { ...el.position },
        })

        if (parent) {
          el.position = {
            x: el.position.x + parent.position.x,
            y: el.position.y + parent.position.y,
          }
        }

        el.parentId = undefined
      }
    }

    // 3) sami elementi
    for (let i = doc.elements.length - 1; i >= 0; i--) {
      if (idSet.has(doc.elements[i].id)) {
        this.removedElements.push({ element: doc.elements[i], index: i })
        doc.elements.splice(i, 1)
      }
    }
  }

  undo(doc: DiagramDocument): void {
    for (const r of [...this.removedElements].sort((a, b) => a.index - b.index)) {
      doc.elements.splice(r.index, 0, r.element)
    }

    for (const r of this.reparented) {
      const el = doc.elements.find((e) => e.id === r.id)

      if (el) {
        el.parentId = r.prevParentId
        el.position = { ...r.prevPosition }
      }
    }

    for (const r of [...this.removedConnections].sort(
      (a, b) => a.index - b.index,
    )) {
      doc.connections.splice(r.index, 0, r.connection)
    }
  }
}

/* ------------------------------------------------------------------ */

export class AddConnectionCommand implements Command {
  readonly name = 'add-connection'
  constructor(private readonly connection: DiagramConnection) {}

  execute(doc: DiagramDocument): void {
    doc.connections.push(this.connection)
  }

  undo(doc: DiagramDocument): void {
    doc.connections = doc.connections.filter(
      (c) => c.id !== this.connection.id,
    )
  }
}

export class DeleteConnectionCommand implements Command {
  readonly name = 'delete-connection'
  private removed?: { connection: DiagramConnection; index: number }

  constructor(private readonly id: string) {}

  execute(doc: DiagramDocument): void {
    const index = doc.connections.findIndex((c) => c.id === this.id)

    if (index === -1) {
return
}

    this.removed = { connection: doc.connections[index], index }
    doc.connections.splice(index, 1)
  }

  undo(doc: DiagramDocument): void {
    if (this.removed) {
      doc.connections.splice(this.removed.index, 0, this.removed.connection)
    }
  }
}

/* ------------------------------------------------------------------ */

/** Generički patch za type/style/labels veze — sprema prethodno stanje za undo. */
export class UpdateConnectionCommand implements Command {
  readonly name = 'update-connection'
  private before?: {
    type: ConnectionType
    style: ConnectionStyle
    labels: ConnectionLabel[]
  }

  constructor(
    private readonly id: string,
    private readonly patch: {
      type?: ConnectionType
      style?: Record<string, unknown>
      labels?: ConnectionLabel[]
    },
  ) {}

  execute(doc: DiagramDocument): void {
    const conn = doc.connections.find((c) => c.id === this.id)

    if (!conn) {
return
}

    this.before ??= {
      type: conn.type,
      style: cloneJson(conn.style),
      labels: cloneJson(conn.labels),
    }

    if (this.patch.type) {
      conn.type = this.patch.type
    }

    if (this.patch.style) {
applyPatch(conn.style, this.patch.style)
}

    if (this.patch.labels) {
conn.labels = cloneJson(this.patch.labels)
}
  }

  undo(doc: DiagramDocument): void {
    const conn = doc.connections.find((c) => c.id === this.id)

    if (!conn || !this.before) {
return
}

    conn.type = this.before.type
    conn.style = cloneJson(this.before.style)
    conn.labels = cloneJson(this.before.labels)
  }
}

/* ------------------------------------------------------------------ */

/** Više commanda kao JEDAN korak u undo historyju. */
export class CompositeCommand implements Command {
  readonly name = 'composite'
  constructor(private readonly commands: Command[]) {}

  execute(doc: DiagramDocument): void {
    for (const cmd of this.commands) {
      cmd.execute(doc)
    }
  }

  undo(doc: DiagramDocument): void {
    for (const cmd of [...this.commands].reverse()) {
      cmd.undo(doc)
    }
  }
}

/* ------------------------------------------------------------------ */

/** Drop u/iz system boundaryja (UC06 alternativni tijek). */
export class ChangeParentCommand implements Command {
  readonly name = 'change-parent'
  private prev?: { parentId?: string; position: Vec2 }

  constructor(
    private readonly id: string,
    private readonly newParentId: string | undefined,
    /** Nova pozicija, relativna prema novom parentu (ili apsolutna za root). */
    private readonly newPosition: Vec2,
  ) {}

  execute(doc: DiagramDocument): void {
    const el = doc.elements.find((e) => e.id === this.id)

    if (!el) {
return
}

    this.prev ??= { parentId: el.parentId, position: { ...el.position } }
    el.parentId = this.newParentId
    el.position = { ...this.newPosition }
  }

  undo(doc: DiagramDocument): void {
    const el = doc.elements.find((e) => e.id === this.id)

    if (!el || !this.prev) {
return
}

    el.parentId = this.prev.parentId
    el.position = { ...this.prev.position }
  }
}

/** Postavka platna je dio dokumenta, pa i ona ide kroz Command (undo, dirty). */
export class SetSnapToGridCommand implements Command {
  readonly name = 'SetSnapToGrid'

  constructor(private readonly enabled: boolean) {}

  execute(doc: DiagramDocument): void {
    doc.canvas.snapToGrid = this.enabled
  }

  undo(doc: DiagramDocument): void {
    doc.canvas.snapToGrid = !this.enabled
  }
}
