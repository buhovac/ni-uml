<script setup lang="ts">
/**
 * 403 i 404. Bez AppLayouta: za nepoznatu putanju nema ni sesije ni korisnika.
 */
import { Head, Link } from '@inertiajs/vue3';
import { computed } from 'vue';
import PageHeading from '@/components/PageHeading.vue';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';
import { index } from '@/routes/projects';

const props = defineProps<{ status: number }>();

const forbidden = computed(() => props.status === 403);
const title = computed(() =>
    forbidden.value ? t.errorPage.forbiddenTitle : t.errorPage.notFoundTitle,
);
</script>

<template>
    <Head :title="title" />

    <main
        class="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center"
    >
        <PageHeading>{{ title }}</PageHeading>
        <p class="text-muted-foreground">
            {{
                forbidden ? t.errorPage.forbiddenText : t.errorPage.notFoundText
            }}
        </p>
        <Button as-child>
            <Link :href="index()">{{ t.errorPage.backToProjects }}</Link>
        </Button>
    </main>
</template>
