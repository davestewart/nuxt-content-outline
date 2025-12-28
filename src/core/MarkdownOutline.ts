import type { Root, Content, Heading } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { toMarkdown } from 'mdast-util-to-markdown'
import { frontmatter } from 'micromark-extension-frontmatter'
import { frontmatterFromMarkdown, frontmatterToMarkdown } from 'mdast-util-frontmatter'
import type {
    Section,
    OutlineNode,
    MovePosition,
    MarkdownOutlineOptions,
    HeadingWithId,
} from './types'
import { extractText, generateUniqueSlug } from './types'

/**
 * Check if a node is a heading
 */
function isHeading(node: Content): node is HeadingWithId {
    return node.type === 'heading'
}

/**
 * MarkdownOutline - Simplified direct AST manipulation
 *
 * Works directly on the flat AST children array using splice operations.
 */
export class MarkdownOutline {
    private ast: Root
    private options: Required<MarkdownOutlineOptions>
    private slugCounts: Map<string, number> = new Map()

    constructor(content: string | Root, options: MarkdownOutlineOptions = {}) {
        this.options = {
            minDepth: options.minDepth ?? 2,
            maxDepth: options.maxDepth ?? 6,
        }
        if (typeof content === 'string') {
            this.ast = fromMarkdown(content, {
                extensions: [frontmatter(['yaml', 'toml'])],
                mdastExtensions: [frontmatterFromMarkdown(['yaml', 'toml'])],
            })
        }
        else {
            this.ast = content
        }
        this.assignHeadingIds()
    }

    /**
     * Update outline from an AST
     */
    updateFromAST(ast: Root): void {
        this.ast = ast
        this.assignHeadingIds()
    }

    /**
     * Assign GitHub-style slug IDs to all headings
     */
    private assignHeadingIds(): void {
        this.slugCounts.clear()
        for (const node of this.ast.children) {
            if (isHeading(node) && node.depth >= this.options.minDepth) {
                const text = extractText(node.children)
                if (!node.data) node.data = {}
                node.data.id = generateUniqueSlug(text, this.slugCounts)
            }
        }
    }



    /**
     * Find the start/end indices for a section.
     * A section = heading + all content until next heading of equal/higher level.
     */
    private findSectionRange(headingIndex: number): { start: number; end: number } {
        const children = this.ast.children
        const heading = children[headingIndex]

        if (!heading || !isHeading(heading)) {
            return { start: headingIndex, end: headingIndex }
        }

        const depth = heading.depth
        let end = children.length

        // Find end: next heading of equal or higher level (lower depth number)
        for (let i = headingIndex + 1; i < children.length; i++) {
            const node = children[i]
            if (node && isHeading(node) && node.depth <= depth) {
                end = i
                break
            }
        }

        return { start: headingIndex, end }
    }

    /**
     * Find heading index by ID
     */
    private findHeadingIndexById(id: string): number {
        return this.ast.children.findIndex(
            (node) => isHeading(node) && node.data?.id === id,
        )
    }

    /**
     * Get all sections (for building outline tree)
     */
    private getSections(): Section[] {
        const sections: Section[] = []
        const children = this.ast.children

        for (let i = 0; i < children.length; i++) {
            const node = children[i]

            if (node && isHeading(node) && node.depth >= this.options.minDepth) {
                const id = node.data!.id!
                const { end } = this.findSectionRange(i)

                // Content is nodes between heading and next heading (any level >= minDepth)
                const content: Content[] = []
                for (let j = i + 1; j < children.length; j++) {
                    const next = children[j]
                    if (next && isHeading(next) && next.depth >= this.options.minDepth) {
                        break
                    }
                    if (next) content.push(next)
                }

                sections.push({
                    id,
                    heading: node,
                    text: extractText(node.children),
                    depth: node.depth,
                    startIndex: i,
                    endIndex: end,
                    content,
                    line: node.position?.start?.line,
                })
            }
        }

        return sections
    }

    /**
     * Build nested tree from flat sections
     */
    private buildTree(sections: Section[]): OutlineNode[] {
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

            while (stack.length > 0 && stack[stack.length - 1]!.depth >= section.depth) {
                stack.pop()
            }

            if (stack.length === 0) {
                root.push(node)
            }
            else {
                stack[stack.length - 1]!.node.children.push(node)
            }

            stack.push({ node, depth: section.depth })
        }

