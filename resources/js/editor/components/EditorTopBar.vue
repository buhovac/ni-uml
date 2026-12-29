<script setup lang="ts">
/**
 * Top bar: povratak na projekt, naziv dijagrama, undo/redo, zoom prikaz, fit
 * view, snap-to-grid, spremanje i njegov status, export, i dropdown za tip
 * veze koji se koristi za sljedeći connect gesture na canvasu (generiran iz
 * umlUseCaseRegistry.edges, ne hardkodiran).
 */
import { Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import { useVueFlow } from '@vue-flow/core';
import { computed, inject, onMounted, useTemplateRef } from 'vue';
import type { Project } from '@/api/projects';
import { Button } from '@/components/ui/button';
import { formatTime } from '@/lib/named-items';
import { focusAfterNavigation } from '@/lib/pageFocus';
import { show } from '@/routes/projects';
import { EDITOR_CONTEXT_KEY } from '../adapter/editor-context';
import { SetSnapToGridCommand } from '../commands/commands';
import { downloadFile } from '../export/download';
import { exportToSvg } from '../export/svg-exporter';
import { t } from '../i18n';
import type { Saver } from '../persistence/saver';
import { umlUseCaseRegistry } from '../uml-use-case/definitions';

const props = defineProps<{ project: Project; title: string; saver: Saver }>();

const ctx = inject(EDITOR_CONTEXT_KEY)!;
const { canUndo, canRedo, activeConnectionType } = ctx;

const { viewport, fitView } = useVueFlow(ctx.flowId);
const zoomPercent = computed(() => Math.round(viewport.value.zoom * 100));
const connectionTypes = Object.values(umlUseCaseRegistry.edges);

const heading = useTemplateRef('heading');
const saveButton = useTemplateRef<HTMLElement>('saveButton');

onMounted(() => focusAfterNavigation(heading.value));

defineExpose({
    focusHeading: () => heading.value?.focus(),
    focusSave: () => saveButton.value?.querySelector('button')?.focus(),
});

const { status, savedAt, canSave, announcement } = props.saver;
const statusText = computed(() => {
    if (status.value === 'clean' && savedAt.value) {
        return t.save.status.savedAt(formatTime(savedAt.value));
    }

    return t.save.status[status.value];
});

function handleSnapToGrid(event: Event): void {
    ctx.commandManager.dispatch(
        new SetSnapToGridCommand((event.target as HTMLInputElement).checked),
    );
}

function handleUndo(): void {
    ctx.commandManager.undo();
}

function handleRedo(): void {
    ctx.commandManager.redo();
}

function handleFitView(): void {
    void fitView();
}

function handleExport(): void {
    const svg = exportToSvg(ctx.doc, umlUseCaseRegistry, {
        background: '#ffffff',
    });
    downloadFile('diagram.svg', 'image/svg+xml', svg);
}
</script>

<template>
    <header
        data-testid="editor-topbar"
        class="flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-sidebar-border/70 px-4 py-2 dark:border-sidebar-border"
    >
        <Link
            :href="show(project.id)"
            class="flex items-center gap-1 rounded-sm text-sm underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
            <ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
            <span class="sr-only">{{ t.topBar.backTo }}</span>
            <span class="max-w-40 truncate">{{ project.name }}</span>
        </Link>
        <h1
            ref="heading"
            tabindex="-1"
            data-testid="diagram-title"
            class="max-w-60 truncate rounded-sm text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
            {{ title }}
        </h1>

        <div class="flex items-center gap-1">
            <Button
                data-testid="undo-button"
                variant="outline"
                size="sm"
                :disabled="!canUndo"
                @click="handleUndo"
                >{{ t.topBar.undo }}</Button
            >
            <Button
                data-testid="redo-button"
                variant="outline"
                size="sm"
                :disabled="!canRedo"
                @click="handleRedo"
                >{{ t.topBar.redo }}</Button
            >
        </div>

        <label class="flex items-center gap-1 text-sm text-muted-foreground">
            {{ t.topBar.connectionType }}
            <select
                v-model="activeConnectionType"
                data-testid="connection-type-select"
                class="rounded-md border bg-background px-2 py-1 text-sm"
            >
                <option
                    v-for="edgeDef in connectionTypes"
                    :key="edgeDef.type"
                    :value="edgeDef.type"
                >
                    {{ edgeDef.label }}
                </option>
            </select>
        </label>

        <span data-testid="zoom-level" class="text-sm text-muted-foreground"
            >{{ zoomPercent }}%</span
        >

        <Button
            data-testid="fit-view-button"
            variant="outline"
            size="sm"
            @click="handleFitView"
            >{{ t.topBar.fitView }}</Button
        >

        <label class="flex items-center gap-1 text-sm text-muted-foreground">
            <input
                type="checkbox"
                :checked="ctx.doc.canvas.snapToGrid"
                data-testid="snap-to-grid-toggle"
                @change="handleSnapToGrid"
            />
            {{ t.topBar.snapToGrid }}
        </label>

        <div class="ml-auto flex items-center gap-4">
            <!-- Najave su odvojene: autosave mijenja vidljivi status prečesto. -->
            <span role="status" data-testid="save-announcement" class="sr-only"
                ><span :key="announcement.id">{{
                    announcement.text
                }}</span></span
            >
            <span
                data-testid="save-status"
                class="text-sm text-muted-foreground"
                >{{ statusText }}</span
            >
            <!-- aria-disabled: `disabled` bi dugmetu oduzeo fokus. -->
            <span ref="saveButton">
                <Button
                    data-testid="save-button"
                    size="sm"
                    class="aria-disabled:opacity-50"
                    :aria-disabled="!canSave"
                    aria-keyshortcuts="Control+S Meta+S"
                    @click="saver.save()"
                    >{{ t.save.save }}</Button
                >
            </span>
            <Button
                data-testid="export-button"
                variant="outline"
                size="sm"
                @click="handleExport"
                >{{ t.topBar.exportSvg }}</Button
            >
        </div>
    </header>
</template>
