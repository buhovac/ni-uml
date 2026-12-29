export type NamedItem = { id: string; name: string; updated_at: string };

export function withItemReplaced<T extends NamedItem>(
    items: T[],
    updated: T,
): T[] {
    return items.map((item) => (item.id === updated.id ? updated : item));
}

/**
 * Stavka koja dobija fokus kad se `id` obriše: sljedeća, inače prethodna. Null
 * kad ne ostaje nijedna.
 */
export function neighbourId(items: NamedItem[], id: string): string | null {
    const index = items.findIndex((item) => item.id === id);

    return (items[index + 1] ?? items[index - 1])?.id ?? null;
}

const dateTime = new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

export function formatDateTime(iso: string): string {
    return dateTime.format(new Date(iso));
}

const time = new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

export function formatTime(iso: string): string {
    return time.format(new Date(iso));
}