        return root
    }

    // ============ Movement ============

    /**
     * Move a section to a new position relative to a target
     */
    moveSection(id: string, targetId: string, position: MovePosition): boolean {
        if (id === targetId) return false

        const sourceIdx = this.findHeadingIndexById(id)
        const targetIdx = this.findHeadingIndexById(targetId)

        if (sourceIdx === -1 || targetIdx === -1) return false

        const sourceRange = this.findSectionRange(sourceIdx)
        const targetRange = this.findSectionRange(targetIdx)

        // Extract the source section nodes
        const sourceNodes = this.ast.children.splice(
            sourceRange.start,
            sourceRange.end - sourceRange.start,
        )

        // Recalculate target index after splice (it may have shifted)
        let insertIdx = this.findHeadingIndexById(targetId)
        if (insertIdx === -1) return false

        // Adjust insert position based on position type
        if (position === 'after') {
            const newTargetRange = this.findSectionRange(insertIdx)
            insertIdx = newTargetRange.end
        }
        else if (position === 'into' || position === 'into-end') {
            // Insert at end of target's section (becomes last child)
            const newTargetRange = this.findSectionRange(insertIdx)
            insertIdx = newTargetRange.end
            // Also adjust depth to be child of target
            const sourceHeading = sourceNodes[0]
            if (sourceHeading && isHeading(sourceHeading)) {
                const targetHeading = this.ast.children[this.findHeadingIndexById(targetId)]
                if (targetHeading && isHeading(targetHeading)) {
                    sourceHeading.depth = (targetHeading.depth + 1) as 1 | 2 | 3 | 4 | 5 | 6
                }
            }
        }
        else if (position === 'into-start') {
            // Insert after target heading's own content (paragraphs) but before first child heading
            // Skip past non-heading content that belongs to the target heading
            insertIdx = insertIdx + 1
            while (insertIdx < this.ast.children.length) {
                const node = this.ast.children[insertIdx]
                if (node && isHeading(node)) break // Stop at first heading
                insertIdx++
            }
            // Also adjust depth to be child of target
            const sourceHeading = sourceNodes[0]
            if (sourceHeading && isHeading(sourceHeading)) {
                const targetHeading = this.ast.children[this.findHeadingIndexById(targetId)]
                if (targetHeading && isHeading(targetHeading)) {
                    sourceHeading.depth = (targetHeading.depth + 1) as 1 | 2 | 3 | 4 | 5 | 6
                }
            }
        }

        // Insert at new position
        this.ast.children.splice(insertIdx, 0, ...sourceNodes)

        return true
    }

    /**
     * Promote a section (decrease depth)
     */
    promoteSection(id: string): boolean {
        const idx = this.findHeadingIndexById(id)
        if (idx === -1) return false

        const heading = this.ast.children[idx]
        if (!heading || !isHeading(heading)) return false

        if (heading.depth <= this.options.minDepth) return false

        heading.depth = (heading.depth - 1) as 1 | 2 | 3 | 4 | 5 | 6
        return true
    }

    /**
     * Demote a section (increase depth)
     */
    demoteSection(id: string): boolean {
        const idx = this.findHeadingIndexById(id)
        if (idx === -1) return false

        const heading = this.ast.children[idx]
        if (!heading || !isHeading(heading)) return false

        if (heading.depth >= this.options.maxDepth) return false

        heading.depth = (heading.depth + 1) as 1 | 2 | 3 | 4 | 5 | 6
        return true
    }

    /**
     * Promote a section and all its descendants (decrease depth)
     */
    promoteSectionTree(id: string): boolean {
        const idx = this.findHeadingIndexById(id)
        if (idx === -1) return false

        const heading = this.ast.children[idx]
        if (!heading || !isHeading(heading)) return false

        // Check availability
        if (heading.depth <= this.options.minDepth) return false

        // Get recursion range
        const range = this.findSectionRange(idx)

        // Apply
        // We only touch headings in the range. 
        // range.end is exclusive, so we loop while i < range.end
        for (let i = range.start; i < range.end; i++) {
            const node = this.ast.children[i]
            if (node && isHeading(node)) {
                // Ensure we don't go below 1 (though minDepth check on root should prevent this generally, 
                // deeper nodes are fine)
                if (node.depth > 1) {
                    node.depth = (node.depth - 1) as 1 | 2 | 3 | 4 | 5 | 6
                }
            }
        }
        return true
    }

    /**
     * Demote a section and all its descendants (increase depth)
     */
    demoteSectionTree(id: string): boolean {
        const idx = this.findHeadingIndexById(id)
        if (idx === -1) return false

        const heading = this.ast.children[idx]
        if (!heading || !isHeading(heading)) return false

        // Check availability - check if ANY node in tree would exceed maxDepth
        const range = this.findSectionRange(idx)
        for (let i = range.start; i < range.end; i++) {
            const node = this.ast.children[i]
            if (node && isHeading(node)) {
                if (node.depth >= this.options.maxDepth) return false
            }
        }

        // Apply
        for (let i = range.start; i < range.end; i++) {
            const node = this.ast.children[i]
            if (node && isHeading(node)) {
                node.depth = (node.depth + 1) as 1 | 2 | 3 | 4 | 5 | 6
            }
        }
        return true
    }

    // ============ CRUD ============

    /**
     * Insert a new section
     */
    insertSection(
        targetId: string,
        position: MovePosition,
        headingText: string,
        content?: string,
    ): string | null {
        const targetIdx = this.findHeadingIndexById(targetId)
        if (targetIdx === -1) return null

        const targetHeading = this.ast.children[targetIdx]
        if (!targetHeading || !isHeading(targetHeading)) return null

        // Temporary ID placeholder - will be overwritten by assignHeadingIds
        const tempId = 'temp-id'
        const depth = position === 'into' ? targetHeading.depth + 1 : targetHeading.depth

        const heading: HeadingWithId = {
            type: 'heading',
            depth: depth as 1 | 2 | 3 | 4 | 5 | 6,
            children: [{ type: 'text', value: headingText }],
            data: { id: tempId },
        }

        const nodesToInsert: Content[] = [heading]
        if (content) {
            nodesToInsert.push(...fromMarkdown(content).children)
        }

        let insertIdx: number
        if (position === 'before') {
            insertIdx = targetIdx
        }
        else if (position === 'after') {
            const range = this.findSectionRange(targetIdx)
            insertIdx = range.end
        }
        else {
            // 'into' - insert after target heading
            insertIdx = targetIdx + 1
        }

        this.ast.children.splice(insertIdx, 0, ...nodesToInsert)

        // Re-assign IDs to ensure determinism and get the real new ID
        this.assignHeadingIds()

        // Find the node we just inserted to return its new correct ID
        // Since we know the insertion index, we can look it up, 
        // OR we can rely on the fact that assignHeadingIds updates references.
        return heading.data?.id ?? null
    }

    /**
     * Delete a section
     */
    deleteSection(id: string): boolean {
        const idx = this.findHeadingIndexById(id)
        if (idx === -1) return false

        const range = this.findSectionRange(idx)
        this.ast.children.splice(range.start, range.end - range.start)

        return true
    }

    /**
     * Update heading text
     */
    updateHeading(id: string, text: string, depth?: number): boolean {
        const idx = this.findHeadingIndexById(id)
        if (idx === -1) return false

        const heading = this.ast.children[idx]
        if (!heading || !isHeading(heading)) return false

        heading.children = [{ type: 'text', value: text }]

        if (depth !== undefined) {
            if (depth < this.options.minDepth || depth > this.options.maxDepth) {
                return false
            }
            heading.depth = depth as 1 | 2 | 3 | 4 | 5 | 6
        }

        return true
    }

    // ============ Queries ============

    getSection(id: string): Section | null {
        return this.getSections().find((s) => s.id === id) ?? null
    }

    getOutline(): OutlineNode[] {
        return this.buildTree(this.getSections())
    }

    getNode(id: string): OutlineNode | null {
        const findNode = (nodes: OutlineNode[]): OutlineNode | null => {
            for (const node of nodes) {
                if (node.id === id) return node
                const found = findNode(node.children)
                if (found) return found
            }
            return null
        }
        return findNode(this.getOutline())
    }

    findSection(predicate: (section: Section) => boolean): Section | null {
        return this.getSections().find(predicate) ?? null
    }

    findSections(predicate: (section: Section) => boolean): Section[] {
        return this.getSections().filter(predicate)
    }

    // ============ Sync ============

    updateFromMarkdown(markdown: string): void {
        this.ast = fromMarkdown(markdown, {
            extensions: [frontmatter(['yaml', 'toml'])],
            mdastExtensions: [frontmatterFromMarkdown(['yaml', 'toml'])],
        })
        this.assignHeadingIds()
    }

    // ============ Export ============

    toMarkdown(): string {
        return toMarkdown(this.ast, {
            extensions: [frontmatterToMarkdown(['yaml', 'toml'])],
        })
    }

    toAST(): Root {
        return this.ast
    }
}
