import type { Root, Content, Heading, PhrasingContent } from 'mdast'

/**
 * Extended heading node with stable ID for tracking
 */
export interface HeadingWithId extends Heading {
    data?: {
        id?: string
        [key: string]: unknown
    }
}

/**
 * Represents a section in the document: a heading and all content until the next heading of equal/higher level
 */
export interface Section {
    /** Unique ID for tracking this section */
    id: string
    /** The heading node */
    heading: HeadingWithId
    /** Heading text content */
    text: string
    /** Heading depth (1-6) */
    depth: number
    /** Start index in the flat AST */
    startIndex: number
    /** End index (exclusive) in the flat AST */
    endIndex: number
    /** Content nodes between this heading and the next */
    content: Content[]
}

/**
 * Nested outline node for tree display
 */
export interface OutlineNode {
    /** Unique ID matching the section */
    id: string
    /** Heading text */
    text: string
    /** Heading depth (1-6) */
    depth: number
    /** Child nodes (nested headings) */
    children: OutlineNode[]
    /** Reference to the original section data */
    section: Section
}

/**
 * Position for insert/move operations
 * - 'before': Insert before the target
 * - 'after': Insert after the target (including all children)
 * - 'into': Insert at end of target's children (alias for 'into-end')
 * - 'into-start': Insert as first child of target
 * - 'into-end': Insert as last child of target
 */
export type MovePosition = 'before' | 'after' | 'into' | 'into-start' | 'into-end'

/**
 * Result of parsing markdown into outline structure
 */
export interface OutlineData {
    /** The parsed AST root */
    ast: Root
    /** Flat list of all sections */
    sections: Section[]
    /** Nested tree structure for display */
    tree: OutlineNode[]
}

/**
 * Options for the MarkdownOutline class
 */
export interface MarkdownOutlineOptions {
    /** Minimum heading depth to include (default: 2, ignoring H1) */
    minDepth?: number
    /** Maximum heading depth to include (default: 6) */
    maxDepth?: number
}

/**
 * UI state for outline nodes (separate from AST)
 */
export interface OutlineUIState {
    /** Map of node IDs to their expanded state */
    expanded: Map<string, boolean>
    /** Currently focused node ID */
    focusedId: string | null
    /** Node ID in cut buffer (for cut/paste) */
    cutId: string | null
}

/**
 * Extract text content from phrasing content nodes
 */
export function extractText(children: PhrasingContent[]): string {
    return children
        .map((child) => {
            if (child.type === 'text') return child.value
            if ('children' in child) return extractText(child.children as PhrasingContent[])
            return ''
        })
        .join('')
}

/**
 * Generate a unique ID for a section
 */
export function generateId(): string {
    return `section-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
