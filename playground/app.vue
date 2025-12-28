<script setup lang="ts">
import { ref } from 'vue'
import { useEditorStore } from './stores/editor'
import { useDocumentsStore } from './stores/documents'
import DocumentSelector from './components/DocumentSelector.vue'
import MarkdownEditor from '~/components/MarkdownEditor.vue'

const editorStore = useEditorStore()
const documentsStore = useDocumentsStore()

const editorRef = ref<typeof MarkdownEditor>()

// 1. Initial Load (SSR Await)
// This ensures content is loaded before hydration completes to avoid mismatch.
await documentsStore.loadFromRoute()

// --- Editor Helpers ---
function handleOutlineAction (event: { type: string, line?: number, id: string }) {
  if ((event.type === 'select' || event.type === 'move') && event.line) {
    editorRef.value?.scrollToLine(event.line)
  }
}

async function copyToClipboard () {
  try {
    await navigator.clipboard.writeText(editorStore.markdown)
  }
  catch (err) { console.error(err) }
}

function downloadMarkdown () {
  const blob = new Blob([editorStore.markdown], { type: 'text/markdown' })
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
    editorStore.loadContent(e.target?.result as string)
  }
  reader.readAsText(file)
}
</script>

<template>
  <UApp>
    <UDashboardGroup>
      <UDashboardPanel
        collapsible
        resizable
        :ui="{ root: 'max-w-96 min-w-64', body: 'md:p-4 ps-2' }"
      >
        <template #header>
          <UDashboardNavbar
            title="Nuxt Content Outline"
            :ui="{ left: 'flex-1' }"
          >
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
          <ClientOnly>
            <EditorOutline
              :key="documentsStore.currentDocId"
              v-model="editorStore.markdown"
              class="h-full"
              @action="handleOutlineAction"
            />
          </ClientOnly>
        </template>
      </UDashboardPanel>

      <UDashboardResizeHandle />

      <UDashboardPanel grow>
        <UDashboardNavbar>
          <template #left>
            <ClientOnly>
              <DocumentSelector />
            </ClientOnly>
          </template>

          <template #right>
            <div class="flex items-center gap-2">
              <div class="flex items-center gap-1 border-r border-gray-200 dark:border-gray-800 pr-2 mr-2">
                <UButton
                  icon="i-heroicons-arrow-uturn-left"
                  variant="ghost"
                  color="secondary"
                  :disabled="!editorStore.canUndo"
                  :title="editorStore.canUndo ? `Undo (${editorStore.undos})` : 'Nothing to undo'"
                  @click="editorStore.undo"
                />
                <UButton
                  icon="i-heroicons-arrow-uturn-right"
                  variant="ghost"
                  color="secondary"
                  :disabled="!editorStore.canRedo"
                  :title="editorStore.canRedo ? `Redo (${editorStore.redos})` : 'Nothing to redo'"
                  @click="editorStore.redo"
                />
              </div>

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
          <ClientOnly>
            <MarkdownEditor
              ref="editorRef"
              v-model="editorStore.markdown"
              class="h-full"
            />
          </ClientOnly>
        </div>
      </UDashboardPanel>
    </UDashboardGroup>
  </UApp>
</template>

<style>
html,
body,
#__nuxt {
  height: 100%;
  margin: 0;
  overflow: hidden;
}
</style>
