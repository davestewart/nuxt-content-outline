<script setup lang="ts">
import { ref, watch, computed, onMounted, nextTick } from 'vue'
import { useLocalStorage, useDebouncedRefHistory } from '@vueuse/core'

const route = useRoute()
const router = useRouter()

// --- Data Fetching & Storage ---

// 1. Content Docs
const { data: contentDocs } = await useAsyncData('docs', () => queryCollection('docs').select('path', 'title').all())

// 2. Local Docs (Local Storage)
interface LocalDoc {
  id: string
  title: string
  body: string
  updatedAt: number
}
const localDocs = useLocalStorage<LocalDoc[]>('nuxt-content-outline-local-docs', [])

// 3. Combined Options
// We use a computed for the menu options.
// Optimization: We only map the necessary fields for the menu to avoid excessively triggering updates if inside details change?
// Actually, we need the ID to match.
const menuOptions = computed(() => {
  const content = (contentDocs.value || []).map(d => ({
    id: d.path,
    label: d.title || d.path,
    contentType: 'content' as const,
    path: d.path
  }))

  const local = localDocs.value.map(d => ({
    id: d.id,
    label: d.title || 'Untitled',
    contentType: 'local' as const,
    // We do NOT include the full 'doc' object here to avoid reactivity loops when body changes.
    // We will look up the full doc from 'localDocs' when needed.
  }))

  return [...content, ...local]
})

// --- State ---

const markdown = ref('')
const editorRef = ref<any>(null)

// Undo/Redo
const { history, undo, redo, canUndo, canRedo } = useDebouncedRefHistory(markdown, { deep: true, debounce: 1000 })

// Selected Menu Item
// We bind the SelectMenu to this.
const selectedMenuItem = ref<typeof menuOptions.value[0] | undefined>(undefined)

// --- Actions ---

// Handle Menu Selection
function onSelectChange(item: typeof menuOptions.value[0]) {
  if (!item) return
  if (item.contentType === 'content') {
    router.push(item.path!)
  } else {
    router.push({ path: '/', query: { id: item.id } })
  }
}

// Load Content Logic
async function resolveContent() {
  const path = route.path
  const localId = route.query.id as string

  // 1. Try Local Doc
  if (localId) {
    const doc = localDocs.value.find(d => d.id === localId)
    if (doc) {
      // Avoid overwriting if we are already editing this doc (prevents cursor jumps/loops)
      // We check if the *identity* of the doc changed, effectively.
      // But since we don't track "currentDocId" explicitly separately from route, let's just check:
      const currentItem = menuOptions.value.find(d => d.id === localId)
      selectedMenuItem.value = currentItem

      // Only update markdown if it's a *navigation* to this doc, not just an update.
      // But wait, resolveContent is called on route change. 
      // If we simply type in the editor, route doesn't change.
      // So this is safe to update markdown.
      // BUT, we need to be careful not to overwrite user typing if this somehow triggers while typing.
      // Route query shouldn't change while typing.
      if (markdown.value !== doc.body) {
        // This check is risky if user wants to undo to a state that matches exactly? 
        // No, this is fine because we are loading FROM storage.
        // Actually, if we type, we update storage. Then storage updates. 
        // We shouldn't re-read storage into markdown while typing.
        // We need a stable ID tracker.
      }

      // Force update if we are switching docs.
      return { contentType: 'local', doc }
    }
  }

  // 2. Try Content Doc
  const contentItem = menuOptions.value.find(d => d.contentType === 'content' && d.path === path)
  if (contentItem) {
    selectedMenuItem.value = contentItem
    const { data } = await useAsyncData(`page-${path}`, () => queryCollection('docs').path(path).first())
    return { contentType: 'content', body: data.value?.rawbody.trim() || '' }
  }

  // 3. Fallback
  if (path === '/' && !localId && menuOptions.value.length > 0) {
    // Navigate to first
    onSelectChange(menuOptions.value[0])
  }

  return null
}

// The "Active Doc ID" Tracker to prevent reloading same doc
const currentLoadedDocId = ref<string>('')

// Watch Route -> Load Content
watch(() => route.fullPath, async () => {
  const result = await resolveContent()
  if (result) {
    const newId = result.contentType === 'local' ? result.doc!.id : route.path

    if (currentLoadedDocId.value !== newId) {
      // Switching documents
      if (result.contentType === 'local') {
        markdown.value = result.doc!.body
      } else {
        markdown.value = result.body || ''
      }
      currentLoadedDocId.value = newId
    }
  }
}, { immediate: true })


// Watch available options to trigger initial load if needed (e.g. refresh on local doc)
watch(menuOptions, (newOptions, oldOptions) => {
  // Sync selectedMenuItem to ensure label updates
  if (selectedMenuItem.value) {
    const freshItem = newOptions.find(i => i.id === selectedMenuItem.value?.id)
    if (freshItem && freshItem !== selectedMenuItem.value) {
      selectedMenuItem.value = freshItem
    }
  }

  // If we are currently "nowhere" (no loaded doc), try to resolve.
  if (!currentLoadedDocId.value) {
    // Trigger generic route check
    // resolveContent() call is hard because we need to pass pass/id.
    // Let's just manually check if our current route matches something new.
    const localId = route.query.id as string
    if (localId && newOptions.find(d => d.id === localId)) {
      // We found the doc we were looking for!
      // Manually trigger the route watcher logic essentially
      const doc = localDocs.value.find(d => d.id === localId)
      if (doc) {
        markdown.value = doc.body
        currentLoadedDocId.value = doc.id
        selectedMenuItem.value = newOptions.find(d => d.id === localId)
      }
    }
  }
}, { deep: false }) // Shallow watch! We don't care if a label changes, only if the list changes.

