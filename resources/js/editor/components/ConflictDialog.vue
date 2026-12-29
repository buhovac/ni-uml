<script setup lang="ts">
/**
 * Na serveru postoji novija verzija. Dijalog se ne može zatvoriti bez izbora
 * (Escape i klik sa strane ne rade ništa); izmjene ostaju u prozoru.
 */
import { useTemplateRef } from 'vue';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { t } from '../i18n';
import type { Saver } from '../persistence/saver';

defineProps<{ open: boolean; saver: Saver }>();

const emit = defineEmits<{ download: []; lostFocus: [] }>();

const body = useTemplateRef<HTMLElement>('body');
let returnFocusTo: Element | null = null;

/**
 * Fokus ide na tekst, ne na dugme: dijalog se može pojaviti usred tipkanja, pa
 * bi razmak ili Enter pokrenuli izbor koji korisnik nije vidio.
 */
function onOpen(event: Event): void {
    returnFocusTo = document.activeElement;
    event.preventDefault();
    body.value?.focus();
}

function onClose(event: Event): void {
    event.preventDefault();

    if (returnFocusTo?.isConnected && returnFocusTo !== document.body) {
        (returnFocusTo as HTMLElement).focus();
    } else {
        emit('lostFocus');
    }
}
</script>

<template>
    <Dialog :open="open">
        <DialogContent
            role="alertdialog"
            :show-close-button="false"
            @open-auto-focus="onOpen"
            @close-auto-focus="onClose"
            @escape-key-down.prevent
            @interact-outside.prevent
        >
            <div ref="body" tabindex="-1" class="space-y-4 outline-none">
                <DialogHeader>
                    <DialogTitle>{{ t.conflict.title }}</DialogTitle>
                    <DialogDescription>{{
                        t.conflict.description
                    }}</DialogDescription>
                </DialogHeader>
                <div role="alert" class="text-sm font-medium">
                    {{ saver.loadProblem.value }}
                </div>
                <DialogFooter class="flex-col sm:flex-col">
                    <Button variant="outline" @click="emit('download')">{{
                        t.conflict.download
                    }}</Button>
                    <Button
                        variant="outline"
                        :aria-disabled="saver.loadingLatest.value"
                        @click="saver.loadLatest()"
                        >{{ t.conflict.loadLatest }}</Button
                    >
                    <Button
                        variant="destructive"
                        class="focus-visible:ring-ring/50 dark:focus-visible:ring-ring/50"
                        :aria-disabled="saver.loadingLatest.value"
                        @click="saver.overwrite()"
                        >{{ t.conflict.overwrite }}</Button
                    >
                </DialogFooter>
            </div>
        </DialogContent>
    </Dialog>
</template>
