import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useDebouncedRefHistory } from '@vueuse/core'

export const useEditorStore = defineStore('editor', () => {
  // Content state
  const markdown = ref('')

  // History management
  const history = useDebouncedRefHistory(markdown, {
    debounce: 1000,
    capacity: 100,
  })

  const { undo: _undo, redo, canRedo, clear, commit } = history

  /**
   * Prevent undoing to an empty state after loading content
   */
  const undos = computed(() => {
    return history.undoStack.value.length - 1
  })

  const redos = computed(() => {
    return history.redoStack.value.length
  })

  const canUndo = computed(() => {
    return undos.value > 0
  })

  function undo () {
    if (canUndo.value) {
      _undo()
    }
  }

  function loadContent (newContent: string) {
    markdown.value = newContent
    clear()
    commit()
  }

  return {
    markdown,
    undo,
    redo,
    undos,
    redos,
    canRedo,
    canUndo,
    loadContent,
    history,
  }
})
