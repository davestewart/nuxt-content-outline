import { ref, computed, watch, type Ref } from 'vue'
import type { Root } from 'mdast'
import { MarkdownOutline } from '../../core/MarkdownOutline'
import type { OutlineNode, Section, MovePosition, OutlineUIState } from '../../core/types'

export interface UseEditorOutlineOptions {
    /** Minimum heading depth (default: 2, ignores H1) */
    minDepth?: number
    /** Maximum heading depth (default: 6) */
    maxDepth?: number
    /** Debounce delay for external updates in ms (default: 300) */
    debounceMs?: number
    /** Callback when outline changes the markdown */
    onUpdate?: (markdown: string) => void
    /** Callback to scroll editor to a heading (line is 1-indexed) */
    onScrollTo?: (sectionId: string, headingText: string, line?: number) => void
    /** Callback when a section is selected (click or Enter) */
    onSelect?: (sectionId: string, section: Section) => void
    /** Callback when a section is moved */
    onMove?: (sectionId: string, markdown: string) => void
    /** Callback when a section is deleted */
    onDelete?: (sectionId: string, markdown: string) => void
    /** Callback when a section is promoted/demoted */
    onDepthChange?: (sectionId: string, newDepth: number, markdown: string) => void
}

/**
 * Composable for managing EditorOutline state and interactions
 */
