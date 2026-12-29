import type { SavePayload } from '@/editor/persistence/saver';
import {
    destroy as destroyDiagram,
    show as showDiagram,
    update as updateDiagram,
} from '@/routes/api/diagrams';
import { update as updateDocument } from '@/routes/api/diagrams/document';
import { destroy, store, update } from '@/routes/api/projects';
import { store as storeDiagram } from '@/routes/api/projects/diagrams';
import { sendRequest } from './client';

export type Project = {
    id: string;
    name: string;
    created_at: string;
    updated_at: string;
};

export type Diagram = {
    id: string;
    project_id: string;
    name: string;
    diagram_type: string;
    schema_version: number;
    version: number;
    created_at: string;
    updated_at: string;
};

export type DiagramWithDocument = Diagram & { document: unknown };

export const createProject = (name: string) =>
    sendRequest<Project>(store(), { name });

export const renameProject = (id: string, name: string) =>
    sendRequest<Project>(update(id), { name });

export const deleteProject = (id: string) => sendRequest<void>(destroy(id));

export const createDiagram = (projectId: string, name: string) =>
    sendRequest<Diagram>(storeDiagram(projectId), { name });

export const renameDiagram = (id: string, name: string) =>
    sendRequest<Diagram>(updateDiagram(id), { name });

export const deleteDiagram = (id: string) =>
    sendRequest<void>(destroyDiagram(id));

export const fetchDiagram = (id: string) =>
    sendRequest<DiagramWithDocument>(showDiagram(id));

export const saveDiagramDocument = (id: string, payload: SavePayload) =>
    sendRequest<Diagram>(updateDocument(id), payload);
