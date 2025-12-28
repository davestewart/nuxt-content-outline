<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useEditorOutline, type UseEditorOutlineOptions } from '../composables/useEditorOutline'
import type { OutlineActionEvent } from '../../core/types'
import EditorOutlineTree from './EditorOutlineTree.vue'

const props = withDefaults(defineProps<{
  /** Minimum heading depth to show (default: 2, ignores H1) */
  minDepth?: number
  /** Maximum heading depth to show (default: 6) */
  maxDepth?: number
  /** Debounce delay for syncing external changes in ms */
  debounceMs?: number
}>(), {
  minDepth: 2,
  maxDepth: 6,
  debounceMs: 300,
})

const emit = defineEmits<{
  /** Emitted when outline changes the markdown */
  (e: 'update:modelValue', value: string): void
  /** Emitted when an action occurs */
  (e: 'action', event: OutlineActionEvent): void
}>()

const model = defineModel<string>({ required: true })

const containerRef = ref<HTMLElement | null>(null)

// Create outline composable
const outline = useEditorOutline(model, {
  minDepth: props.minDepth,
  maxDepth: props.maxDepth,
  debounceMs: props.debounceMs,
  onUpdate: (markdown: string) => {
    model.value = markdown
  },
  onAction: (event: OutlineActionEvent) => {
    emit('action', event)
  },
})

// Handle keyboard events
function onKeyDown(event: KeyboardEvent) {
  outline.handleKeyDown(event)
}

// Focus container for keyboard events
function focusContainer() {
  containerRef.value?.focus()
}

onMounted(() => {
  containerRef.value?.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  containerRef.value?.removeEventListener('keydown', onKeyDown)
})

// Expose outline API for parent components
defineExpose({
  outline,
  focusContainer,
})
</script>

<template>
  <div
    ref="containerRef"
    class="editor-outline"
    tabindex="0"
    @click="focusContainer"
  >
    <!-- Tree content -->
    <div class="editor-outline__content">
      <EditorOutlineTree
        v-if="outline.tree.value.length > 0"
        :nodes="outline.tree.value"
        :outline="outline"
      />

      <!-- Empty state -->
      <div
        v-else
        class="editor-outline__empty"
      >
        <p>No headings found.</p>
        <p class="editor-outline__empty-hint">
          Add H2-H6 headings to see the document outline.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.editor-outline {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  outline: none;
}

.editor-outline__content {
  flex: 1;
  overflow-y: auto;
  padding: 2px;
}

.editor-outline__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 2rem;
  text-align: center;
  color: var(--outline-empty-color, #6b7280);
}

.editor-outline__empty p {
  margin: 0 0 0.5rem;
}

.editor-outline__empty-hint {
  font-size: 0.75rem;
  opacity: 0.75;
}

/* Dark mode support */
@media (prefers-color-scheme: dark) {
  :root {
    --outline-bg: #1f2937;
    --outline-border: #374151;
    --outline-header-bg: #111827;
    --outline-footer-bg: #111827;
    --outline-title-color: #e5e7eb;
    --outline-empty-color: #9ca3af;
    --outline-shortcut-color: #6b7280;
    --outline-kbd-bg: #374151;
    --outline-kbd-border: #4b5563;
  }
}
</style>
