import type { Root, Content, Heading } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import type { Section, OutlineNode, HeadingWithId } from './types'
import { extractText, generateId } from './types'

/**
 * Check if a node is a heading
 */
export function isHeading(node: Content): node is HeadingWithId {
    return node.type === 'heading'
}

/**
 * Get or create an ID for a heading node
 */
export function getHeadingId(heading: HeadingWithId): string {
    if (!heading.data) heading.data = {}
    if (!heading.data.id) heading.data.id = generateId()
    return heading.data.id
}

/**
 * Find all sections in a flat AST.
 * A section = heading + content until next heading (of any tracked level).
 * The section boundaries track where this section ends in the tree,
 * but content only includes non-heading nodes between this heading and the next.
 */
export function findSections(ast: Root, minDepth = 2): Section[] {
    const sections: Section[] = []
    const children = ast.children

    for (let i = 0; i < children.length; i++) {
        const node = children[i]

        if (isHeading(node) && node.depth >= minDepth) {
            const id = getHeadingId(node)
            const depth = node.depth

            // Find the end boundary: next heading of equal or higher level (for tree structure)
            let endIndex = children.length
            for (let j = i + 1; j < children.length; j++) {
                const next = children[j]
                if (isHeading(next) && next.depth <= depth) {
                    endIndex = j
                    break
                }
            }

            // Collect content: only non-heading nodes until the NEXT heading (any level >= minDepth)
            // This prevents child headings from being included in content
            const content: Content[] = []
            for (let j = i + 1; j < children.length; j++) {
                const next = children[j]
                if (isHeading(next) && next.depth >= minDepth) {
                    break // Stop at any tracked heading
                }
                content.push(next)
            }

            sections.push({
                id,
                heading: node,
                text: extractText(node.children),
                depth,
                startIndex: i,
                endIndex,
                content,
            })
        }
    }

    return sections
}

/**
 * Build a nested tree structure from flat sections list.
 * Uses a stack-based approach to maintain parent hierarchy.
 */
export function buildOutlineTree(sections: Section[]): OutlineNode[] {
    const root: OutlineNode[] = []
    const stack: { node: OutlineNode; depth: number }[] = []

    for (const section of sections) {
        const node: OutlineNode = {
            id: section.id,
            text: section.text,
            depth: section.depth,
            children: [],
            section,
        }

        // Pop stack until we find a parent (lower depth number = higher level)
        while (stack.length > 0 && stack[stack.length - 1]!.depth >= section.depth) {
            stack.pop()
        }

        if (stack.length === 0) {
            // No parent, add to root
            root.push(node)
        }
        else {
            // Add as child of current parent
            stack[stack.length - 1]!.node.children.push(node)
        }

        // Push this node onto stack as potential parent
        stack.push({ node, depth: section.depth })
    }

    return root
}

/**
 * Flatten an outline tree back to ordered sections
 */
export function flattenTree(tree: OutlineNode[]): Section[] {
    const result: Section[] = []

    function visit(nodes: OutlineNode[]) {
        for (const node of nodes) {
            result.push(node.section)
            visit(node.children)
        }
    }

    visit(tree)
    return result
}

/**
 * Find a node by ID in the tree
 */
export function findNodeById(tree: OutlineNode[], id: string): OutlineNode | null {
    for (const node of tree) {
        if (node.id === id) return node
        const found = findNodeById(node.children, id)
        if (found) return found
    }
    return null
}

/**
 * Find the parent of a node by ID
 */
export function findParentOfNode(
    tree: OutlineNode[],
    id: string,
    parent: OutlineNode | null = null,
): { parent: OutlineNode | null; index: number } | null {
    for (let i = 0; i < tree.length; i++) {
        const node = tree[i]!
        if (node.id === id) {
            return { parent, index: i }
        }
        const found = findParentOfNode(node.children, id, node)
        if (found) return found
    }
    return null
}

/**
 * Remove a node from the tree by ID
 */
export function removeNodeById(tree: OutlineNode[], id: string): OutlineNode | null {
    for (let i = 0; i < tree.length; i++) {
        const node = tree[i]!
        if (node.id === id) {
            return tree.splice(i, 1)[0] ?? null
        }
        const removed = removeNodeById(node.children, id)
        if (removed) return removed
    }
    return null
}

/**
 * Get the sibling list that contains a node
 */
export function getSiblingList(tree: OutlineNode[], id: string): OutlineNode[] | null {
    for (const node of tree) {
        if (node.id === id) return tree
        const found = getSiblingList(node.children, id)
        if (found) return found
    }
    return null
}

/**
 * Rebuild AST children from the outline tree.
 * Important: We need to track content that appears before any tracked sections (H1, frontmatter, etc.)
 * This is stored separately and prepended to the output.
 */
export function rebuildAstChildren(tree: OutlineNode[], originalAst: Root, minDepth = 2): Content[] {
    const sections = flattenTree(tree)
    const children: Content[] = []

    // First, find all content that appears before any heading of minDepth or greater
    // This includes H1 (document title), frontmatter, and intro paragraphs
    let preSectionEndIndex = 0
    for (let i = 0; i < originalAst.children.length; i++) {
        const node = originalAst.children[i]
        if (isHeading(node) && node.depth >= minDepth) {
            preSectionEndIndex = i
            break
        }
        preSectionEndIndex = i + 1
    }

    // Add pre-section content (H1, intro, etc.)
    for (let i = 0; i < preSectionEndIndex; i++) {
        const node = originalAst.children[i]
        if (node) children.push(node)
    }

    // Add sections in tree order (each section has its own heading + content)
    for (const section of sections) {
        // Create new heading node with updated depth
        const heading: Heading = {
            type: 'heading',
            depth: section.depth as 1 | 2 | 3 | 4 | 5 | 6,
            children: section.heading.children,
        }
        // Preserve any data (like hProperties)
        if (section.heading.data) {
            heading.data = section.heading.data
        }
        children.push(heading)
        children.push(...section.content)
    }

    return children
}
