import { CircleX, Info, TriangleAlert } from '@lucide/vue';
import type { Component } from 'vue';
import type { Severity } from './validate-diagram';

/** Svaka severity ima svoj oblik ikone, da značenje ne nosi samo boja. */
export const SEVERITY_ICON: Record<Severity, Component> = {
    error: CircleX,
    warning: TriangleAlert,
    info: Info,
};
