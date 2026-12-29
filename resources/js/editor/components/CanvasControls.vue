<script setup lang="ts">
/**
 * Vue Flow kontrole s imenima za čitač ekrana (ugrađena dugmad ih nemaju).
 * Boja je fiksna jer je i pozadina dugmadi u Vue Flow CSS-u fiksno svijetla.
 */
import { Lock, LockOpen, Maximize, Minus, Plus } from '@lucide/vue';
import { ControlButton, Controls } from '@vue-flow/controls';
import { useVueFlow } from '@vue-flow/core';
import { computed } from 'vue';
import { t } from '../i18n';

const {
    zoomIn,
    zoomOut,
    fitView,
    viewport,
    minZoom,
    maxZoom,
    nodesDraggable,
    nodesConnectable,
    elementsSelectable,
    setInteractive,
} = useVueFlow();

const locked = computed(
    () =>
        !nodesDraggable.value &&
        !nodesConnectable.value &&
        !elementsSelectable.value,
);
</script>

<template>
    <Controls class="text-neutral-900">
        <template #control-zoom-in>
            <ControlButton
                :aria-label="t.canvas.zoomIn"
                :disabled="viewport.zoom >= maxZoom"
                @click="zoomIn()"
            >
                <Plus aria-hidden="true" />
            </ControlButton>
        </template>
        <template #control-zoom-out>
            <ControlButton
                :aria-label="t.canvas.zoomOut"
                :disabled="viewport.zoom <= minZoom"
                @click="zoomOut()"
            >
                <Minus aria-hidden="true" />
            </ControlButton>
        </template>
        <template #control-fit-view>
            <ControlButton :aria-label="t.canvas.fitView" @click="fitView()">
                <Maximize aria-hidden="true" />
            </ControlButton>
        </template>
        <template #control-interactive>
            <ControlButton
                :aria-label="t.canvas.lock"
                :aria-pressed="locked"
                @click="setInteractive(locked)"
            >
                <component :is="locked ? Lock : LockOpen" aria-hidden="true" />
            </ControlButton>
        </template>
    </Controls>
</template>
