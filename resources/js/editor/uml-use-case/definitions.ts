/**
 * UML Use Case plugin — jedina lokacija na kojoj su definirane
 * dimenzije, stilovi, anchori i geometrijske konstante elemenata.
 * Vue komponente i SVG exporter čitaju ISTE vrijednosti odavde.
 */
import { t } from '../i18n'
import type {
  DiagramTypeRegistry,
  NodeDefinition,
  EdgeDefinition,
  FontDefinition,
  PropertyDefinition,
} from '../types/definitions'

export const UML_FONT: FontDefinition = {
  family: 'Inter, system-ui, sans-serif',
  size: 14,
  weight: 400,
  lineHeightFactor: 1.3,
}

export const STANDARD_ANCHORS = [
  { id: 'top', position: { x: 0.5, y: 0 } },
  { id: 'right', position: { x: 1, y: 0.5 } },
  { id: 'bottom', position: { x: 0.5, y: 1 } },
  { id: 'left', position: { x: 0, y: 0.5 } },
]

/**
 * Geometrija actor stick-figure — omjeri unutar bounding boxa.
 * ISTI za Vue komponentu i SVG exporter (zamka 37.11).
 */
export const ACTOR_GEOMETRY = {
  headRadiusRatio: 0.16, // r = ratio * width
  headCenterY: 0.14, // udio visine figure (ne cijelog boxa)
  shoulderY: 0.32,
  armSpanRatio: 0.8, // udio širine
  hipY: 0.62,
  figureHeightRatio: 0.78, // ostatak visine je rezerviran za labelu
} as const

/** Labele na vezama — ISTE vrijednosti za UmlEdge.vue i SVG exporter. */
export const CONNECTION_LABEL = {
  fontSize: UML_FONT.size - 1,
  /** Pomak osnovne linije teksta od linije veze. */
  offsetY: -6,
} as const

/** Prikaz stereotipa — ista notacija kao umlLabel ('<<include>>'). */
export const formatStereotype = (stereotype: string): string =>
  `<<${stereotype}>>`

const nameProperty: PropertyDefinition = {
  key: 'label',
  label: t.properties.name,
  control: 'text',
  maxLength: 300,
  warnIfEmpty: true,
  inlineEdit: true,
}

const connectionProperties: PropertyDefinition[] = [
  { key: 'type', label: t.properties.connectionType, control: 'connection-type' },
  {
    key: 'label',
    label: t.properties.connectionLabel,
    control: 'text',
    maxLength: 200,
    optional: true,
  },
]

const actor: NodeDefinition = {
  type: 'uml.actor',
  label: t.nodes.actor,
  defaultSize: { width: 70, height: 110 },
  defaultStyle: {
    fill: 'none',
    stroke: '#222222',
    strokeWidth: 2,
    fontSize: UML_FONT.size,
    textAlign: 'center',
  },
  anchors: STANDARD_ANCHORS,
  textPadding: { x: 2, y: 2 },
  properties: [
    nameProperty,
    {
      key: 'stereotype',
      label: t.properties.stereotype,
      control: 'text',
      maxLength: 100,
      optional: true,
    },
  ],
}

const useCase: NodeDefinition = {
  type: 'uml.use-case',
  label: t.nodes.useCase,
  defaultSize: { width: 170, height: 80 },
  defaultStyle: {
    fill: '#ffffff',
    stroke: '#222222',
    strokeWidth: 2,
    fontSize: UML_FONT.size,
    textAlign: 'center',
  },
  anchors: STANDARD_ANCHORS,
  // Elipsa "jede" kutove — veći padding da tekst ostane unutar oblika.
  textPadding: { x: 24, y: 14 },
  minSize: { width: 80, height: 50 },
  properties: [nameProperty],
}

const systemBoundary: NodeDefinition = {
  type: 'uml.system-boundary',
  label: t.nodes.systemBoundary,
  defaultSize: { width: 420, height: 320 },
  defaultStyle: {
    fill: '#fafafa',
    stroke: '#222222',
    strokeWidth: 1.5,
    fontSize: UML_FONT.size + 1,
    textAlign: 'center',
  },
  anchors: STANDARD_ANCHORS,
  isContainer: true,
  textPadding: { x: 12, y: 10 },
  minSize: { width: 120, height: 100 },
  properties: [nameProperty],
}

const note: NodeDefinition = {
  type: 'uml.note',
  label: t.nodes.note,
  defaultSize: { width: 170, height: 100 },
  defaultStyle: {
    fill: '#fffbe6',
    stroke: '#b8a94a',
    strokeWidth: 1.5,
    fontSize: UML_FONT.size - 1,
    textAlign: 'left',
  },
  anchors: STANDARD_ANCHORS,
  textPadding: { x: 12, y: 12 },
  minSize: { width: 60, height: 50 },
  properties: [
    {
      key: 'text',
      label: t.properties.text,
      control: 'multiline',
      maxLength: 4000,
      inlineEdit: true,
    },
  ],
}

const association: EdgeDefinition = {
  type: 'uml.association',
  label: t.edges.association,
  defaultStyle: { stroke: '#222222', strokeWidth: 2, arrowEnd: 'none' },
  properties: connectionProperties,
}

const include: EdgeDefinition = {
  type: 'uml.include',
  label: t.edges.include,
  defaultStyle: {
    stroke: '#222222',
    strokeWidth: 2,
    dash: [6, 4],
    arrowEnd: 'open',
  },
  umlLabel: '<<include>>',
  properties: connectionProperties,
}

const extend: EdgeDefinition = {
  type: 'uml.extend',
  label: t.edges.extend,
  defaultStyle: {
    stroke: '#222222',
    strokeWidth: 2,
    dash: [6, 4],
    arrowEnd: 'open',
  },
  umlLabel: '<<extend>>',
  properties: connectionProperties,
}

const generalization: EdgeDefinition = {
  type: 'uml.generalization',
  label: t.edges.generalization,
  defaultStyle: {
    stroke: '#222222',
    strokeWidth: 2,
    arrowEnd: 'triangle-hollow',
  },
  properties: connectionProperties,
}

export const umlUseCaseRegistry: DiagramTypeRegistry = {
  id: 'uml-use-case',
  nodes: {
    'uml.actor': actor,
    'uml.use-case': useCase,
    'uml.system-boundary': systemBoundary,
    'uml.note': note,
  },
  edges: {
    'uml.association': association,
    'uml.include': include,
    'uml.extend': extend,
    'uml.generalization': generalization,
  },
}
