<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { useTemplateRef } from 'vue';
import { createProject, deleteProject, renameProject } from '@/api/projects';
import type { Project } from '@/api/projects';
import NamedItemList from '@/components/NamedItemList.vue';
import PageHeading from '@/components/PageHeading.vue';
import { t } from '@/i18n';
import { index, show } from '@/routes/projects';

defineOptions({
    layout: {
        breadcrumbs: [{ title: t.projects.title, href: index() }],
    },
});

defineProps<{ projects: Project[] }>();

const heading = useTemplateRef('heading');
</script>

<template>
    <Head :title="t.projects.title" />

    <div class="space-y-6 px-4 py-6">
        <PageHeading ref="heading">{{ t.projects.title }}</PageHeading>

        <!-- replaceProp mijenja i historiju, pa "Back" ne vraća stari popis. -->
        <NamedItemList
            :items="projects"
            :texts="t.projects"
            :create="createProject"
            :rename="renameProject"
            :remove="deleteProject"
            @update:items="(items) => router.replaceProp('projects', items)"
            @emptied="heading?.focus()"
        >
            <template #name="{ item }">
                <Link
                    data-item-name
                    :href="show(item.id)"
                    class="rounded-sm font-medium wrap-anywhere underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                    {{ item.name }}
                </Link>
            </template>
        </NamedItemList>
    </div>
</template>
