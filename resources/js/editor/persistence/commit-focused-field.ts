/** Tekst koji se još piše u polju postaje Command tek na blur. */
export function commitFocusedField(): void {
    const field = document.activeElement as HTMLElement | null;

    if (!field?.matches('input, textarea')) {
        return;
    }

    // Polje na platnu se nakon blura zatvara, pa fokus ide na njegov element.
    const node = field.closest<HTMLElement>('.vue-flow__node');

    field.blur();
    (node ?? field).focus({ preventScroll: true });
}
