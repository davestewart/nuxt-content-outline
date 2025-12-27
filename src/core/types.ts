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
    /** Line number (1-indexed) in the source markdown where heading starts */
    line?: number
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
 * Convert text to a GitHub-style slug
 * Examples: "Hello World" -> "hello-world", "API Response" -> "api-response"
 */
export function slugify(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '') // Remove non-word chars (except spaces and hyphens)
        .replace(/\s+/g, '-') // Replace spaces with hyphens
        .replace(/-+/g, '-') // Replace multiple hyphens with single
        .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
}

/**
 * Generate a unique slug for a heading, handling duplicates GitHub-style
 * Uses the slugCounts map to track occurrences and append -1, -2, etc.
 */
export function generateUniqueSlug(text: string, slugCounts: Map<string, number>): string {
    const baseSlug = slugify(text)
    const count = slugCounts.get(baseSlug) ?? 0
    slugCounts.set(baseSlug, count + 1)

    if (count === 0) {
        return baseSlug
    }
    return `${baseSlug}-${count}`
}

/**
 * Types of actions that can be performed on the outline
 */
export type OutlineActionType = 'select' | 'move' | 'promote' | 'demote' | 'delete' | 'create'

/**
 * Unified event structure for outline actions
 */
export interface OutlineActionEvent {
    /** The type of action performed via UI/Keyboard */
    type: OutlineActionType
    /** The ID of the node affected */
    id: string
    /** The node text (snapshot at time of action) */
    text: string
    /** The node depth (snapshot at time of action) */
    depth: number
    /** Optional line number for scrolling (present for select) */
    line?: number
    /** Optional previous ID (for moves) */
    targetId?: string
    /** Optional position (for moves) */
    position?: MovePosition
}



