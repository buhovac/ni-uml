/**
 * Čista funkcija: uml.* connection type → vizuelni atributi za crtanje
 * (stroke/dash/marker/labela). Izdvojena iz UmlEdge.vue da bude testabilna
 * bez DOM-a (vitest environment ovog projekta je 'node', vidi
 * keyboard-shortcuts.ts). Marker URL-ovi upućuju na <marker> ID-eve
 * definirane u UmlEdgeMarkers.vue.
 */
import type { ArrowEnd, ConnectionType } from '../../types/document';
import { umlUseCaseRegistry } from '../definitions';
import { strokeStyleFor } from '../nodes/selection-style';

export interface EdgeVisual {
    stroke: string;
    strokeWidth: number;
    dashArray?: string;
    markerEnd?: string;
    label?: string;
}

/**
 * SVG marker ne nasljeđuje boju linije (`context-stroke` nije podržan u svim
 * browserima), pa svaki vrh strelice postoji i u varijanti za odabranu vezu.
 */
export function markerId(
    arrowEnd: Exclude<ArrowEnd, 'none'>,
    selected: boolean,
): string {
    return `uml-edge-arrow-${arrowEnd}${selected ? '-selected' : ''}`;
}

export function edgeVisualFor(
    type: ConnectionType,
    selected = false,
): EdgeVisual {
    const def = umlUseCaseRegistry.edges[type];
    const style = def.defaultStyle;

    return {
        ...strokeStyleFor(style, selected),
        dashArray: style.dash?.join(' '),
        markerEnd:
            style.arrowEnd === 'none'
                ? undefined
                : `url(#${markerId(style.arrowEnd, selected)})`,
        label: def.umlLabel,
    };
}
