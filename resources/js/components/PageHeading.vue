<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';
import { focusAfterNavigation } from '@/lib/pageFocus';

const heading = useTemplateRef('heading');

onMounted(() => focusAfterNavigation(heading.value));

defineExpose({ focus: () => heading.value?.focus() });
</script>

<template>
    <h1
        ref="heading"
        tabindex="-1"
        class="rounded-sm text-2xl font-semibold tracking-tight wrap-anywhere outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
        <slot />
    </h1>
</template>
