<script setup lang="ts">
import { Head, router } from '@inertiajs/vue3';
import { useTemplateRef } from 'vue';
import { createDiagram, deleteDiagram, renameDiagram } from '@/api/projects';
import type { Diagram, Project } from '@/api/projects';
import NamedItemList from '@/components/NamedItemList.vue';
import PageHeading from '@/components/PageHeading.vue';
import { t } from '@/i18n';
import { index, show } from '@/routes/projects';

defineOptions({
    layout: ({ project }: { project: Project }) => ({
        breadcrumbs: [
            { title: t.projects.title, href: index() },
            { title: project.name, href: show(project.id) },
        ],
    }),
});

defineProps<{ project: Project; diagrams: Diagram[] }>();

const heading = useTemplateRef('heading');
</script>

<template>
    <Head :title="project.name" />

    <div class="space-y-6 px-4 py-6">
        <PageHeading ref="heading">{{ project.name }}</PageHeading>

        <h2 class="text-lg font-semibold">{{ t.diagrams.title }}</h2>

        <!-- replaceProp mijenja i historiju, pa "Back" ne vraća stari popis. -->
        <NamedItemList
            :items="diagrams"
            :texts="t.diagrams"
            :create="(name) => createDiagram(project.id, name)"
            :rename="renameDiagram"
            :remove="deleteDiagram"
            @update:items="(items) => router.replaceProp('diagrams', items)"
            @emptied="heading?.focus()"
        >
            <!-- Nije link: otvaranje u editoru dolazi u P6c-2. -->
            <template #name="{ item }">
                <p
                    data-item-name
                    tabindex="-1"
                    class="rounded-sm font-medium wrap-anywhere outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                    {{ item.name }}
                </p>
            </template>
            <template #details="{ item }">
                {{ t.diagrams.types[item.diagram_type] ?? item.diagram_type }}
                <span aria-hidden="true">·</span>
            </template>
        </NamedItemList>
    </div>
</template>
