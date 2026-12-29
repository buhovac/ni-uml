/**
 * Tekstovi aplikacije izvan editora (editor ima svoje u editor/i18n). Novi
 * jezik = novi fajl istog oblika (`Messages`) i izbor u index.ts.
 */
export const en = {
    app: {
        name: 'ni-uml',
    },
    nav: {
        main: 'Main',
        projects: 'Projects',
        settings: 'Settings',
        skipToContent: 'Skip to main content',
    },
    list: {
        rename: 'Rename',
        renameItem: (name: string) => `Rename ${name}`,
        delete: 'Delete',
        deleteItem: (name: string) => `Delete ${name}`,
        deleteTitle: (name: string) => `Delete “${name}”?`,
        cancel: 'Cancel',
        save: 'Save',
        lastModified: 'Last modified',
        created: (name: string) => `${name} created.`,
        renamed: (name: string) => `Renamed to ${name}.`,
        deleted: (name: string) => `${name} deleted.`,
    },
    projects: {
        title: 'Projects',
        newName: 'New project name',
        create: 'Create project',
        name: 'Project name',
        renameTitle: 'Rename project',
        deleteDescription:
            'The project and all its diagrams will no longer be available.',
        empty: 'You have no projects yet. Enter a name above to create the first one.',
        notFound: 'This project no longer exists. Reload the page.',
    },
    diagrams: {
        title: 'Diagrams',
        newName: 'New diagram name',
        create: 'Create diagram',
        name: 'Diagram name',
        renameTitle: 'Rename diagram',
        deleteDescription: 'The diagram will no longer be available.',
        empty: 'This project has no diagrams yet. Enter a name above to create the first one.',
        notFound: 'This project or diagram no longer exists. Reload the page.',
        types: {
            'uml-use-case': 'Use case diagram',
        } as Record<string, string>,
    },
    requestErrors: {
        unauthenticated:
            'You are no longer logged in. Reload the page and log in again.',
        forbidden: 'You are not allowed to do this.',
        notFound: 'This item no longer exists. Reload the page.',
        sessionExpired: 'Your session has expired. Reload the page.',
        conflict: 'This item was changed elsewhere. Reload the page.',
        tooLarge: 'The document is too large to save.',
        validation: 'Some of the data is not valid.',
        network:
            'The server could not be reached. Check your connection and try again.',
        server: 'Something went wrong on the server. Try again.',
    },
    errorPage: {
        forbiddenTitle: 'Access denied',
        forbiddenText: 'You do not have access to this page.',
        notFoundTitle: 'Page not found',
        notFoundText:
            'This page does not exist, or you do not have access to it.',
        backToProjects: 'Go to projects',
    },
};
