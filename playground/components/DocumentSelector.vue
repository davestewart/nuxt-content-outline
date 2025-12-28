<script setup lang="ts">
import { ref, watch } from 'vue'
import { useDocumentsStore } from '../stores/documents'
import { useEditorStore } from '../stores/editor'

const route = useRoute()
const router = useRouter()
const documentsStore = useDocumentsStore()
const editorStore = useEditorStore()

// Selected Menu Item
const selectedMenuItem = ref<typeof documentsStore.menuOptions[0] | undefined>(undefined)

// Handle Menu Selection
function onSelectChange(item: typeof documentsStore.menuOptions[0]) {
    if (!item) return
    router.push(item.url)
}

// Current loaded doc ID tracking
const currentLoadedDocId = ref<string>('')

// Helper: Resolve Route to Content
async function resolveRoute(path: string) {
    let type: 'content' | 'local' | null = null
    let id = ''

    if (path.startsWith('/content')) {
        type = 'content'
        id = path.substring('/content'.length) || '/'
    } else if (path.startsWith('/local/')) {
        type = 'local'
        id = path.substring('/local/'.length)
    }

    if (type && id) {
        const result = await documentsStore.resolveContent(type, id)

        if (result) {
            const newDocId = result.id

            // Sync Menu Selection
            const menuItem = documentsStore.menuOptions.find(d => d.id === newDocId)
            if (menuItem) selectedMenuItem.value = menuItem

            // Load Content
            if (currentLoadedDocId.value !== newDocId) {
                editorStore.loadContent(result.body)
                currentLoadedDocId.value = newDocId
            }
            return true
        }
    }

    // Root Fallback Check
    if (path === '/' && documentsStore.menuOptions.length > 0) {
        const first = documentsStore.menuOptions[0]
        if (first) router.replace(first.url)
        return true
    }

    return false
}

// Initial Load (SSR Await)
// This top-level await is handled by Nuxt's async component support.
// It ensures that data is fetched and populated into the store *before* the component renders,
// preventing hydration mismatch for the initial content.
await resolveRoute(route.path)

// CRUD
async function createNewDoc() {
    const id = documentsStore.createLocalDoc()
    await router.push(`/local/${id}`)
}

function deleteCurrentDoc() {
    const id = currentLoadedDocId.value
    if (id && !id.startsWith('/')) {
        documentsStore.deleteLocalDoc(id)
        currentLoadedDocId.value = ''

        if (documentsStore.menuOptions.length > 0) {
            const first = documentsStore.menuOptions[0]
            if (first) onSelectChange(first)
        } else {
            router.push('/')
            editorStore.loadContent('')
        }
    }
}

// Watchers

// 1. Route -> Resolve Content
watch(() => route.path, async (newPath) => {
    if (newPath === route.path && currentLoadedDocId.value) return
    await resolveRoute(newPath)
})

// 2. Menu Options -> Sync/Fallback
watch(() => documentsStore.menuOptions, async (newOptions) => {
    // Sync selection label
    if (selectedMenuItem.value) {
        const freshItem = newOptions.find(i => i.id === selectedMenuItem.value?.id)
        if (freshItem && freshItem !== selectedMenuItem.value) {
            selectedMenuItem.value = freshItem
        }
    }

    // Attempt re-resolution if nothing loaded
    if (!currentLoadedDocId.value) {
        await resolveRoute(route.path)
    }
}, { deep: false })

// 3. Persistence (Editor -> Store)
watch(() => editorStore.markdown, (newMd) => {
    if (currentLoadedDocId.value && !currentLoadedDocId.value.startsWith('/')) {
        const doc = documentsStore.localDocs.find(d => d.id === currentLoadedDocId.value)
        if (doc) {
            const titleMatch = newMd.match(/^#\s+(.*)/)
            const newTitle = titleMatch?.[1]?.trim()
            documentsStore.updateLocalDoc(doc.id, newMd, newTitle)
        }
    }
})

</script>

<template>
    <div class="flex items-center gap-2 min-w-48">
        <USelectMenu v-model="selectedMenuItem" :items="documentsStore.menuOptions" :search-input="true"
            placeholder="Select..." class="w-full min-w-[200px]" @update:model-value="onSelectChange">
            <template #default>
                <span v-if="selectedMenuItem" class="truncate">{{ selectedMenuItem.label }}</span>
                <span v-else>Select Document</span>
            </template>
            <template #item="{ item }">
                <span class="truncate">{{ item.label }}</span>
                <UBadge v-if="item.contentType === 'local'" size="xs" color="neutral" variant="subtle" class="ml-auto">
                    Local</UBadge>
            </template>
        </USelectMenu>

        <UButton icon="i-heroicons-plus" color="primary" variant="soft" title="New" @click="createNewDoc" />

        <!-- Only show delete if current doc is local (not starting with / which usually implies content path) -->
        <UButton v-if="documentsStore.currentDocId && !documentsStore.currentDocId.startsWith('/')"
            icon="i-heroicons-x-mark" color="red" variant="ghost" title="Delete" @click="deleteCurrentDoc" />
    </div>
</template>
