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
    <UDashboardGroup>
      <UDashboardPanel collapsible resizable :ui="{ root: 'max-w-96 min-w-64', body: 'md:p-4 ps-2' }">
        <template #header>
          <UDashboardNavbar title="Nuxt Content Outline" :ui="{ left: 'flex-1' }">
            <template #right>
              <UButton
                icon="i-heroicons-book-open"
                color="neutral"
                variant="ghost"
                to="https://github.com/davestewart/nuxt-content-outline"
                target="_blank"
              />
            </template>
          </UDashboardNavbar>
        </template>

        <template #body>
          <EditorOutline
            :key="page?.path"
            v-model="markdown"
            class="h-full"
            @action="handleOutlineAction"
          />
        </template>

      </UDashboardPanel>

      <UDashboardResizeHandle />

      <UDashboardPanel grow>
        <UDashboardNavbar>
          <template #left>
            <div class="flex items-center gap-2">
              <UButton
                v-for="doc in docs"
                :key="doc.path"
                :to="doc.path"
                :variant="route.path === doc.path ? 'solid' : 'ghost'"
                color="neutral"
                size="xs"
                :label="doc.title || doc.path"
              />
            </div>
          </template>

          <template #right>
            <div class="flex items-center gap-2">
              <label class="cursor-pointer">
                <input
                  type="file"
                  accept=".md,.markdown,.txt"
                  class="sr-only"
                  @change="handleFileUpload"
                >
                <UButton
                  color="neutral"
                  variant="ghost"
                  icon="i-heroicons-arrow-up-tray"
                  size="xs"
                  label="Upload"
                  as="span"
                />
              </label>
              
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-heroicons-clipboard"
                size="xs"
                label="Copy"
                @click="copyToClipboard"
              />
              
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-heroicons-arrow-down-tray"
                size="xs"
                label="Download"
                @click="downloadMarkdown"
              />
            </div>
          </template>
        </UDashboardNavbar>

        <div class="flex-1 min-h-0 overflow-hidden flex flex-col">
          <MarkdownEditor
            ref="editorRef"
            v-model="markdown"
            class="h-full"
          />
        </div>
      </UDashboardPanel>
    </UDashboardGroup>
  </UApp>
</template>

<style>
html, body, #__nuxt {
  height: 100%;
  margin: 0;
  overflow: hidden;
}
</style>
