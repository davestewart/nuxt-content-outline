import type { Root, Heading } from 'mdast'
import type { Plugin } from 'unified'
import { visit } from 'unist-util-visit'
import { generateId } from '../core/types'

export interface SectionIdsOptions {
    /** Prefix for generated IDs */
    prefix?: string
    /** Minimum heading depth to process (default: 1) */
    minDepth?: number
    /** Maximum heading depth to process (default: 6) */
    maxDepth?: number
}

/**
 * Remark plugin to add stable IDs to heading nodes.
 * IDs are stored in `node.data.id` for tracking during manipulation.
 */
const remarkSectionIds: Plugin<[SectionIdsOptions?], Root> = (options = {}) => {
    const { prefix = 'section', minDepth = 1, maxDepth = 6 } = options

    return (tree: Root) => {
        visit(tree, 'heading', (node: Heading) => {
            if (node.depth < minDepth || node.depth > maxDepth) return

            // Initialize data object if needed
            if (!node.data) {
                node.data = {}
            }

            // Only add ID if not already present
            if (!node.data.id) {
                node.data.id = `${prefix}-${generateId()}`
            }
        })
    }
}

export default remarkSectionIds
