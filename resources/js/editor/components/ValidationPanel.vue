<script setup lang="ts">
/**
 * Popis nalaza validacije. Klik odabire element ili vezu, dovodi ih u vidno
 * polje i prebacuje fokus na njih, da se odmah mogu urediti tipkovnicom.
 */
import { useVueFlow } from '@vue-flow/core';
import type { GraphEdge, GraphNode } from '@vue-flow/core';
import { computed, inject, nextTick, useId, useTemplateRef, watch } from 'vue';
import { EDITOR_CONTEXT_KEY } from '../adapter/editor-context';
import { t } from '../i18n';
import { SEVERITY_ICON } from '../validation/severity-display';
import { VALIDATION_KEY } from '../validation/use-validation';
import { SEVERITIES } from '../validation/validate-diagram';
import type { DiagramValidationResult } from '../validation/validate-diagram';

const { flowId } = inject(EDITOR_CONTEXT_KEY)!;
const { results } = inject(VALIDATION_KEY)!;

const {
    findNode,
    findEdge,
    addSelectedNodes,
    addSelectedEdges,
    removeSelectedElements,
    setCenter,
    viewport,
    vueFlowRef,
} = useVueFlow(flowId);

const titleId = useId();
const panel = useTemplateRef<HTMLElement>('panel');

const COLOR_CLASS = {
    error: 'text-red-700 dark:text-red-300',
    warning: 'text-amber-800 dark:text-amber-300',
    info: 'text-blue-700 dark:text-blue-300',
};

/** Čitač ekrana čuje samo ovo, i to samo kad se tekst promijeni. */
const summary = computed(() => {
    const counts = SEVERITIES.map((severity) => ({
        severity,
        count: results.value.filter((r) => r.severity === severity).length,
    })).filter(({ count }) => count > 0);

    return counts.length === 0
        ? t.validation.noFindings
        : counts
              .map(({ severity, count }) => t.validation.count[severity](count))
              .join(', ');
});

const keyOf = (result: DiagramValidationResult): string =>
    [result.ruleId, ...result.elementIds, ...result.connectionIds].join(' ');

// Ispravljen nalaz nestaje; ako je bio fokusiran, fokus ne smije pasti na <body>.
watch(results, async () => {
    const hadFocus = panel.value?.contains(document.activeElement);
    await nextTick();

    if (hadFocus && document.activeElement === document.body) {
        panel.value?.focus();
    }
});

function centerOf(nodes: GraphNode[]): { x: number; y: number } {
    const sum = nodes.reduce(
        (total, { computedPosition, dimensions }) => ({
            x: total.x + computedPosition.x + dimensions.width / 2,
            y: total.y + computedPosition.y + dimensions.height / 2,
        }),
        { x: 0, y: 0 },
    );

    return { x: sum.x / nodes.length, y: sum.y / nodes.length };
}

async function goTo(result: DiagramValidationResult): Promise<void> {
    // Nalaz može kratko kasniti za dokumentom, pa cilj možda više ne postoji.
    const nodes = result.elementIds
        .map((id) => findNode(id))
        .filter((node): node is GraphNode => Boolean(node));
    const edges = result.connectionIds
        .map((id) => findEdge(id))
        .filter((edge): edge is GraphEdge => Boolean(edge));
    const [first] = [...nodes, ...edges];

    if (!first) {
        return;
    }

    removeSelectedElements();

    if (nodes.length > 0) {
        addSelectedNodes(nodes);
    } else {
        addSelectedEdges(edges);
    }

    const { x, y } = centerOf([
        ...nodes,
        ...edges.flatMap((edge) => [edge.sourceNode, edge.targetNode]),
    ]);
    void setCenter(x, y, { zoom: viewport.value.zoom });

    await nextTick();
    const target = vueFlowRef.value?.querySelector<HTMLElement | SVGElement>(
        `:is(.vue-flow__node, .vue-flow__edge)[data-id="${CSS.escape(first.id)}"]`,
    );

    // Vue Flow vezi (SVG) postavlja `tabIndex`, a SVG priznaje samo `tabindex`.
    if (target && !target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
    }

    target?.focus({ preventScroll: true });
}
</script>

<template>
    <aside
        ref="panel"
        :aria-labelledby="titleId"
        tabindex="-1"
        data-testid="validation-panel"
        class="flex max-h-1/2 shrink-0 flex-col gap-2 border-t border-sidebar-border/70 p-4 dark:border-sidebar-border"
    >
        <h2 :id="titleId" class="text-sm font-semibold">
            {{ t.validation.title }}
        </h2>
        <p
            role="status"
            data-testid="validation-summary"
            class="text-sm text-muted-foreground"
        >
            {{ summary }}
        </p>
        <ul
            v-if="results.length > 0"
            class="-mx-2 flex min-h-0 flex-col gap-1 overflow-y-auto px-2 py-1"
        >
            <li v-for="result in results" :key="keyOf(result)">
                <button
                    type="button"
                    class="flex w-full gap-2 rounded-md p-2 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    :data-rule="result.ruleId"
                    @click="goTo(result)"
                >
                    <component
                        :is="SEVERITY_ICON[result.severity]"
                        class="mt-0.5 size-4 shrink-0"
                        :class="COLOR_CLASS[result.severity]"
                        aria-hidden="true"
                    />
                    <span class="min-w-0 wrap-anywhere">
                        <span
                            class="font-medium"
                            :class="COLOR_CLASS[result.severity]"
                            >{{ t.validation.severity[result.severity] }}:</span
                        >
                        {{ result.message }}
                    </span>
                </button>
            </li>
        </ul>
    </aside>
</template>
