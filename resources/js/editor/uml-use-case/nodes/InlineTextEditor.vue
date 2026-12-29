<script setup lang="ts">
/**
 * Tekst čvora koji se dvoklikom (EditorCanvas.vue → ctx.editingElementId)
 * pretvara u polje za unos. Koje se svojstvo uređuje određuje `inlineEdit` u
 * registryju; izmjena ide istim putem kao iz properties panela.
 *
 * `nodrag nopan` su Vue Flow klase: bez njih bi označavanje teksta mišem
 * pomicalo čvor.
 */
import { computed, inject } from 'vue';
import { EDITOR_CONTEXT_KEY } from '../../adapter/editor-context';
import { describeProperties } from '../../properties/properties';
import InlineTextInput from './InlineTextInput.vue';

const props = defineProps<{ elementId: string }>();

const ctx = inject(EDITOR_CONTEXT_KEY)!;

const field = computed(() =>
    ctx.editingElementId.value === props.elementId
        ? describeProperties(
              { kind: 'element', id: props.elementId },
              ctx.doc,
          )?.fields.find((f) => f.definition.inlineEdit)
        : undefined,
);
</script>

<template>
    <InlineTextInput
        v-if="field"
        :element-id="props.elementId"
        :field="field"
    />
    <slot v-else />
</template>