// Persistence
watch(markdown, (newMd) => {
  // Only save if we are editing a local doc
  if (currentLoadedDocId.value && !currentLoadedDocId.value.startsWith('/')) { // Simple check: paths usually start with /
    const idx = localDocs.value.findIndex(d => d.id === currentLoadedDocId.value)
    if (idx !== -1) {
      const titleMatch = newMd.match(/^#\s+(.*)/)
      const newTitle = titleMatch
        ? titleMatch[1]!.trim()
        : localDocs.value![idx]!.title

      if (localDocs.value![idx]!.body !== newMd || localDocs.value![idx]!.title !== newTitle) {
        const updated = { ...localDocs.value![idx]!, body: newMd, title: newTitle, updatedAt: Date.now() }
        localDocs.value![idx] = updated
      }
    }
  }
})


// --- CRUD --- 

function createNewDoc() {
  const id = Math.random().toString(36).substring(2, 9)
  const title = 'New Document'
  const body = `# ${title}\n\nStart typing here...`

  localDocs.value!.push({ id, title, body, updatedAt: Date.now() })
  router.push({ path: '/', query: { id } })
}

function deleteCurrentDoc() {
  const id = currentLoadedDocId.value
  // Only delete if local
  if (id && !id.startsWith('/')) {
    localDocs.value = localDocs.value.filter(d => d.id !== id)
    // Navigate away
    currentLoadedDocId.value = '' // Reset
    if (menuOptions.value.length > 0) {
      onSelectChange(menuOptions.value[0])
    } else {
      router.push('/')
      markdown.value = ''
    }
  }
}

// --- Editor Helpers ---
function handleOutlineAction(event: { type: string, line?: number, id: string }) {
  if ((event.type === 'select' || event.type === 'move') && event.line) {
    editorRef.value?.scrollToLine(event.line)
  }
}

async function copyToClipboard() {
  try {
    await navigator.clipboard.writeText(markdown.value)
  } catch (err) { console.error(err) }
}

function downloadMarkdown() {
  const blob = new Blob([markdown.value], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'document.md'
  a.click()
  URL.revokeObjectURL(url)
}

function handleFileUpload(event: Event) {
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
              <UButton icon="i-heroicons-book-open" color="neutral" variant="ghost"
                to="https://github.com/davestewart/nuxt-content-outline" target="_blank" />
            </template>
          </UDashboardNavbar>
        </template>

        <template #body>
          <!-- Keying by ID forces re-render only when doc changes, good for resetting state -->
          <EditorOutline :key="currentLoadedDocId" v-model="markdown" class="h-full" @action="handleOutlineAction" />
        </template>
      </UDashboardPanel>

      <UDashboardResizeHandle />

      <UDashboardPanel grow>
        <UDashboardNavbar>
          <template #left>
            <div class="flex items-center gap-2 min-w-48">
              <USelectMenu v-model="selectedMenuItem" :items="menuOptions" :search-input="true" placeholder="Select..."
                class="w-full min-w-[200px]" @update:model-value="onSelectChange">
                <template #default>
                  <span v-if="selectedMenuItem" class="truncate">{{ selectedMenuItem.label }}</span>
                  <span v-else>Select Document</span>
                </template>
                <template #item="{ item }">
                  <span class="truncate">{{ item.label }}</span>
                  <UBadge v-if="item.contentType === 'local'" size="xs" color="neutral" variant="subtle"
                    class="ml-auto">
                    Local</UBadge>
                </template>
              </USelectMenu>

              <UButton icon="i-heroicons-plus" color="primary" variant="soft" title="New" @click="createNewDoc" />

              <!-- Only show delete if current doc is local -->
              <UButton v-if="currentLoadedDocId && !currentLoadedDocId.startsWith('/')" icon="i-heroicons-x-mark"
                color="red" variant="ghost" title="Delete" @click="deleteCurrentDoc" />
            </div>
          </template>

          <template #right>
            <div class="flex items-center gap-2">
              <div class="flex items-center gap-1 border-r border-gray-200 dark:border-gray-800 pr-2 mr-2">
                <UButton icon="i-heroicons-arrow-uturn-left" variant="ghost" color="gray" :disabled="!canUndo"
                  @click="undo" />
                <UButton icon="i-heroicons-arrow-uturn-right" variant="ghost" color="gray" :disabled="!canRedo"
                  @click="redo" />
              </div>

              <label class="cursor-pointer">
                <input type="file" accept=".md,.markdown,.txt" class="sr-only" @change="handleFileUpload">
                <UButton color="neutral" variant="ghost" icon="i-heroicons-arrow-up-tray" size="xs" label="Upload"
                  as="span" />
              </label>
              <UButton color="neutral" variant="ghost" icon="i-heroicons-clipboard" size="xs" label="Copy"
                @click="copyToClipboard" />
              <UButton color="neutral" variant="ghost" icon="i-heroicons-arrow-down-tray" size="xs" label="Download"
                @click="downloadMarkdown" />
            </div>
          </template>
        </UDashboardNavbar>

        <div class="flex-1 min-h-0 overflow-hidden flex flex-col">
          <MarkdownEditor ref="editorRef" v-model="markdown" class="h-full" />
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
