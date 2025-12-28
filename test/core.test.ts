import { describe, it, expect } from 'vitest'
import { MarkdownOutline } from '../src/core/MarkdownOutline'

const testMarkdown = `# Document Title

## Introduction

Some intro text.

### Background

Background details.

## Main Content

The main body.

### First Topic

First topic details.

### Second Topic

Second topic details.

## Conclusion

Wrapping up.
`

describe('MarkdownOutline', () => {
    describe('parsing', () => {
        it('should parse markdown and build outline tree', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            // Should have 3 top-level H2 sections (H1 is ignored by default)
            expect(tree).toHaveLength(3)
            expect(tree[0]?.text).toBe('Introduction')
            expect(tree[1]?.text).toBe('Main Content')
            expect(tree[2]?.text).toBe('Conclusion')
        })

        it('should build nested structure correctly', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            // Introduction has one child (Background)
            expect(tree[0]?.children).toHaveLength(1)
            expect(tree[0]?.children[0]?.text).toBe('Background')

            // Main Content has two children
            expect(tree[1]?.children).toHaveLength(2)
            expect(tree[1]?.children[0]?.text).toBe('First Topic')
            expect(tree[1]?.children[1]?.text).toBe('Second Topic')

            // Conclusion has no children
            expect(tree[2]?.children).toHaveLength(0)
        })
    })

    describe('moveSection', () => {
        it('should move a section before another', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const conclusionId = tree[2]!.id
            const introId = tree[0]!.id

            // Move Conclusion before Introduction
            const result = outline.moveSection(conclusionId, introId, 'before')

            expect(result).toBe(true)

            const newTree = outline.getOutline()
            expect(newTree).toHaveLength(3)
            expect(newTree[0]?.text).toBe('Conclusion')
            expect(newTree[1]?.text).toBe('Introduction')
            expect(newTree[2]?.text).toBe('Main Content')
        })

        it('should move a section after another', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const introId = tree[0]!.id
            const conclusionId = tree[2]!.id

            // Move Introduction after Conclusion
            const result = outline.moveSection(introId, conclusionId, 'after')

            expect(result).toBe(true)

            const newTree = outline.getOutline()
            expect(newTree).toHaveLength(3)
            expect(newTree[0]?.text).toBe('Main Content')
            expect(newTree[1]?.text).toBe('Conclusion')
            expect(newTree[2]?.text).toBe('Introduction')
        })

        it('should not duplicate nodes when moving', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const originalLength = tree.length
            const introId = tree[0]!.id
            const conclusionId = tree[2]!.id

            outline.moveSection(introId, conclusionId, 'after')

            const newTree = outline.getOutline()
            // Should still have same number of top-level nodes
            expect(newTree).toHaveLength(originalLength)
        })

        it('should preserve markdown content after move', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const conclusionId = tree[2]!.id
            const introId = tree[0]!.id

            outline.moveSection(conclusionId, introId, 'before')

            const md = outline.toMarkdown()
            // Conclusion should appear before Introduction
            const conclusionIndex = md.indexOf('## Conclusion')
            const introIndex = md.indexOf('## Introduction')
            expect(conclusionIndex).toBeLessThan(introIndex)
        })

        it('should move section with children and preserve them', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            // Main Content has 2 children (First Topic, Second Topic)
            const mainContentId = tree[1]!.id
            const conclusionId = tree[2]!.id

            // Move Main Content (with children) before Conclusion
            const result = outline.moveSection(mainContentId, conclusionId, 'before')
            expect(result).toBe(true)

            const md = outline.toMarkdown()

            // All sections should still exist
            expect(md).toContain('## Introduction')
            expect(md).toContain('### Background')
            expect(md).toContain('## Main Content')
            expect(md).toContain('### First Topic')
            expect(md).toContain('### Second Topic')
            expect(md).toContain('## Conclusion')

            // Main Content with its children should appear before Conclusion
            const mainIndex = md.indexOf('## Main Content')
            const firstTopicIndex = md.indexOf('### First Topic')
            const secondTopicIndex = md.indexOf('### Second Topic')
            const conclusionIndex = md.indexOf('## Conclusion')

            expect(mainIndex).toBeLessThan(firstTopicIndex)
            expect(firstTopicIndex).toBeLessThan(secondTopicIndex)
            expect(secondTopicIndex).toBeLessThan(conclusionIndex)
        })

        it('should move section with children before another section', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            // Move Main Content (with children) before Introduction
            const mainContentId = tree[1]!.id
            const introId = tree[0]!.id

            const result = outline.moveSection(mainContentId, introId, 'before')
            expect(result).toBe(true)

            const md = outline.toMarkdown()

            // Main Content should now be first
            const mainIndex = md.indexOf('## Main Content')
            const introIndex = md.indexOf('## Introduction')

            expect(mainIndex).toBeLessThan(introIndex)
        })
    })

    describe('promoteSection', () => {
        it('should promote H3 to H2', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            // Get Background (H3, child of Introduction)
            const backgroundNode = tree[0]!.children[0]!
            expect(backgroundNode.depth).toBe(3)

            const result = outline.promoteSection(backgroundNode.id)
            expect(result).toBe(true)

            // Check markdown output
            const md = outline.toMarkdown()
            expect(md).toContain('## Background')
            expect(md).not.toContain('### Background')
        })

        it('should not promote H2 (would become H1)', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const introId = tree[0]!.id
            const result = outline.promoteSection(introId)

            expect(result).toBe(false)
        })

        it('should not duplicate nodes when promoting', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const originalMd = outline.toMarkdown()
            const tree = outline.getOutline()

            // Count how many times "Background" appears
            const originalCount = (originalMd.match(/Background/g) || []).length

            const backgroundNode = tree[0]!.children[0]!
            outline.promoteSection(backgroundNode.id)

            const newMd = outline.toMarkdown()
            const newCount = (newMd.match(/Background/g) || []).length

            expect(newCount).toBe(originalCount)
        })
    })

    describe('demoteSection', () => {
        it('should demote H2 to H3', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const conclusionId = tree[2]!.id
            expect(tree[2]!.depth).toBe(2)

            const result = outline.demoteSection(conclusionId)
            expect(result).toBe(true)

            const md = outline.toMarkdown()

            // After demote, ### Conclusion should exist, ## Conclusion should not
            expect(md).toContain('### Conclusion')
            // Use word boundary to avoid matching ### Conclusion
            expect(md).not.toMatch(/^## Conclusion$/m)
        })

        it('should not demote H6 (max depth)', () => {
            const deepMarkdown = `# Title\n\n###### Deep Heading\n\nContent.`
            const outline = new MarkdownOutline(deepMarkdown, { minDepth: 6 })
            const tree = outline.getOutline()

            if (tree.length > 0) {
                const result = outline.demoteSection(tree[0]!.id)
                expect(result).toBe(false)
            }
        })

        it('should not duplicate nodes when demoting', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const originalMd = outline.toMarkdown()
            const tree = outline.getOutline()

            const originalCount = (originalMd.match(/Conclusion/g) || []).length

            outline.demoteSection(tree[2]!.id)

            const newMd = outline.toMarkdown()
            const newCount = (newMd.match(/Conclusion/g) || []).length

            expect(newCount).toBe(originalCount)
        })
    })

    describe('deleteSection', () => {
        it('should delete a section', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const tree = outline.getOutline()

            const conclusionId = tree[2]!.id
            const result = outline.deleteSection(conclusionId)

            expect(result).toBe(true)

            const newTree = outline.getOutline()
            expect(newTree).toHaveLength(2)
            expect(newTree.find(n => n.text === 'Conclusion')).toBeUndefined()
        })
    })

    describe('promoteSectionTree', () => {
        it('should promote a section and its descendants (H3->H2, H4->H3)', () => {
            const md = `
## Root
### Parent
#### Child
`
            const outline = new MarkdownOutline(md)
            const tree = outline.getOutline()

            // tree[0] is Root
            // tree[0].children[0] is Parent (H3)
            const parentId = tree[0]!.children[0]!.id

            const result = outline.promoteSectionTree(parentId)
            expect(result).toBe(true)

            const newMd = outline.toMarkdown()
            // Parent should be H2
            expect(newMd).toContain('## Parent')
            // Child should be H3
            expect(newMd).toContain('### Child')

            // Should properly close/structure
            // In plain text check:
            // ## Root
            // ## Parent
            // ### Child
        })

        it('should fail if parent would go below min depth', () => {
            const md = `## Top`
            const outline = new MarkdownOutline(md, { minDepth: 2 })
            const tree = outline.getOutline()
            const result = outline.promoteSectionTree(tree[0]!.id)
            expect(result).toBe(false)
        })
    })

    describe('demoteSectionTree', () => {
        it('should demote a section and its descendants (H2->H3, H3->H4)', () => {
            const md = `
## Parent
### Child
`
            const outline = new MarkdownOutline(md)
            const tree = outline.getOutline()

            const parentId = tree[0]!.id
            const result = outline.demoteSectionTree(parentId)
            expect(result).toBe(true)

            const newMd = outline.toMarkdown()
            expect(newMd).toContain('### Parent')
            expect(newMd).toContain('#### Child')
        })

        it('should fail if any descendant exceeds max depth', () => {
            const md = `
## Parent
###### Child
`
            const outline = new MarkdownOutline(md, { maxDepth: 6 })
            const tree = outline.getOutline()

            // Demoting Parent (H2->H3) checks Child (H6->H7). Should fail.
            const result = outline.demoteSectionTree(tree[0]!.id)
            expect(result).toBe(false)

            // Verify no change
            const newMd = outline.toMarkdown()
            expect(newMd).toContain('## Parent')
            expect(newMd).toContain('###### Child')
        })
    })

    describe('toMarkdown round-trip', () => {
        it('should preserve content when no changes made', () => {
            const outline = new MarkdownOutline(testMarkdown)
            const output = outline.toMarkdown()

            // Should contain all original headings
            expect(output).toContain('# Document Title')
            expect(output).toContain('## Introduction')
            expect(output).toContain('### Background')
            expect(output).toContain('## Main Content')
            expect(output).toContain('### First Topic')
            expect(output).toContain('### Second Topic')
            expect(output).toContain('## Conclusion')
        })
    })
})
