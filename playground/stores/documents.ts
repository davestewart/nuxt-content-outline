import { defineStore, skipHydrate } from 'pinia'
import { computed, watch, ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { useAsyncData, queryCollection, useRouter, useRoute } from '#imports'
import { useEditorStore } from './editor'

export interface LocalDoc {
    id: string
    title: string
    body: string
    updatedAt: number
}

export interface MenuOption {
    id: string
    label: string
    contentType: 'content' | 'local'
    path?: string // for content docs
    url: string
}

export const useDocumentsStore = defineStore('documents', () => {
    // --- State ---

    // 1. Content Docs (Server/File System)
    const { data: contentDocs } = useAsyncData('docs', () => queryCollection('docs').select('path', 'title').all())

    // 2. Local Docs (Local Storage)
    const localDocs = useLocalStorage<LocalDoc[]>('nuxt-content-outline-local-docs', [])

    // --- Getters ---

    const menuOptions = computed<MenuOption[]>(() => {
        const content = (contentDocs.value || []).map(d => ({
            id: d.path,
            label: d.title || d.path,
            contentType: 'content' as const,
            path: d.path,
            url: `/content${d.path}`
        }))

        const local = localDocs.value.map(d => ({
            id: d.id,
            label: d.title || 'Untitled',
            contentType: 'local' as const,
            url: `/local/${d.id}`
        }))

        return [...content, ...local]
    })

    // --- Actions ---

    // CRUD for Local Docs
    function createLocalDoc(): string {
        const id = Math.random().toString(36).substring(2, 9)
        const title = 'New Document'
        const body = `# ${title}\n\n## Introduction\n\nStart typing here...`

        localDocs.value.push({ id, title, body, updatedAt: Date.now() })
        return id
    }

    function deleteLocalDoc(id: string) {
        localDocs.value = localDocs.value.filter(d => d.id !== id)
    }

    function updateLocalDoc(id: string, newBody: string, newTitle?: string) {
        const idx = localDocs.value.findIndex(d => d.id === id)
        if (idx !== -1) {
            const doc = localDocs.value[idx]
            if (!doc) return

            // Only update if changed
            if (doc.body !== newBody || (newTitle && doc.title !== newTitle)) {
                localDocs.value[idx] = {
                    ...doc,
                    body: newBody,
                    title: newTitle || doc.title,
                    updatedAt: Date.now()
                }
            }
        }
    }

    // content resolution
    async function resolveContent(type: 'local' | 'content', id: string) {
        // 1. Local Doc
        if (type === 'local') {
            const doc = localDocs.value.find(d => d.id === id)
            if (doc) {
                return {
                    type: 'local' as const,
                    doc,
                    body: doc.body,
                    id: doc.id
                }
            }
        }

        // 2. Content Doc
        if (type === 'content') {
            const path = id // ID for content is the path
            // Check if it exists in our menu first to avoid unnecessary queries
            const contentItem = menuOptions.value.find(d => d.contentType === 'content' && d.path === path)

            // We allow fetching even if not in menu (e.g. hidden docs?), but mostly it should be there.
            // Direct query to avoid Nuxt context issues with useAsyncData/runWithContext in async actions.
            // Pinia (via @pinia/nuxt) handles the hydration of the store state, so we don't need manual
            // hydration via useAsyncData here.
            try {
                const data = await queryCollection('docs').path(path).first()
                if (data) {
                    return {
                        type: 'content' as const,
                        doc: data,
                        body: data.rawbody?.trim() || '',
                        id: path
                    }
                }
            } catch (e) {
                console.error('Failed to resolve content:', e)
            }
        }

        return null
    }

    // 3. Current Active Doc ID (Shared State)
    const currentDocId = ref<string>('')

    // --- Logic & Synchronization ---
    const editorStore = useEditorStore()
    const router = useRouter()
    const route = useRoute()

    // Action: Load content based on route path
    async function loadFromRoute(path?: string) {
        const targetPath = path || route.path
        let type: 'content' | 'local' | null = null
        let id = ''

        if (targetPath.startsWith('/content')) {
            type = 'content'
            id = targetPath.substring('/content'.length) || '/'
        } else if (targetPath.startsWith('/local/')) {
            type = 'local'
            id = targetPath.substring('/local/'.length)
        }

        if (type && id) {
            const result = await resolveContent(type, id)
            if (result) {
                // Only load if changed
                if (currentDocId.value !== result.id) {
                    editorStore.loadContent(result.body)
                    currentDocId.value = result.id
                }
                return
            }
        }

        // Fallback: If root or invalid, redirect to first available
        if (targetPath === '/') {
            // Prefer 'index' if available (e.g. /content/index)
            // Otherwise first available
            if (menuOptions.value.length > 0) {
                const first = menuOptions.value[0]
                if (first) {
                    await router.replace(first.url)
                    // We need to actually load it too, since replace might not trigger watcher immediately if same tick
                    // Or let the router watcher handle it? 
                    // Better to just recursively call loadFromRoute with new path?
                    // Actually, router.replace changes the route, so the watcher in App.vue should fire.
                    // But for SSR, we might need to await it.
                    // Let's just return here.
                    return
                }
            }
        }
    }

    // Watcher: Handle Navigation (Centralized)
    watch(() => route.path, async (newPath) => {
        if (newPath !== route.path) return // redundancy check
        await loadFromRoute(newPath)
    })

    // Persistence: Save local doc changes
    watch(() => editorStore.markdown, (newMd) => {
        const currentId = currentDocId.value
        if (currentId) {
            // Only update if it exists in local docs (ignoring content docs)
            updateLocalDoc(currentId, newMd)
        }
    })

    return {
        contentDocs,
        localDocs: skipHydrate(localDocs),
        menuOptions,
        currentDocId,
        createLocalDoc,
        deleteLocalDoc,
        updateLocalDoc,
        resolveContent,
        loadFromRoute
    }
})