export function useEditorOutline(
    markdown: Ref<string | Root>,
    options: UseEditorOutlineOptions = {},
) {
    const {
        minDepth = 2,
        maxDepth = 6,
        debounceMs = 300,
        onUpdate,
        onScrollTo,
        onSelect,
        onMove,
        onDelete,
        onDepthChange,
    } = options

    // Core outline instance
    let outline: MarkdownOutline | null = null

    // Reactive tree state
    const tree = ref<OutlineNode[]>([])

    // UI state (separate from AST)
    const uiState = ref<OutlineUIState>({
        expanded: new Map<string, boolean>(),
        focusedId: null,
        cutId: null,
    })

    // Debounce timer for external updates
    let updateTimer: ReturnType<typeof setTimeout> | null = null

    /**
     * Initialize or rebuild outline from markdown
     */
    function initialize() {
        outline = new MarkdownOutline(markdown.value, { minDepth, maxDepth })
        tree.value = outline.getOutline()

        // Initialize all nodes as expanded
        initializeExpandedState(tree.value)
    }

    /**
     * Set all nodes to expanded by default
     */
    function initializeExpandedState(nodes: OutlineNode[]) {
        for (const node of nodes) {
            if (!uiState.value.expanded.has(node.id)) {
                uiState.value.expanded.set(node.id, true)
            }
            initializeExpandedState(node.children)
        }
    }

    /**
     * Emit updated markdown
     */
    function emitUpdate() {
        if (!outline) return
        const newMarkdown = outline.toMarkdown()
        onUpdate?.(newMarkdown)
    }

    /**
     * Sync tree state from outline
     */
    function syncTree() {
        if (!outline) return
        tree.value = outline.getOutline()
        initializeExpandedState(tree.value)
    }

    // ============ Movement ============

    function moveSection(id: string, targetId: string, position: MovePosition): boolean {
        if (!outline) return false
        const result = outline.moveSection(id, targetId, position)
        if (result) {
            syncTree()
            emitUpdate()
            onMove?.(id, outline.toMarkdown())
        }
        return result
    }

    function promoteSection(id: string): boolean {
        if (!outline) return false
        const result = outline.promoteSection(id)
        if (result) {
            syncTree()
            emitUpdate()
            const node = outline.getNode(id)
            if (node) {
                onDepthChange?.(id, node.depth, outline.toMarkdown())
            }
        }
        return result
    }

    function demoteSection(id: string): boolean {
        if (!outline) return false
        const result = outline.demoteSection(id)
        if (result) {
            syncTree()
            emitUpdate()
            const node = outline.getNode(id)
            if (node) {
                onDepthChange?.(id, node.depth, outline.toMarkdown())
            }
        }
        return result
    }

    /**
     * Select a node (triggers onSelect callback - for click/Enter only)
     */
    function selectNode(id: string): void {
        if (!outline) return
        setFocus(id)
        const section = outline.getSection(id)
        if (section) {
            onSelect?.(id, section)
            onScrollTo?.(id, section.text, section.line)
        }
    }

    /**
     * Find the sibling list and index for a node by its ID
     */
    function findNodeContext(nodes: OutlineNode[], id: string, parent: OutlineNode | null = null): {
        siblings: OutlineNode[]
        index: number
        parent: OutlineNode | null
    } | null {
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i]
            if (node?.id === id) {
                return { siblings: nodes, index: i, parent }
            }
            if (node?.children) {
                const found = findNodeContext(node.children, id, node)
                if (found) return found
            }
        }
        return null
    }

    /**
     * Move focused node up among its siblings, or to previous parent if at first position
     */
    function moveFocusedUp(): boolean {
        const focusedId = uiState.value.focusedId
        if (!focusedId || !outline) return false

        const context = findNodeContext(tree.value, focusedId)
        if (!context) return false

        if (context.index > 0) {
            // Has previous sibling - move before it
            const prevSibling = context.siblings[context.index - 1]
            if (!prevSibling) return false
            return moveSection(focusedId, prevSibling.id, 'before')
        }

        // At first position - try to move to parent's previous sibling
        if (context.parent) {
            const parentContext = findNodeContext(tree.value, context.parent.id)
            if (parentContext && parentContext.index > 0) {
                const parentPrevSibling = parentContext.siblings[parentContext.index - 1]
                if (parentPrevSibling) {
                    // Move to become last child of parent's previous sibling
                    return moveSection(focusedId, parentPrevSibling.id, 'into-end')
                }
            }
            // Move before parent (become sibling instead of child)
            return moveSection(focusedId, context.parent.id, 'before')
        }

        return false
    }

    /**
     * Move focused node down among its siblings, or to next parent if at last position
     */
    function moveFocusedDown(): boolean {
        const focusedId = uiState.value.focusedId
        if (!focusedId || !outline) return false

        const context = findNodeContext(tree.value, focusedId)
        if (!context) return false

        if (context.index < context.siblings.length - 1) {
            // Has next sibling - move after it
            const nextSibling = context.siblings[context.index + 1]
            if (!nextSibling) return false
            return moveSection(focusedId, nextSibling.id, 'after')
        }

        // At last position - try to move to parent's next sibling
        if (context.parent) {
            const parentContext = findNodeContext(tree.value, context.parent.id)
            if (parentContext && parentContext.index < parentContext.siblings.length - 1) {
                const parentNextSibling = parentContext.siblings[parentContext.index + 1]
                if (parentNextSibling) {
                    // Move to become first child of parent's next sibling
                    return moveSection(focusedId, parentNextSibling.id, 'into-start')
                }
            }
            // Move after parent (become sibling instead of child)
            return moveSection(focusedId, context.parent.id, 'after')
        }

        return false
    }

    // ============ CRUD ============

    function insertSection(
        targetId: string,
        position: MovePosition,
        headingText: string,
        content?: string,
    ): string | null {
        if (!outline) return null
        const id = outline.insertSection(targetId, position, headingText, content)
        if (id) {
            syncTree()
            emitUpdate()
        }
        return id
    }

    function deleteSection(id: string): boolean {
        if (!outline) return false

        // If deleting focused node, move focus to next or previous
        if (uiState.value.focusedId === id) {
            const flatNodes = flattenNodes(tree.value)
            const currentIndex = flatNodes.findIndex((n) => n.id === id)
            const prevNode = flatNodes[currentIndex - 1]
            const nextNode = flatNodes[1]
            if (currentIndex > 0 && prevNode) {
                uiState.value.focusedId = prevNode.id
            }
            else if (flatNodes.length > 1 && nextNode) {
                uiState.value.focusedId = nextNode.id
            }
            else {
                uiState.value.focusedId = null
            }
        }

        const result = outline.deleteSection(id)
        if (result) {
            syncTree()
            emitUpdate()
            onDelete?.(id, outline.toMarkdown())
        }
        return result
    }

    function updateHeading(id: string, text: string, depth?: number): boolean {
        if (!outline) return false
        const result = outline.updateHeading(id, text, depth)
        if (result) {
            syncTree()
            emitUpdate()
        }
        return result
    }

    // ============ Queries ============

    function getSection(id: string): Section | null {
        return outline?.getSection(id) ?? null
    }

    function getNode(id: string): OutlineNode | null {
        return outline?.getNode(id) ?? null
    }

    // ============ UI State ============

    function setFocus(id: string | null) {
        uiState.value.focusedId = id
    }

    function focusNext() {
        const flatNodes = flattenNodes(tree.value)
        if (flatNodes.length === 0) return

        const firstNode = flatNodes[0]
        if (!uiState.value.focusedId) {
            if (firstNode) uiState.value.focusedId = firstNode.id
            return
        }

        const currentIndex = flatNodes.findIndex((n) => n.id === uiState.value.focusedId)
        const nextNode = flatNodes[currentIndex + 1]
        if (currentIndex < flatNodes.length - 1 && nextNode) {
            uiState.value.focusedId = nextNode.id
        }
    }

    function focusPrev() {
        const flatNodes = flattenNodes(tree.value)
        if (flatNodes.length === 0) return

        const lastNode = flatNodes[flatNodes.length - 1]
        if (!uiState.value.focusedId) {
            if (lastNode) uiState.value.focusedId = lastNode.id
            return
        }

        const currentIndex = flatNodes.findIndex((n) => n.id === uiState.value.focusedId)
        const prevNode = flatNodes[currentIndex - 1]
        if (currentIndex > 0 && prevNode) {
            uiState.value.focusedId = prevNode.id
        }
    }

    function toggleExpanded(id: string) {
        const current = uiState.value.expanded.get(id) ?? true
        uiState.value.expanded.set(id, !current)
    }

    function isExpanded(id: string): boolean {
        return uiState.value.expanded.get(id) ?? true
    }

    function expandNode(id: string) {
        uiState.value.expanded.set(id, true)
    }

    function collapseNode(id: string) {
        uiState.value.expanded.set(id, false)
    }

    // ============ Cut/Paste ============

    function cutNode(id: string) {
        uiState.value.cutId = id
    }

    function cancelCut() {
        uiState.value.cutId = null
    }

    function pasteNode(targetId: string): boolean {
        const cutId = uiState.value.cutId
        if (!cutId || !outline) return false

        // Get depths to determine position
        const cutNode = outline.getNode(cutId)
        const targetNode = outline.getNode(targetId)
        if (!cutNode || !targetNode) return false

        let position: MovePosition
        if (cutNode.depth === targetNode.depth) {
            // Same depth: insert before target
            position = 'before'
        }
        else if (cutNode.depth > targetNode.depth) {
            // Source is deeper (e.g. H3 pasted on H2): becomes first child
            position = 'into-start'
        }
        else {
            // Source is shallower: insert before (will adjust depth on insert)
            position = 'before'
        }

        const result = moveSection(cutId, targetId, position)
        if (result) {
            uiState.value.cutId = null
        }
        return result
    }

    // ============ Scroll Integration ============

    function scrollToSection(id: string) {
        const section = outline?.getSection(id)
        if (section) {
            onScrollTo?.(id, section.text)
        }
    }

    // ============ Helpers ============

    function flattenNodes(nodes: OutlineNode[]): OutlineNode[] {
        const result: OutlineNode[] = []
        for (const node of nodes) {
            result.push(node)
            if (isExpanded(node.id)) {
                result.push(...flattenNodes(node.children))
            }
        }
        return result
    }

    // ============ Keyboard Handling ============

    function handleKeyDown(event: KeyboardEvent): boolean {
        const focusedId = uiState.value.focusedId
        const isMeta = event.metaKey || event.ctrlKey

        // Navigation
        if (event.key === 'ArrowDown' && !isMeta) {
            event.preventDefault()
            focusNext()
            return true
        }
        if (event.key === 'ArrowUp' && !isMeta) {
            event.preventDefault()
            focusPrev()
            return true
        }
        if (event.key === 'ArrowRight' && !isMeta && focusedId) {
            event.preventDefault()
            expandNode(focusedId)
            return true
        }
        if (event.key === 'ArrowLeft' && !isMeta && focusedId) {
            event.preventDefault()
            collapseNode(focusedId)
            return true
        }

        // Movement with Cmd/Ctrl
        if (event.key === 'ArrowDown' && isMeta) {
            event.preventDefault()
            moveFocusedDown()
            return true
        }
        if (event.key === 'ArrowUp' && isMeta) {
            event.preventDefault()
            moveFocusedUp()
            return true
        }
        if (event.key === 'ArrowRight' && isMeta && focusedId) {
            event.preventDefault()
            demoteSection(focusedId)
            return true
        }
        if (event.key === 'ArrowLeft' && isMeta && focusedId) {
            event.preventDefault()
            promoteSection(focusedId)
            return true
        }

        // Select/Enter - triggers onSelect callback and scroll
        if (event.key === 'Enter' && focusedId) {
            event.preventDefault()
            selectNode(focusedId)
            return true
        }

        // Cut/Paste
        if (event.key === 'x' && isMeta && focusedId) {
            event.preventDefault()
            cutNode(focusedId)
            return true
        }
        if (event.key === 'v' && isMeta && focusedId && uiState.value.cutId) {
            event.preventDefault()
            pasteNode(focusedId)
            return true
        }
        if (event.key === 'Escape') {
            event.preventDefault()
            cancelCut()
            return true
        }

        // Delete
        if ((event.key === 'Delete' || event.key === 'Backspace') && focusedId) {
            event.preventDefault()
            deleteSection(focusedId)
            return true
        }

        // Tab for indent/outdent
        if (event.key === 'Tab' && focusedId) {
            event.preventDefault()
            if (event.shiftKey) {
                promoteSection(focusedId) // Shift+Tab = outdent/promote
            }
            else {
                demoteSection(focusedId) // Tab = indent/demote
            }
            return true
        }

        return false
    }

    // ============ Watch for External Changes ============

    watch(markdown, (newValue) => {
        if (updateTimer) clearTimeout(updateTimer)
        updateTimer = setTimeout(() => {
            if (outline) {
                if (typeof newValue === 'string') {
                    outline.updateFromMarkdown(newValue)
                }
                else {
                    outline.updateFromAST(newValue)
                }
                syncTree()
            }
        }, debounceMs)
    })

    // Initialize on creation
    initialize()

    // ============ Return API ============

    return {
        // State
        tree: computed(() => tree.value),
        uiState: computed(() => uiState.value),
        focusedId: computed(() => uiState.value.focusedId),
        cutId: computed(() => uiState.value.cutId),

        // Movement
        moveSection,
        promoteSection,
        demoteSection,
        moveFocusedUp,
        moveFocusedDown,

        // CRUD
        insertSection,
        deleteSection,
        updateHeading,

        // Queries
        getSection,
        getNode,

        // UI State
        setFocus,
        focusNext,
        focusPrev,
        toggleExpanded,
        isExpanded,
        expandNode,
        collapseNode,

        // Cut/Paste
        cutNode,
        cancelCut,
        pasteNode,

        // Integration
        scrollToSection,
        selectNode,
        handleKeyDown,

        // Utility
        initialize,
        flattenNodes,
    }
}

export type UseEditorOutlineReturn = ReturnType<typeof useEditorOutline>
