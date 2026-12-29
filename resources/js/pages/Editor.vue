<script setup lang="ts">
/**
 * Editor dijagrama. Otvara se samo s dokumentom koji je prošao provjeru.
 *
 * Dokument se odmah nakon otvaranja briše iz Inertia propsa: oni ostaju u
 * historiji preglednika, pa bi Back kasnije otvorio staru verziju, a Save
 * njome prepisao noviju. Bez dokumenta se nakon Back uvijek traži svjež.
 */
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, onMounted, shallowRef, watch } from 'vue';
import type { Diagram, DiagramWithDocument, Project } from '@/api/projects';
import PageHeading from '@/components/PageHeading.vue';
import { Button } from '@/components/ui/button';
import EditorWorkspace from '@/editor/components/EditorWorkspace.vue';
import { t } from '@/editor/i18n';
import { loadDocument } from '@/editor/persistence/load-document';
import type { LoadResult } from '@/editor/persistence/load-document';
import type { DiagramDocument } from '@/editor/types/document';
import { show } from '@/routes/projects';

const props = defineProps<{
    project: Project;
    diagram: Omit<DiagramWithDocument, 'document'> & { document: unknown };
}>();

const loaded = shallowRef<LoadResult | null>(null);
const requestFailed = shallowRef(false);
/** Novija verzija učitana nakon sukoba; `key` pravi nov editor. */
const replacement = shallowRef<{ key: number; diagram: Diagram } | null>(null);

const problem = computed(() => {
    if (requestFailed.value) {
        return t.load.requestFailed;
    }

    return loaded.value?.ok === false ? t.load[loaded.value.reason] : null;
});

function open(): void {
    if (loaded.value || props.diagram.document === null) {
        return;
    }

    loaded.value = loadDocument(props.diagram.document);

    if (!loaded.value.ok) {
        console.error('Diagram rejected:', loaded.value.details);
    }
}

function replace(diagram: Diagram, document: DiagramDocument): void {
    loaded.value = { ok: true, document };
    replacement.value = { key: (replacement.value?.key ?? 0) + 1, diagram };
}

function forgetDocument(): void {
    router.replaceProp('diagram.document', null);
}

open();

onMounted(() => {
    if (loaded.value) {
        forgetDocument();

        return;
    }

    const fail = () => {
        requestFailed.value = true;

        return false;
    };

    router.reload({
        only: ['diagram'],
        onNetworkError: fail,
        onHttpException: fail,
    });
});

watch(
    () => props.diagram.document,
    (document) => {
        if (document !== null && !loaded.value) {
            open();
            forgetDocument();
        }
    },
);
</script>

<template>
    <Head :title="diagram.name" />

    <EditorWorkspace
        v-if="loaded?.ok"
        :key="replacement?.key ?? 0"
        :project="project"
        :diagram="replacement?.diagram ?? diagram"
        :document="loaded.document"
        :focus-heading="replacement !== null"
        @replace="replace"
    />
    <main
        v-else
        class="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center"
    >
        <PageHeading>{{ diagram.name }}</PageHeading>
        <p v-if="problem" role="alert" class="max-w-prose">{{ problem }}</p>
        <p v-else role="status" class="text-muted-foreground">
            {{ t.load.loading }}
        </p>
        <Button as-child>
            <Link :href="show(project.id)">{{
                t.load.backTo(project.name)
            }}</Link>
        </Button>
    </main>
</template>
