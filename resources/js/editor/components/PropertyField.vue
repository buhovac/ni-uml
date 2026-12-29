<script setup lang="ts">
/**
 * Jedno polje properties panela. Izgled ovisi samo o `control` iz registryja,
 * nikad o tipu elementa. Enter/blur potvrđuje, Escape vraća spremljenu
 * vrijednost, u višerednom polju Shift+Enter dodaje novi red.
 */
import { computed, onBeforeUnmount, useId } from 'vue';
import { useFieldDraft } from '../properties/field-draft';
import type {
    PropertyFieldModel,
    PropertyTarget,
} from '../properties/properties';

const props = defineProps<{
    target: PropertyTarget;
    field: PropertyFieldModel;
}>();

const emit = defineEmits<{
    commit: [target: PropertyTarget, value: string];
}>();

const { draft, commit, cancel } = useFieldDraft({
    target: () => props.target,
    value: () => props.field.value,
    onCommit: (target, value) => emit('commit', target, value),
});

onBeforeUnmount(commit);

const id = useId();
const hintId = `${id}-hint`;
const definition = computed(() => props.field.definition);
const hint = computed(() => {
    if (definition.value.warnIfEmpty && draft.value.trim() === '') {
        return `Upozorenje: polje „${definition.value.label}” je prazno.`;
    }

    return definition.value.control === 'multiline'
        ? 'Enter potvrđuje, Shift+Enter dodaje novi red.'
        : null;
});

const controlClass =
    'w-full rounded-md border bg-background px-2 py-1 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function onEnter(event: KeyboardEvent): void {
    // Enter tokom IME kompozicije bira znak, ne potvrđuje polje.
    if (event.isComposing) {
        return;
    }

    event.preventDefault();
    commit();
}
</script>

<template>
    <div class="flex flex-col gap-1">
        <label :for="id" class="text-sm font-medium">{{
            definition.label
        }}</label>

        <select
            v-if="definition.control === 'connection-type'"
            :id="id"
            v-model="draft"
            :class="controlClass"
            :data-testid="`property-${definition.key}`"
            @change="commit"
        >
            <option
                v-for="option in field.options"
                :key="option.value"
                :value="option.value"
            >
                {{ option.label }}
            </option>
        </select>
        <textarea
            v-else-if="definition.control === 'multiline'"
            :id="id"
            v-model="draft"
            rows="5"
            :maxlength="definition.maxLength"
            :class="controlClass"
            :aria-describedby="hint ? hintId : undefined"
            :data-testid="`property-${definition.key}`"
            @keydown.enter.exact="onEnter"
            @keydown.esc="cancel"
            @blur="commit"
        />
        <input
            v-else
            :id="id"
            v-model="draft"
            type="text"
            :maxlength="definition.maxLength"
            :class="controlClass"
            :aria-describedby="hint ? hintId : undefined"
            :data-testid="`property-${definition.key}`"
            @keydown.enter="onEnter"
            @keydown.esc="cancel"
            @blur="commit"
        />

        <p v-if="hint" :id="hintId" class="text-xs text-muted-foreground">
            {{ hint }}
        </p>
    </div>
</template>
