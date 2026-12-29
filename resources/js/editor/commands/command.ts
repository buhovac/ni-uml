/**
 * Command pattern — svaka izmjena dokumenta ide kroz CommandManager
 * (zamka 37.4: undo se postavlja PRIJE svih operacija, ne poslije).
 *
 * Commandi mutiraju dokument in-place; dokument je Vue
 * reactive objekt pa mutacija automatski pokreće re-render projekcije.
 */
import type { DiagramDocument } from '../types/document'

export interface Command {
  readonly name: string
  execute(doc: DiagramDocument): void
  undo(doc: DiagramDocument): void
}

/** Maksimalna dubina undo historyja — najstariji command se tiho izbacuje. */
const MAX_UNDO_STACK_SIZE = 100

export class CommandManager {
  private undoStack: Command[] = []
  private redoStack: Command[] = []
  /** Zadnji command izbačen s dna stoga: ispod njega undo više ne može. */
  private dropped: Command | null = null
  private saved: Command | null | undefined = null

  constructor(
    private readonly doc: DiagramDocument,
    /** Poziva se nakon svake izmjene — npr. za dirty flag + debounced autosave. */
    private readonly onChange?: (cmd: Command) => void,
  ) {}

  dispatch(cmd: Command): void {
    cmd.execute(this.doc)
    this.pushUndo(cmd)
    this.redoStack = [] // nova akcija briše redo granu (US05)
    this.touch(cmd)
  }

  undo(): boolean {
    const cmd = this.undoStack.pop()

    if (!cmd) {
return false
}

    cmd.undo(this.doc)
    this.redoStack.push(cmd)
    this.touch(cmd)

    return true
  }

  redo(): boolean {
    const cmd = this.redoStack.pop()

    if (!cmd) {
return false
}

    cmd.execute(this.doc)
    this.pushUndo(cmd)
    this.touch(cmd)

    return true
  }

  private pushUndo(cmd: Command): void {
    this.undoStack.push(cmd)

    if (this.undoStack.length > MAX_UNDO_STACK_SIZE) {
      this.dropped = this.undoStack.shift() ?? null
    }
  }

  /**
   * Mjesto u historyju = zadnji primijenjeni command. Isto mjesto znači isti
   * sadržaj, pa za dirty stanje nije potrebno uspoređivati dokumente.
   */
  get position(): Command | null {
    return this.undoStack.at(-1) ?? this.dropped
  }

  /**
   * `position` u trenutku kad je spremljeni sadržaj poslan; undefined kad se ne
   * zna šta je spremljeno, pa je svako stanje dirty.
   */
  markSaved(position: Command | null | undefined): void {
    this.saved = position
  }

  get isDirty(): boolean {
    return this.position !== this.saved
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  private touch(cmd: Command): void {
    this.doc.metadata.updatedAt = new Date().toISOString()
    this.onChange?.(cmd)
  }
}
