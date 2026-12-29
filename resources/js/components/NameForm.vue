<script setup lang="ts">
/**
 * Jedno polje "ime" sa spremanjem i greškama. Pravila za ime zna samo server,
 * pa ih ovdje nema (zato i `novalidate`).
 */
import { nextTick, ref, useId, useTemplateRef } from 'vue';
import { errorText } from '@/api/error-text';
import type { ErrorText } from '@/api/error-text';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const props = defineProps<{
    label: string;
    submitLabel: string;
    notFound: string;
    initialName?: string;
    save: (name: string) => Promise<void>;
}>();

const id = useId();
const form = useTemplateRef('form');
const name = ref(props.initialName ?? '');
const error = ref<ErrorText>({});
const saving = ref(false);

async function submit(): Promise<void> {
    // Dugme se ne gasi (`disabled`), jer bi time izgubilo fokus.
    if (saving.value) {
        return;
    }

    saving.value = true;
    error.value = {};

    try {
        await props.save(name.value);

        // Kod preimenovanja se forma zatvara, pa bi staro ime samo bljesnulo.
        if (props.initialName === undefined) {
            name.value = '';
        }
    } catch (e) {
        error.value = errorText(e, props.notFound);
        await nextTick();
        form.value?.querySelector('input')?.focus();
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <form ref="form" novalidate class="grid gap-2" @submit.prevent="submit">
        <Label :for="id">{{ label }}</Label>
        <div class="flex flex-wrap gap-2">
            <Input
                :id="id"
                v-model="name"
                name="name"
                autocomplete="off"
                required
                class="min-w-48 flex-1"
                :aria-invalid="error.field ? true : undefined"
                :aria-describedby="error.field ? `${id}-error` : undefined"
            />
            <slot name="actions" />
            <Button type="submit" :aria-disabled="saving">
                {{ submitLabel }}
            </Button>
        </div>
        <InputError :id="`${id}-error`" role="alert" :message="error.field" />
        <InputError role="alert" :message="error.form" />
    </form>
</template>
