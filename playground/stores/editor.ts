import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useDebouncedRefHistory } from '@vueuse/core'

export const useEditorStore = defineStore('editor', () => {
    // Content state
    const markdown = ref('')

    // History management
    // We export the whole history object or specific methods?
    // Let's keep it simple and expose what app.vue needs.
    const history = useDebouncedRefHistory(markdown, { deep: true, debounce: 1000 })

    const { undo, redo, canUndo, canRedo, clear } = history

    /**
     * Loads new content into the editor and resets the undo history.
     * This ensures you can't undo back into the previous document.
     */
    function loadContent(newContent: string) {
        markdown.value = newContent
        // We need to wait for the watcher/ref to update? 
        // useDebouncedRefHistory usually watches the ref.
        // If we clear immediately after setting, it should set the "initial" state to this new content.
        clear()
    }

    return {
        markdown,
        undo,
        redo,
        canUndo,
        canRedo,
        loadContent,
        history // Expose full object if needed later
    }
})
