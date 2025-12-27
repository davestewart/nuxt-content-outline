<script setup lang="ts">
import { ref } from 'vue'

// Example markdown content
const exampleMarkdown = `# Document Title

## Introduction

This is an introduction paragraph explaining the purpose of this document.

### Background

Some background information about the topic at hand.

### Motivation

Why we decided to pursue this direction.

## Main Content

The main body of the document with detailed information.

### First Topic

Details about the first topic we're covering.

#### Subtopic A

A deeper dive into subtopic A.

#### Subtopic B

A deeper dive into subtopic B.

### Second Topic

Details about the second topic.

## Conclusion

A summary of what we've covered and next steps.

### Key Takeaways

- Point one
- Point two
- Point three

### Next Steps

What you should do after reading this document.
`

// Reactive markdown content
const markdown = ref(exampleMarkdown)

// Handle scroll-to events from outline
function handleScrollTo (sectionId: string, headingText: string) {
  console.log('Scroll to:', sectionId, headingText)
  // In a real implementation, this would scroll the UEditor to the heading
}

// Copy to clipboard
async function copyToClipboard () {
  try {
    await navigator.clipboard.writeText(markdown.value)
    console.log('Copied to clipboard!')
  }
  catch (err) {
    console.error('Failed to copy:', err)
  }
}

// Download as .md file
function downloadMarkdown () {
  const blob = new Blob([markdown.value], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'document.md'
  a.click()
  URL.revokeObjectURL(url)
}

// Load from file
function handleFileUpload (event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    markdown.value = e.target?.result as string
  }
  reader.readAsText(file)
}

// Load example templates
const templates = {
  guide: exampleMarkdown,
  article: `# Article Title

## Introduction

A compelling introduction to grab the reader's attention.

## The Problem

What issue are we addressing?

### Current Situation

How things stand today.

### Challenges

The obstacles we face.

## The Solution

Our proposed approach.

### Implementation

How to put it into practice.

### Benefits

What you'll gain.

## Conclusion

Wrapping up our discussion.
`,
  docs: `# API Documentation

## Overview

Brief description of what this API does.

## Authentication

### API Keys

How to obtain and use API keys.

### OAuth

Setting up OAuth authentication.

## Endpoints

### GET /users

Retrieve a list of users.

#### Parameters

Available query parameters.

#### Response

Example response format.

### POST /users

Create a new user.

#### Request Body

Required fields.

#### Response

Example response format.

## Error Handling

### Error Codes

Common error codes and meanings.

### Troubleshooting

How to debug common issues.
`,
}

function loadTemplate (name: keyof typeof templates) {
  markdown.value = templates[name]
}
</script>

<template>
  <div class="playground">
    <!-- Header -->
    <header class="playground__header">
      <h1 class="playground__title">Nuxt Content Outline</h1>
      <p class="playground__subtitle">Interactive markdown document outline</p>
    </header>

    <!-- Toolbar -->
    <div class="playground__toolbar">
      <div class="playground__toolbar-group">
        <span class="playground__toolbar-label">Templates:</span>
        <button class="playground__btn" @click="loadTemplate('guide')">
          Guide
        </button>
        <button class="playground__btn" @click="loadTemplate('article')">
          Article
        </button>
        <button class="playground__btn" @click="loadTemplate('docs')">
          API Docs
        </button>
      </div>

      <div class="playground__toolbar-group">
        <label class="playground__btn playground__btn--upload">
          <input
            type="file"
            accept=".md,.markdown,.txt"
            class="sr-only"
            @change="handleFileUpload"
          >
          Upload .md
        </label>
        <button class="playground__btn" @click="copyToClipboard">
          Copy
        </button>
        <button class="playground__btn" @click="downloadMarkdown">
          Download
        </button>
      </div>
    </div>

    <!-- Main content area -->
    <div class="playground__content">
      <!-- Outline panel -->
      <aside class="playground__outline">
        <EditorOutline
          v-model="markdown"
          @scroll-to="handleScrollTo"
        />
      </aside>

      <!-- Editor panel -->
      <main class="playground__editor">
        <div class="playground__editor-wrapper">
          <UTextarea
            v-model="markdown"
            class="playground__textarea"
            :rows="30"
            autoresize
          />
        </div>
      </main>
    </div>
  </div>
</template>

<style>
/* Global styles */
* {
  box-sizing: border-box;
}

html, body, #__nuxt {
  height: 100%;
  margin: 0;
  overflow: hidden;
}

body {
  font-family: system-ui, -apple-system, sans-serif;
  background-color: #f3f4f6;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>

<style scoped>
.playground {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.playground__header {
  padding: 1.5rem 2rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.playground__title {
  margin: 0 0 0.25rem;
  font-size: 1.5rem;
  font-weight: 700;
}

.playground__subtitle {
  margin: 0;
  font-size: 0.875rem;
  opacity: 0.9;
}

.playground__toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 2rem;
  background-color: white;
  border-bottom: 1px solid #e5e7eb;
}

.playground__toolbar-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.playground__toolbar-label {
  font-size: 0.75rem;
  font-weight: 500;
  color: #6b7280;
}

.playground__btn {
  padding: 0.5rem 1rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: #374151;
  background-color: white;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.playground__btn:hover {
  background-color: #f9fafb;
  border-color: #9ca3af;
}

.playground__btn--upload {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.playground__content {
  flex: 1;
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 1rem;
  padding: 1rem 2rem;
  min-height: 0;
  overflow: hidden;
}

.playground__outline {
  min-height: 0;
  overflow: hidden;
}

.playground__outline :deep(.editor-outline) {
  height: 100%;
}

.playground__editor {
  background-color: white;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.playground__editor-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.playground__textarea {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 1em;
}

.playground__textarea :deep(> div) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.playground__textarea :deep(textarea) {
  flex: 1;
  width: 100% !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.875rem;
  line-height: 1.6;
  border: none !important;
  border-radius: 0 !important;
  resize: none !important;
  overflow: auto !important;
}

/* Dark mode */
@media (prefers-color-scheme: dark) {
  body {
    background-color: #111827;
  }

  .playground__toolbar {
    background-color: #1f2937;
    border-color: #374151;
  }

  .playground__toolbar-label {
    color: #9ca3af;
  }

  .playground__btn {
    color: #e5e7eb;
    background-color: #374151;
    border-color: #4b5563;
  }

  .playground__btn:hover {
    background-color: #4b5563;
    border-color: #6b7280;
  }

  .playground__editor {
    background-color: #1f2937;
    border-color: #374151;
  }
}
</style>
