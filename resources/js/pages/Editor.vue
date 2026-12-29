<script setup lang="ts">
/**
 * Trajna editor stranica (zamjenjuje bivši EditorSpike.vue — vidi CLAUDE.md
 * disciplinu opsega: privremene spike stranice se ne dograđuju, nego
 * zamjenjuju). Sama je tanka: sastavlja EditorContext i četiri zone,
 * cijela logika izmjene dokumenta živi u Command sustavu i adapteru.
 */
import { Head } from '@inertiajs/vue3';
import { useVueFlow } from '@vue-flow/core';
import { onMounted, onUnmounted, provide } from 'vue';
import {
    createEditorContext,
    EDITOR_CONTEXT_KEY,
} from '@/editor/adapter/editor-context';
import { nudgeToCommand } from '@/editor/adapter/vueflow-adapter';
import { createKeyboardShortcutHandler } from '@/editor/commands/keyboard-shortcuts';
import EditorCanvas from '@/editor/components/EditorCanvas.vue';
import EditorDebugPanel from '@/editor/components/EditorDebugPanel.vue';
import EditorToolbar from '@/editor/components/EditorToolbar.vue';
import EditorTopBar from '@/editor/components/EditorTopBar.vue';
import PropertiesPanel from '@/editor/components/PropertiesPanel.vue';
import { t } from '@/editor/i18n';
import type { Vec2 } from '@/editor/types/document';

const ctx = createEditorContext(t.page.untitledDiagram);
provide(EDITOR_CONTEXT_KEY, ctx);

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

const handleKeydown = createKeyboardShortcutHandler(
    ctx.commandManager,
    ctx.selection,
    ctx.connectionSelection,
    nudgeSelection,
);

// `true` = capture faza, vidi createKeyboardShortcutHandler.
onMounted(() => window.addEventListener('keydown', handleKeydown, true));
onUnmounted(() => window.removeEventListener('keydown', handleKeydown, true));
</script>

<template>
    <Head :title="t.page.title" />

    <div data-testid="editor-page" class="flex h-screen flex-col">
        <EditorTopBar />

        <div class="flex min-h-0 flex-1">
            <EditorToolbar />
            <EditorCanvas />
            <PropertiesPanel />
        </div>

        <EditorDebugPanel />
    </div>
</template>
