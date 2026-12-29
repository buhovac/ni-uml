<script setup lang="ts">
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

defineProps<{ open: boolean }>();

const emit = defineEmits<{ stay: []; leave: [] }>();

let returnFocusTo: Element | null = null;

function onOpen(): void {
    returnFocusTo = document.activeElement;
}

function onClose(event: Event): void {
    event.preventDefault();
    (returnFocusTo as HTMLElement | null)?.focus();
}
</script>

<template>
    <Dialog :open="open" @update:open="(value) => !value && emit('stay')">
        <DialogContent @open-auto-focus="onOpen" @close-auto-focus="onClose">
            <DialogHeader>
                <DialogTitle>{{ t.leave.title }}</DialogTitle>
                <DialogDescription>{{ t.leave.description }}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
                <Button variant="outline" @click="emit('stay')">{{
                    t.leave.stay
                }}</Button>
                <Button
                    variant="destructive"
                    class="focus-visible:ring-ring/50 dark:focus-visible:ring-ring/50"
                    @click="emit('leave')"
                    >{{ t.leave.leave }}</Button
                >
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
