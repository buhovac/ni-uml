<script setup lang="ts">
/**
 * Editor nad već učitanim dokumentom: sastavlja EditorContext, spremanje i
 * zone ekrana. Logika izmjene dokumenta živi u Command sustavu i adapteru.
 */
import { useVueFlow } from '@vue-flow/core';
import { onMounted, onUnmounted, provide, useTemplateRef, watch } from 'vue';
import type { Diagram, DiagramWithDocument, Project } from '@/api/projects';
import { fetchDiagram, saveDiagramDocument } from '@/api/projects';
import {
    createEditorContext,
    EDITOR_CONTEXT_KEY,
} from '../adapter/editor-context';
import { nudgeToCommand } from '../adapter/vueflow-adapter';
import {
    createKeyboardShortcutHandler,
    isSaveShortcut,
} from '../commands/keyboard-shortcuts';
import { downloadFile } from '../export/download';
import { t } from '../i18n';
import { commitFocusedField } from '../persistence/commit-focused-field';
import { createSaver } from '../persistence/saver';
import { useLeaveGuard } from '../persistence/use-leave-guard';
import { serializeDocument } from '../serialization/serializer';
import type { DiagramDocument, Vec2 } from '../types/document';
import { umlUseCaseRules } from '../uml-use-case/validation-rules';
import { useValidation, VALIDATION_KEY } from '../validation/use-validation';
import ConflictDialog from './ConflictDialog.vue';
import EditorCanvas from './EditorCanvas.vue';
import EditorDebugPanel from './EditorDebugPanel.vue';
import EditorToolbar from './EditorToolbar.vue';
import EditorTopBar from './EditorTopBar.vue';
import LeaveDialog from './LeaveDialog.vue';
import PropertiesPanel from './PropertiesPanel.vue';
import SaveErrorBar from './SaveErrorBar.vue';
import ValidationPanel from './ValidationPanel.vue';

const props = defineProps<{
    project: Project;
    diagram: Diagram;
    document: DiagramDocument;
    /** Dokument je upravo zamijenjen, pa je fokus izgubljen. */
    focusHeading: boolean;
}>();

const emit = defineEmits<{
    replace: [diagram: DiagramWithDocument, document: DiagramDocument];
}>();

const ctx = createEditorContext(props.document);
provide(EDITOR_CONTEXT_KEY, ctx);
provide(VALIDATION_KEY, useValidation(ctx, umlUseCaseRules));

const saver = createSaver(ctx, {
    version: props.diagram.version,
    send: (payload) => saveDiagramDocument(props.diagram.id, payload),
    fetchLatest: () => fetchDiagram(props.diagram.id),
    onReplace: (diagram, document) => emit('replace', diagram, document),
});
onUnmounted(saver.dispose);

const guard = useLeaveGuard(ctx.isDirty);
const topBar = useTemplateRef('topBar');
const errorBar = useTemplateRef<HTMLElement>('errorBar');

const { ariaLiveMessage } = useVueFlow(ctx.flowId);

function nudgeSelection(direction: Vec2, large: boolean): void {
    const cmd = nudgeToCommand(ctx.selection.value, direction, large, ctx.doc);

    if (!cmd) {
        return;
    }

    ctx.commandManager.dispatch(cmd);

    const moved = ctx.doc.elements.find((e) => e.id === ctx.selection.value[0]);

    if (moved) {
        ariaLiveMessage.value = t.canvas.moved(
            moved.position.x,
            moved.position.y,
        );
    }
}

// Dugmad uz grešku nestaju s njom, pa fokus prije toga prelazi na Save.
watch(saver.error, (error) => {
    if (!error && errorBar.value?.contains(document.activeElement)) {
        topBar.value?.focusSave();
    }
});

function saveFromKeyboard(): void {
    commitFocusedField();
    void saver.save();
}

function downloadMyVersion(): void {
    downloadFile(
        'diagram.json',
        'application/json',
        serializeDocument(ctx.doc),
    );
}

const handleShortcut = createKeyboardShortcutHandler(
    ctx.commandManager,
    ctx.selection,
    ctx.connectionSelection,
    nudgeSelection,
    saveFromKeyboard,
);

function handleKeydown(event: KeyboardEvent): void {
    // Dijalog je modalan: Delete u njemu ne smije brisati odabrani element.
    if (!guard.pending.value && !saver.hasConflict.value) {
        handleShortcut(event);
    } else if (isSaveShortcut(event)) {
        event.preventDefault();
    }
}

// `true` = capture faza, vidi createKeyboardShortcutHandler.
onMounted(() => {
    window.addEventListener('keydown', handleKeydown, true);

    if (props.focusHeading) {
        topBar.value?.focusHeading();
    }
});
onUnmounted(() => window.removeEventListener('keydown', handleKeydown, true));
</script>

<template>
    <div data-testid="editor-page" class="flex h-screen flex-col">
        <EditorTopBar
            ref="topBar"
            :project="project"
            :title="diagram.name"
            :saver="saver"
        />
        <div ref="errorBar" class="shrink-0">
            <SaveErrorBar :saver="saver" @retry="saver.save()" />
        </div>

        <div class="flex min-h-0 flex-1">
            <EditorToolbar />
            <main class="min-w-0 flex-1">
                <EditorCanvas />
            </main>
            <div
                class="flex w-64 shrink-0 flex-col border-l border-sidebar-border/70 dark:border-sidebar-border"
            >
                <PropertiesPanel />
                <ValidationPanel />
            </div>
        </div>

        <EditorDebugPanel />

        <LeaveDialog
            :open="guard.pending.value"
            @stay="guard.stay"
            @leave="guard.leave"
        />
        <!-- Dva modala odjednom bi se otimala za fokus. -->
        <ConflictDialog
            :open="saver.hasConflict.value && !guard.pending.value"
            :saver="saver"
            @download="downloadMyVersion"
            @lost-focus="topBar?.focusSave()"
        />
    </div>
</template>
