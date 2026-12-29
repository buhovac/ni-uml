/**
 * Svi korisnički tekstovi editora. Novi jezik = novi fajl istog oblika
 * (`Messages`) i izbor u index.ts. UML notacija ('<<include>>') nije tekst
 * sučelja nego sadržaj dijagrama, pa ostaje u definitions.ts.
 */
export const en = {
    topBar: {
        backTo: 'Back to project',
        undo: 'Undo',
        redo: 'Redo',
        connectionType: 'Connection type',
        fitView: 'Fit View',
        snapToGrid: 'Snap to grid',
        exportSvg: 'Export SVG',
    },
    save: {
        save: 'Save',
        status: {
            clean: 'No unsaved changes',
            dirty: 'Unsaved changes',
            saving: 'Saving…',
            error: 'Not saved',
            savedAt: (time: string) => `Saved at ${time}`,
        },
        stillHere:
            'Your changes are not saved, but they are still in this window.',
        problems: 'Problems in the diagram',
        login: 'Log in (opens in a new tab)',
        retry: 'Try again',
        errors: {
            sessionExpired:
                'Your session has expired. Log in in a new tab, then come back here and try again.',
            validation:
                'The server rejected the diagram because it is not valid.',
            tooLarge:
                'The diagram is too large to save. Remove some elements and try again.',
            network:
                'The server could not be reached. Check your connection and try again.',
            server: 'Something went wrong on the server. Try again.',
            forbidden: 'You are not allowed to save this diagram.',
            notFound:
                'This diagram no longer exists on the server. You can export it as SVG to keep a copy.',
        },
    },
    leave: {
        title: 'Leave without saving?',
        description:
            'This diagram has unsaved changes. They will be lost if you leave.',
        stay: 'Keep editing',
        leave: 'Leave without saving',
    },
    load: {
        loading: 'Loading diagram…',
        schema: 'This diagram cannot be opened because its saved data is not valid. Nothing was changed.',
        integrity:
            'This diagram cannot be opened because a connection refers to an element that does not exist. Nothing was changed.',
        requestFailed:
            'The diagram could not be loaded. Check your connection and reload the page.',
        backTo: (project: string) => `Back to ${project}`,
    },
    toolbar: {
        title: 'Elements',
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
        zoomIn: 'Zoom in',
        zoomOut: 'Zoom out',
        fitView: 'Fit diagram to window',
        lock: 'Lock canvas',
        /** Čita ga čitač ekrana nakon pomaka strelicama. */
        moved: (x: number, y: number) =>
            `Moved selection. New position, x: ${x}, y: ${y}`,
    },
    debug: {
        title: 'Debug: DiagramDocument JSON',
    },
};
