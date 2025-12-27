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

const textareaRef = ref<HTMLTextAreaElement | null>(null)
const mirrorRef = ref<HTMLDivElement | null>(null)

function handleScrollTo (sectionId: string, headingText: string, line?: number) {
  if (!textareaRef.value || !mirrorRef.value || !line) return

  const textarea = textareaRef.value
  const mirror = mirrorRef.value

  // Copy essential styles to mirror
  const style = window.getComputedStyle(textarea)
  // Use clientWidth to match the available content width (excluding scrollbar)
  mirror.style.width = textarea.clientWidth + 'px'
  mirror.style.padding = style.padding
  mirror.style.border = style.border
  mirror.style.boxSizing = style.boxSizing // Important: match box model
  mirror.style.font = style.font
  mirror.style.lineHeight = style.lineHeight
  mirror.style.whiteSpace = 'pre-wrap'
  mirror.style.wordWrap = 'break-word'
  
  // Get content up to the target line
  const lines = markdown.value.split('\n')
  // Take lines before the target line (line - 1 because line is 1-indexed)
  const contentBefore = lines.slice(0, line - 1).join('\n')
  
  // Set content to mirror
  // We add a specific character to ensure the last line is counted even if empty
  // But for scroll position we just want the height of everything before
  mirror.textContent = contentBefore

  // Calculate position
  // mirror.scrollHeight includes padding-top + content + padding-bottom.
  // We want to scroll to the top of the *next* line, which starts at (padding-top + content).
  // So we subtract the padding-bottom of the mirror to align exactly.
  const paddingBottom = parseFloat(style.paddingBottom) || 0
  const scrollTop = mirror.scrollHeight - paddingBottom - paddingBottom

  textarea.scrollTo({
    top: scrollTop,
    behavior: 'smooth'
  })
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
            @scroll-to="handleScrollTo"
          />
        </aside>

        <!-- Editor panel -->
        <main class="playground__editor">
          <div class="playground__editor-wrapper flex">
            <!--
            <UEditor
            v-model="markdown"
            class="playground__textarea"
            content-type="markdown"
            :key="route.path"
            />
            -->
            <textarea
              ref="textareaRef"
              v-model="markdown"
              class="playground__textarea-el"
            ></textarea>
            <!-- Mirror div for scroll calculations -->
            <textarea
              ref="mirrorRef"
              class="playground__mirror"
              aria-hidden="true"
            ></textarea>
          </div>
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

.playground__textarea-el {
  flex: 1;
  width: 100%;
  padding: 1rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 14px;
  line-height: 22px;
  border: none;
  resize: none;
  outline: none;
  overflow-y: auto;
}

.playground__mirror {
  position: absolute;
  top: 0;
  left: 0;
  visibility: hidden;
  pointer-events: none;
  overflow: hidden;
  height: 0;
  box-sizing: border-box; /* Match textarea default */
  resize: none;
  /* Ensure it doesn't affect layout but can still be measured if needed */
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
