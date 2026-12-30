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
            conflict: 'Not saved, newer version exists',
            savedAt: (time: string) => `Saved at ${time}`,
        },
        announceSaved: 'All changes saved.',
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
                'The server could not be reached. Saving is retried automatically.',
            server: 'Something went wrong on the server. Saving is retried automatically.',
            forbidden: 'You are not allowed to save this diagram.',
            notFound:
                'This diagram no longer exists on the server. You can export it as SVG to keep a copy.',
        },
    },
    conflict: {
        title: 'This diagram was changed elsewhere',
        description:
            'A newer version was saved in another tab or session, so your changes were not saved. They are still in this window. Choose which version to keep. You can download yours first.',
        download: 'Download my version (JSON)',
        loadLatest: 'Load latest version and discard my changes',
        overwrite: 'Keep my changes and overwrite',
        loadFailed:
            'The latest version could not be loaded. Your changes are still here. Try again.',
        sessionExpired:
            'Your session has expired. Log in in another tab, then try again here.',
        invalid:
            'The latest version cannot be opened because its data is not valid. Your changes are still here.',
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
    validation: {
        title: 'Validation',
        noFindings: 'No problems found',
        severity: { error: 'Error', warning: 'Warning', info: 'Info' },
        count: {
            error: (n: number) => (n === 1 ? '1 error' : `${n} errors`),
            warning: (n: number) => (n === 1 ? '1 warning' : `${n} warnings`),
            info: (n: number) =>
                n === 1 ? '1 suggestion' : `${n} suggestions`,
        },
        rules: {
            named: (type: string, name: string) => `${type} “${name}”`,
            missingElement: (edge: string) =>
                `${edge} is connected to an element that does not exist.`,
            missingParent: (element: string) =>
                `${element} belongs to a container that does not exist.`,
            circularHierarchy: (element: string) =>
                `${element} is nested inside itself.`,
            missingName: (type: string) => `${type} has no name.`,
            actorInsideBoundary: (actor: string, boundary: string) =>
                `${actor} is inside ${boundary}. Actors are usually outside the system.`,
            incompatible: (
                edge: string,
                source: string,
                target: string,
                expected: string,
            ) => `${edge} from ${source} to ${target}. ${expected}`,
            expected: {
                association: 'An association connects an actor and a use case.',
                useCases: 'Both ends should be use cases.',
                generalization:
                    'Both ends should be actors, or both should be use cases.',
            },
            selfConnection: (edge: string, element: string) =>
                `${edge} connects ${element} to itself.`,
            duplicateConnection: (
                edge: string,
                source: string,
                target: string,
            ) =>
                `${edge} from ${source} to ${target} duplicates an existing connection.`,
        },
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
