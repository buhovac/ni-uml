/**
 * Dijeljeno stanje editor stranice: dokument (jedini izvor istine),
 * CommandManager, Vue Flow projekcija (nodes/edges) i minimalni selection
 * state. Izloženo kroz provide/inject da EditorTopBar/EditorToolbar/
 * EditorCanvas/PropertiesPanel ne moraju prop-drillati svaki komad zasebno.
 *
 * `selection` (P3b) su odabrani elementi, `connectionSelection` (P4) odabrane
 * veze. Populira ih
 * EditorCanvas.vue tako što ogleda Vue Flow-ovu UGRAĐENU selekciju
 * (getSelectedNodes/getSelectedEdges iz useVueFlow — klik na node/pane je Vue Flow-ova
 * vlastita logika, ne paralelni sistem), da tipkovnički prečaci
 * (keyboard-shortcuts.ts: Delete/Backspace/Escape) i node komponente
 * (vizuelna oznaka preko props.selected) dijele isto stanje.
 */
import type { InjectionKey, Ref } from 'vue';
import { reactive, ref } from 'vue';
import { CommandManager } from '../commands/command';
import type { Command } from '../commands/command';
import type { ConnectionType, DiagramDocument } from '../types/document';
import { projectEdges, projectNodes } from './vueflow-adapter';
import type { VfEdge, VfNode } from './vueflow-adapter';

export interface EditorContext {
    /** Id proslijeđen na <VueFlow :id="flowId">, da useVueFlow(flowId) radi iz drugih komponenti. */
    flowId: string;
    doc: DiagramDocument;
    commandManager: CommandManager;
    nodes: Ref<VfNode[]>;
    edges: Ref<VfEdge[]>;
    selection: Ref<string[]>;
    connectionSelection: Ref<string[]>;
    /** Element čiji se tekst trenutno uređuje na canvasu (dvoklik). */
    editingElementId: Ref<string | null>;
    activeConnectionType: Ref<ConnectionType>;
    canUndo: Ref<boolean>;
    canRedo: Ref<boolean>;
    /** Dokument se razlikuje od zadnje spremljenog (vidi CommandManager.isDirty). */
    isDirty: Ref<boolean>;
    /** Raste sa svakom izmjenom dokumenta (i undo/redo). */
    changes: Ref<number>;
    markSaved: (position: Command | null | undefined) => void;
    syncProjection: () => void;
}

export const EDITOR_CONTEXT_KEY: InjectionKey<EditorContext> =
    Symbol('editor-context');

/** Preuzima `document`: editor ga dalje mijenja. Undo povijest je prazna. */
export function createEditorContext(document: DiagramDocument): EditorContext {
    const doc = reactive(document) as DiagramDocument;
    const nodes = ref<VfNode[]>([]) as Ref<VfNode[]>;
    const edges = ref<VfEdge[]>([]) as Ref<VfEdge[]>;
    const canUndo = ref(false);
    const canRedo = ref(false);
    const isDirty = ref(false);
    const changes = ref(0);

    function syncProjection(): void {
        nodes.value = projectNodes(doc, nodes.value);
        edges.value = projectEdges(doc, edges.value);
    }

    const commandManager = new CommandManager(doc, () => {
        syncProjection();
        canUndo.value = commandManager.canUndo;
        canRedo.value = commandManager.canRedo;
        isDirty.value = commandManager.isDirty;
        changes.value++;
    });

    function markSaved(position: Command | null | undefined): void {
        commandManager.markSaved(position);
        isDirty.value = commandManager.isDirty;
    }

    syncProjection();

    return {
        flowId: 'editor-flow',
        doc,
        commandManager,
        nodes,
        edges,
        selection: ref<string[]>([]),
        connectionSelection: ref<string[]>([]),
        editingElementId: ref<string | null>(null),
        activeConnectionType: ref<ConnectionType>('uml.association'),
        canUndo,
        canRedo,
        isDirty,
        changes,
        markSaved,
        syncProjection,
    };
}
