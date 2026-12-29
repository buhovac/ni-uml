<script setup lang="ts" generic="T extends NamedItem">
/**
 * Popis imenovanih stavki (projekti, dijagrami): stvaranje, preimenovanje i
 * brisanje, uz fokus koji nakon svake radnje ostaje na smislenom mjestu.
 */
import { nextTick, ref, shallowRef, useTemplateRef } from 'vue';
import { errorText } from '@/api/error-text';
import InputError from '@/components/InputError.vue';
import NameForm from '@/components/NameForm.vue';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/i18n';
import {
    formatDateTime,
    neighbourId,
    withItemReplaced,
} from '@/lib/named-items';
import type { NamedItem } from '@/lib/named-items';

const props = defineProps<{
    items: T[];
    texts: {
        newName: string;
        create: string;
        name: string;
        renameTitle: string;
        deleteDescription: string;
        empty: string;
        notFound: string;
    };
    create: (name: string) => Promise<T>;
    rename: (id: string, name: string) => Promise<T>;
    remove: (id: string) => Promise<void>;
}>();

const emit = defineEmits<{
    'update:items': [items: T[]];
    /** Obrisana je zadnja stavka, pa popis nema šta fokusirati. */
    emptied: [];
}>();

defineSlots<{
    name(props: { item: T }): unknown;
    details?(props: { item: T }): unknown;
}>();

const list = useTemplateRef('list');
const announcement = ref('');

const dialog = ref<'rename' | 'delete' | null>(null);
// Ostaje postavljeno i dok se dijalog zatvara, da se sadržaj ne isprazni.
const selected = shallowRef<T | null>(null);
const deleteError = ref('');
const deleting = ref(false);
let focusAfterDialog: () => void = () => {};
let announceAfterDialog = '';
let pendingFocusId: string | null = null;

function focusItem(id: string): void {
    list.value
        ?.querySelector<HTMLElement>(`[data-item-id="${id}"] [data-item-name]`)
        ?.focus();
}

function openDialog(kind: 'rename' | 'delete', item: T, event: Event): void {
    const opener = event.currentTarget as HTMLElement;

    selected.value = item;
    deleteError.value = '';
    announceAfterDialog = '';
    focusAfterDialog = () => opener.focus();
    dialog.value = kind;
}

function onDialogClosed(event: Event): void {
    event.preventDefault();
    focusAfterDialog();
    // Tek sada: dok je dijalog otvoren, ostatak stranice je skriven čitaču.
    announcement.value = announceAfterDialog;
}

async function createItem(name: string): Promise<void> {
    const created = await props.create(name);

    pendingFocusId = created.id;
    emit('update:items', [created, ...props.items]);
    announcement.value = t.list.created(created.name);
}

/** Nova stavka se fokusira čim se njen redak pojavi. */
function onItemMounted(id: string): void {
    if (id === pendingFocusId) {
        pendingFocusId = null;
        void nextTick(() => focusItem(id));
    }
}

async function renameSelected(name: string): Promise<void> {
    const renamed = await props.rename(selected.value!.id, name);

    emit('update:items', withItemReplaced(props.items, renamed));
    announceAfterDialog = t.list.renamed(renamed.name);
    dialog.value = null;
}

async function deleteSelected(): Promise<void> {
    if (deleting.value) {
        return;
    }

    const { id, name } = selected.value!;

    deleting.value = true;
    deleteError.value = '';

    try {
        await props.remove(id);

        const nextId = neighbourId(props.items, id);

        focusAfterDialog = () => (nextId ? focusItem(nextId) : emit('emptied'));
        announceAfterDialog = t.list.deleted(name);
        emit(
            'update:items',
            props.items.filter((item) => item.id !== id),
        );
        dialog.value = null;
    } catch (e) {
        deleteError.value = errorText(e, props.texts.notFound).form ?? '';
    } finally {
        deleting.value = false;
    }
}
</script>

<template>
    <div class="space-y-6">
        <NameForm
            class="max-w-xl"
            :label="texts.newName"
            :submit-label="texts.create"
            :not-found="texts.notFound"
            :save="createItem"
        />

        <p role="status" class="sr-only">{{ announcement }}</p>

        <p v-if="items.length === 0" class="text-muted-foreground">
            {{ texts.empty }}
        </p>
        <!-- role: Safari bez njega ne najavljuje popis kad je list-style none. -->
        <ul v-else ref="list" role="list" class="divide-y rounded-lg border">
            <li
                v-for="item in items"
                :key="item.id"
                :data-item-id="item.id"
                class="flex flex-wrap items-center gap-x-4 gap-y-2 p-4"
                @vue:mounted="onItemMounted(item.id)"
            >
                <div class="min-w-48 flex-1 space-y-1">
                    <slot name="name" :item="item" />
                    <p class="text-sm text-muted-foreground">
                        <slot name="details" :item="item" />
                        {{ t.list.lastModified }}
                        <time :datetime="item.updated_at">{{
                            formatDateTime(item.updated_at)
                        }}</time>
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    aria-haspopup="dialog"
                    :aria-label="t.list.renameItem(item.name)"
                    @click="openDialog('rename', item, $event)"
                >
                    {{ t.list.rename }}
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    aria-haspopup="dialog"
                    :aria-label="t.list.deleteItem(item.name)"
                    @click="openDialog('delete', item, $event)"
                >
                    {{ t.list.delete }}
                </Button>
            </li>
        </ul>

        <Dialog
            :open="dialog === 'rename'"
            @update:open="(open) => !open && (dialog = null)"
        >
            <DialogContent
                :aria-describedby="undefined"
                @close-auto-focus="onDialogClosed"
            >
                <DialogHeader>
                    <DialogTitle>{{ texts.renameTitle }}</DialogTitle>
                </DialogHeader>
                <NameForm
                    :label="texts.name"
                    :submit-label="t.list.save"
                    :not-found="texts.notFound"
                    :initial-name="selected?.name"
                    :save="renameSelected"
                />
            </DialogContent>
        </Dialog>

        <Dialog
            :open="dialog === 'delete'"
            @update:open="(open) => !open && (dialog = null)"
        >
            <DialogContent @close-auto-focus="onDialogClosed">
                <DialogHeader>
                    <DialogTitle class="wrap-anywhere">{{
                        t.list.deleteTitle(selected?.name ?? '')
                    }}</DialogTitle>
                    <DialogDescription>{{
                        texts.deleteDescription
                    }}</DialogDescription>
                </DialogHeader>
                <InputError role="alert" :message="deleteError" />
                <DialogFooter>
                    <Button variant="outline" @click="dialog = null">
                        {{ t.list.cancel }}
                    </Button>
                    <Button
                        variant="destructive"
                        class="focus-visible:ring-ring/50 dark:focus-visible:ring-ring/50"
                        :aria-disabled="deleting"
                        @click="deleteSelected"
                    >
                        {{ t.list.delete }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
