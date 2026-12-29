/**
 * Svi korisnički tekstovi editora. Novi jezik = novi fajl istog oblika
 * (`Messages`) i izbor u index.ts. UML notacija ('<<include>>') nije tekst
 * sučelja nego sadržaj dijagrama, pa ostaje u definitions.ts.
 */
export const en = {
    page: {
        title: 'Editor',
        untitledDiagram: 'Untitled diagram',
    },
    topBar: {
        undo: 'Undo',
        redo: 'Redo',
        connectionType: 'Connection type',
        fitView: 'Fit View',
        snapToGrid: 'Snap to grid',
        saveStatusLocal: 'Local only',
        exportSvg: 'Export SVG',
    },
    nodes: {
        actor: 'Actor',
        useCase: 'Use Case',
        systemBoundary: 'System Boundary',
        note: 'Note',
    },
    edges: {
        association: 'Association',
        include: 'Include',
        extend: 'Extend',
        generalization: 'Generalization',
    },
    properties: {
        panelTitle: 'Properties',
        name: 'Name',
        text: 'Text',
        stereotype: 'Stereotype',
        connectionType: 'Connection type',
        connectionLabel: 'Label',
        nothingSelected:
            'Select an element or a connection to edit its properties.',
        multipleSelected: (count: number) => `${count} items selected`,
        emptyWarning: (field: string) => `Warning: “${field}” is empty.`,
        multilineHint: 'Enter to confirm, Shift+Enter for a new line.',
    },
    canvas: {
        /** Čita ga čitač ekrana nakon pomaka strelicama. */
        moved: (x: number, y: number) =>
            `Moved selection. New position, x: ${x}, y: ${y}`,
    },
    debug: {
        title: 'Debug: DiagramDocument JSON',
    },
};
