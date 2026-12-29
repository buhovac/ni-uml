/**
 * Deklarativne definicije koje DIJELE editor (Vue Flow komponente)
 * i SVG export renderer. Nijedan renderer ne smije sam odlučivati
 * o dimenzijama, bojama ili anchorima (vidi ADR-0003).
 */
import type {
  ConnectionStyle,
  ConnectionType,
  ElementStyle,
  ElementType,
  Size,
  Vec2,
} from './document'

export interface AnchorDefinition {
  id: string
  /** Relativno 0..1 unutar bounding boxa elementa. */
  position: Vec2
}

export interface FontDefinition {
  family: string
  size: number
  weight?: number
  /** Množitelj fontSize → visina reda (deterministički, ne CSS default). */
  lineHeightFactor: number
}

/**
 * Opis jednog uredivog svojstva. Properties panel i inline editor se
 * GENERIRAJU iz ovoga — komponente ne znaju ništa o pojedinim tipovima.
 */
export interface PropertyDefinition {
  /** Element: ključ u `element.data`. Veza: 'type' ili 'label' (prva labela). */
  key: string
  label: string
  /** 'connection-type' = izbor između svih veza iz registryja. */
  control: 'text' | 'multiline' | 'connection-type'
  /** Mora odgovarati maxLength u JSON shemi (provjerava unit test). */
  maxLength?: number
  /** Prazna vrijednost uklanja polje iz `data` umjesto da spremi ''. */
  optional?: boolean
  /** Prazna vrijednost prikazuje upozorenje (ne blokira spremanje). */
  warnIfEmpty?: boolean
  /** Svojstvo koje se uređuje dvoklikom na čvor (najviše jedno po tipu). */
  inlineEdit?: boolean
}

export interface NodeDefinition {
  type: ElementType
  label: string
  defaultSize: Size
  defaultStyle: ElementStyle
  anchors: AnchorDefinition[]
  isContainer?: boolean
  /** Padding za text wrapping — koristi ga i editor i exporter. */
  textPadding: { x: number; y: number }
  /** Donja granica za resize UI (P3c) — nedefinirano znači tip nema resize (npr. uml.actor). */
  minSize?: Size
  properties: PropertyDefinition[]
}

export interface EdgeDefinition {
  type: ConnectionType
  label: string
  defaultStyle: ConnectionStyle
  /** Automatska UML labela (npr. '<<include>>'), ako postoji. */
  umlLabel?: string
  properties: PropertyDefinition[]
}

export interface DiagramTypeRegistry {
  id: string
  nodes: Record<string, NodeDefinition>
  edges: Record<string, EdgeDefinition>
}
