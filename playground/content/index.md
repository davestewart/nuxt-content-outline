---
title: Guide
---

# Getting Started Guide

This is an example markdown document to demonstrate the EditorOutline component.

## Getting Started

Welcome to this guide! Here you'll learn everything you need to know.

### Prerequisites

Before you begin, make sure you have:

- Node.js 18 or higher
- A code editor
- Basic knowledge of JavaScript

### Installation

Install the package using your favorite package manager:

```bash
npm install nuxt-content-outline
```

## Core Concepts

Understanding these concepts will help you use the library effectively.

### The Outline Tree

The outline tree is a hierarchical representation of your document's headings.

Each heading becomes a node in the tree, with child headings nested underneath.

### Section Manipulation

You can move sections around using:

- **Drag and drop** - Grab any heading and drag it to a new position
- **Keyboard shortcuts** - Use Cmd+Up/Down to move sections

#### Moving Sections

To move a section, simply drag it to the desired location.

#### Promoting and Demoting

Use Cmd+Left to promote a heading (H3 → H2) or Cmd+Right to demote it (H2 → H3).

## Advanced Usage

### Integrating with Editors

The EditorOutline component works seamlessly with the Nuxt UI Editor.

### Custom Styling

You can customize the appearance using CSS variables.

## API Reference

### Component Props

The EditorOutline component accepts the following props...

### Composable API

The useEditorOutline composable provides full programmatic control.

#### Movement Methods

- `moveSection(id, targetId, position)`
- `promoteSection(id)`
- `demoteSection(id)`

#### CRUD Methods

- `insertSection(targetId, position, text)`
- `deleteSection(id)`
- `updateHeading(id, text, depth?)`

## Troubleshooting

### Common Issues

#### Outline Not Updating

Make sure you're using v-model correctly on both components.

#### Keyboard Shortcuts Not Working

The outline panel must be focused to receive keyboard events.

## Conclusion

That's everything you need to know to get started with nuxt-content-outline!

Happy coding! 🎉
