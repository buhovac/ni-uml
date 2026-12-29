/**
 * Vizuelna oznaka selekcije — dijele je sve 4 node komponente
 * (ActorNode/UseCaseNode/SystemBoundaryNode/NoteNode) i UmlEdge da se ista boja/debljina
 * ne ponavlja 4 puta. Koristi Vue Flow-ov ugrađeni `selected` prop (vidi
 * EditorCanvas.vue), ne paralelni selection sistem.
 */
export const SELECTED_STROKE_COLOR = '#2563eb';

export function strokeStyleFor(
    base: { stroke: string; strokeWidth: number },
    selected: boolean,
): { stroke: string; strokeWidth: number } {
    if (!selected) {
        return { stroke: base.stroke, strokeWidth: base.strokeWidth };
    }

    return { stroke: SELECTED_STROKE_COLOR, strokeWidth: base.strokeWidth + 1 };
}
