<script setup lang="ts">
/** Aktivno inline polje (vidi InlineTextEditor.vue). Enter/blur potvrđuje, Escape odustaje. */
import { inject, onBeforeUnmount, onMounted, ref } from 'vue';
import { EDITOR_CONTEXT_KEY } from '../../adapter/editor-context';
import { useFieldDraft } from '../../properties/field-draft';
import { dispatchPropertyChange } from '../../properties/properties';
import type { PropertyFieldModel } from '../../properties/properties';

const props = defineProps<{ elementId: string; field: PropertyFieldModel }>();

const ctx = inject(EDITOR_CONTEXT_KEY)!;
const input = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);

const { draft, commit, cancel } = useFieldDraft({
    target: () => ({ kind: 'element', id: props.elementId }),
    value: () => props.field.value,
    onCommit: (target, value) =>
        dispatchPropertyChange(ctx, target, props.field.definition.key, value),
});

onMounted(() => {
    input.value?.focus({ preventScroll: true });
    input.value?.select();
});
onBeforeUnmount(commit);

function onBlur(): void {
    commit();

    if (ctx.editingElementId.value === props.elementId) {
        ctx.editingElementId.value = null;
    }
}

/** Vraća fokus na čvor; to okida blur, koji potvrđuje i zatvara polje. */
function close(): void {
    input.value
        ?.closest<HTMLElement>('.vue-flow__node')
        ?.focus({ preventScroll: true });
}

function onEnter(event: KeyboardEvent): void {
    if (event.isComposing) {
        return;
    }

    event.preventDefault();
    close();
}

function onEscape(): void {
    cancel();
    close();
}
</script>

<template>
    <component
        :is="field.definition.control === 'multiline' ? 'textarea' : 'input'"
        ref="input"
        :value="draft"
        :maxlength="field.definition.maxLength"
        :aria-label="field.definition.label"
        data-testid="inline-text-input"
        class="nodrag nopan nowheel pointer-events-auto w-full min-w-24 resize-none rounded-sm border border-blue-600 bg-white px-1 text-neutral-800 outline-none select-text"
        :class="{ 'h-full': field.definition.control === 'multiline' }"
        :style="{ textAlign: 'inherit' }"
        @input="draft = ($event.target as HTMLInputElement).value"
        @keydown.enter.exact="onEnter"
        @keydown.esc="onEscape"
        @blur="onBlur"
    />
</template>
