<script setup lang="ts">
/**
 * Oznaka nalaza na čvoru ili vezi. Korijen je <svg>, pa radi i u HTML čvoru i
 * unutar SVG veze. Boje su fiksne jer je i dijagram isti u obje teme.
 */
import { computed, inject } from 'vue';
import { t } from '../i18n';
import { SEVERITY_ICON } from '../validation/severity-display';
import { VALIDATION_KEY } from '../validation/use-validation';

const SIZE = 20;
const COLORS = {
    error: { fill: '#fee2e2', line: '#991b1b' },
    warning: { fill: '#fef3c7', line: '#92400e' },
    info: { fill: '#dbeafe', line: '#1e40af' },
};

const props = defineProps<{
    targetId: string;
    /** Središte oznake, samo unutar SVG-a. */
    center?: { x: number; y: number };
}>();

const validation = inject(VALIDATION_KEY, null);
const severity = computed(() =>
    validation?.severityById.value.get(props.targetId),
);
</script>

<template>
    <svg
        v-if="severity"
        role="img"
        :aria-label="t.validation.severity[severity]"
        :data-testid="`finding-badge-${targetId}`"
        :width="SIZE"
        :height="SIZE"
        :x="center && center.x - SIZE / 2"
        :y="center && center.y - SIZE / 2"
        :viewBox="`0 0 ${SIZE} ${SIZE}`"
        :class="!center && 'absolute -top-2.5 -right-2.5'"
        style="pointer-events: none"
    >
        <circle
            :cx="SIZE / 2"
            :cy="SIZE / 2"
            :r="SIZE / 2 - 0.5"
            :fill="COLORS[severity].fill"
            :stroke="COLORS[severity].line"
        />
        <component
            :is="SEVERITY_ICON[severity]"
            x="4"
            y="4"
            :size="12"
            :color="COLORS[severity].line"
            aria-hidden="true"
        />
    </svg>
</template>
