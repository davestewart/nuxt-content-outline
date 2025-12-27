
import { describe, it, expect } from 'vitest'
import { MarkdownOutline } from '../src/core/MarkdownOutline'

const testMarkdown = `# Document Title

## Introduction

Some intro text.

### Background

Background details.

## Main Content

The main body.

## Conclusion

Wrapping up.
`

describe('updateFromMarkdown', () => {
    it('should assign stable slug-based IDs', () => {
        const outline = new MarkdownOutline(testMarkdown)
        const initialTree = outline.getOutline()
        const introId = initialTree[0]!.id

        // Verify initial ID is slug-based
        expect(introId).toBe('introduction')

        // Update with same markdown
        outline.updateFromMarkdown(testMarkdown)
        const updatedTree = outline.getOutline()

        // ID should be preserved (stable)
        expect(updatedTree[0]!.id).toBe('introduction')

        // Update with new markdown containing new heading
        const newMarkdown = testMarkdown + '\n\n## New Section'
        outline.updateFromMarkdown(newMarkdown)
        const newTree = outline.getOutline()

        // New section should get slug-based ID
        // The tree has Introduction, Main Content, Conclusion, New Section
        // New Section is at index 3 (Main Content is 1, Conclusion is 2)
        const newSection = newTree[3]

        expect(newSection).toBeDefined()
        expect(newSection!.text).toBe('New Section')

        // This assertion is expected to FAIL until we fix the bug
        // The bug causes it to be "section-..."
        expect(newSection!.id).not.toMatch(/^section-/)
        expect(newSection!.id).toBe('new-section')
    })
})
