<script setup lang="ts">
/**
 * Greška spremanja. Regija `alert` postoji uvijek, da čitač ekrana najavi
 * poruku kad se pojavi; `failedAttempts` je ključ da najavi i ponovljenu.
 */
import { Button } from '@/components/ui/button';
import { login } from '@/routes';
import { t } from '../i18n';
import type { Saver } from '../persistence/saver';

defineProps<{ saver: Saver }>();

const emit = defineEmits<{ retry: [] }>();
</script>

<template>
    <div
        data-testid="save-error"
        class="flex shrink-0 flex-wrap items-start gap-x-4 gap-y-2 text-sm"
        :class="
            saver.error.value &&
            'border-b border-red-300 bg-red-50 px-4 py-3 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100'
        "
    >
        <div role="alert" class="min-w-64 flex-1">
            <div
                v-if="saver.error.value"
                :key="saver.failedAttempts.value"
                class="space-y-1"
            >
                <p class="font-medium">{{ saver.error.value.message }}</p>
                <p>{{ t.save.stillHere }}</p>
                <ul
                    v-if="saver.error.value.problems.length > 0"
                    class="max-h-32 list-disc overflow-y-auto pl-5 wrap-anywhere"
                    tabindex="0"
                    :aria-label="t.save.problems"
                >
                    <li
                        v-for="problem in saver.error.value.problems"
                        :key="problem"
                    >
                        {{ problem }}
                    </li>
                </ul>
            </div>
        </div>
        <template v-if="saver.error.value">
            <!-- Nova kartica: ova čuva nespremljen rad. -->
            <Button
                v-if="saver.error.value.needsLogin"
                as-child
                variant="outline"
                size="sm"
                class="text-foreground"
            >
                <a :href="login.url()" target="_blank">{{ t.save.login }}</a>
            </Button>
            <Button
                variant="outline"
                size="sm"
                class="text-foreground"
                :aria-disabled="saver.status.value === 'saving'"
                @click="emit('retry')"
                >{{ t.save.retry }}</Button
            >
        </template>
    </div>
</template>
