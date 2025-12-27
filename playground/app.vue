<script setup lang="ts">
import { ref, watch, computed } from 'vue'

const route = useRoute()

// Fetch all documents for navigation
const { data: docs } = await useAsyncData('docs', () => queryCollection('docs').select('path', 'title').all())

// Fetch current page content
const { data: page } = await useAsyncData(() => `page-${route.path}`, () => queryCollection('docs').path(route.path).first())

// Reactive markdown content for the editor
const markdown = ref('')

// Update markdown when page data changes
watch(page, (newPage) => {
  if (newPage) {
    markdown.value = newPage
    .rawbody.trim()
  }
}, { immediate: true })

const editorRef = ref<any>(null)

function handleOutlineAction (event: { type: string, line?: number, id: string }) {
  // console.log('Outline Action:', event)

  if ((event.type === 'select' || event.type === 'move') && event.line) {
    if (editorRef.value) {
      editorRef.value.scrollToLine(event.line)
    }
  }
}

async function copyToClipboard () {
  try {
    await navigator.clipboard.writeText(markdown.value)
    console.log('Copied to clipboard!')
  }
  catch (err) {
    console.error('Failed to copy:', err)
  }
}

function downloadMarkdown () {
  const blob = new Blob([markdown.value], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'document.md'
  a.click()
  URL.revokeObjectURL(url)
}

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
</script>

<template>
  <UApp>
    <div class="playground">
      <!-- Header -->
      <header class="playground__header">
        <h1 class="playground__title">Nuxt Content Outline</h1>
        <p class="playground__subtitle">Interactive markdown document outline</p>
      </header>

      <!-- Toolbar -->
      <div class="playground__toolbar">
        <div class="playground__toolbar-group">
          <span class="playground__toolbar-label">Documents:</span>
          <NuxtLink
            v-for="doc in docs"
            :key="doc.path"
            :to="doc.path"
            class="playground__btn"
            :class="{ 'playground__btn--active': route.path === doc.path }"
          >
            {{ doc.title || doc.path }}
          </NuxtLink>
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
            :key="page?.path"
            v-model="markdown"
            @action="handleOutlineAction"
          />
        </aside>

        <!-- Editor panel -->
        <main class="playground__editor-container">
          <MarkdownEditor
            ref="editorRef"
            v-model="markdown"
          />
        </main>
      </div>
    </div>
  </UApp>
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

.playground__editor-container {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  height: 100%;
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
}
</style>
