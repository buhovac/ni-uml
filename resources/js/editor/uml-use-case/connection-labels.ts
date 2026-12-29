/**
 * Raspored labela na vezi — ISTI za UmlEdge.vue i SVG exporter (ADR-0003).
 * Labele na istoj poziciji slažu se jedna iznad druge, inače bi se korisnička
 * labela i automatska UML labela ('<<include>>') iscrtale jedna preko druge.
 */
import type { ConnectionLabel } from '../types/document';
import { CONNECTION_LABEL, UML_FONT } from './definitions';

export interface PlacedConnectionLabel extends ConnectionLabel {
    /** Vertikalni pomak osnovne linije teksta od tačke na liniji. */
    offsetY: number;
}

export function layoutConnectionLabels(
    labels: ConnectionLabel[],
    umlLabel?: string,
): PlacedConnectionLabel[] {
    const all = [...labels];

    if (umlLabel && !all.some((l) => l.text === umlLabel)) {
        all.push({ text: umlLabel, position: 0.5 });
    }

    const lineHeight = CONNECTION_LABEL.fontSize * UML_FONT.lineHeightFactor;

    return all.map((label, index) => {
        const below = all
            .slice(0, index)
            .filter((l) => l.position === label.position).length;

        return {
            ...label,
            offsetY: CONNECTION_LABEL.offsetY - below * lineHeight,
        };
    });
}
