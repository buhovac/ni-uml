<script setup lang="ts">
/**
 * Editor nad već učitanim dokumentom: sastavlja EditorContext, spremanje i
 * zone ekrana. Logika izmjene dokumenta živi u Command sustavu i adapteru.
 */
import { useVueFlow } from '@vue-flow/core';
import { nextTick, onMounted, onUnmounted, provide, useTemplateRef } from 'vue';
import type { Diagram, Project } from '@/api/projects';
import { saveDiagramDocument } from '@/api/projects';
import {
    createEditorContext,
    EDITOR_CONTEXT_KEY,
} from '../adapter/editor-context';
import { nudgeToCommand } from '../adapter/vueflow-adapter';
import { createKeyboardShortcutHandler } from '../commands/keyboard-shortcuts';
import { t } from '../i18n';
import { createSaver } from '../persistence/saver';
import { useLeaveGuard } from '../persistence/use-leave-guard';
import type { DiagramDocument, Vec2 } from '../types/document';
import EditorCanvas from './EditorCanvas.vue';
import EditorDebugPanel from './EditorDebugPanel.vue';
import EditorToolbar from './EditorToolbar.vue';
import EditorTopBar from './EditorTopBar.vue';
import LeaveDialog from './LeaveDialog.vue';
import PropertiesPanel from './PropertiesPanel.vue';
import SaveErrorBar from './SaveErrorBar.vue';

const props = defineProps<{
    project: Project;
    diagram: Diagram;
    document: DiagramDocument;
}>();

const ctx = createEditorContext(props.document);
provide(EDITOR_CONTEXT_KEY, ctx);

const saver = createSaver(ctx, props.diagram.version, (payload) =>
    saveDiagramDocument(props.diagram.id, payload),
);
const guard = useLeaveGuard(ctx.isDirty);
const topBar = useTemplateRef('topBar');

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

/** Dugme "Try again" nestane nakon uspjeha, pa fokus prelazi na Save. */
async function retry(): Promise<void> {
    await saver.save();
    await nextTick();

    if (!saver.error.value) {
        topBar.value?.focusSave();
    }
}

const handleShortcut = createKeyboardShortcutHandler(
    ctx.commandManager,
    ctx.selection,
    ctx.connectionSelection,
    nudgeSelection,
    () => void saver.save(),
);

function handleKeydown(event: KeyboardEvent): void {
    // Dijalog je modalan: Delete u njemu ne smije brisati odabrani element.
    if (!guard.pending.value) {
        handleShortcut(event);
    }
}

// `true` = capture faza, vidi createKeyboardShortcutHandler.
onMounted(() => window.addEventListener('keydown', handleKeydown, true));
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
        <SaveErrorBar :saver="saver" @retry="retry" />

        <div class="flex min-h-0 flex-1">
            <EditorToolbar />
            <main class="min-w-0 flex-1">
                <EditorCanvas />
            </main>
            <PropertiesPanel />
        </div>

        <EditorDebugPanel />

        <LeaveDialog
            :open="guard.pending.value"
            @stay="guard.stay"
            @leave="guard.leave"
        />
    </div>
</template>
