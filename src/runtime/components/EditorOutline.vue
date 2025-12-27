<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useEditorOutline, type UseEditorOutlineOptions } from '../composables/useEditorOutline'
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
  /** Emitted when user clicks a heading to scroll */
  (e: 'scrollTo', sectionId: string, headingText: string, line?: number): void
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
  onScrollTo: (sectionId: string, headingText: string, line?: number) => {
    emit('scrollTo', sectionId, headingText, line)
  },
})

// Handle keyboard events
function onKeyDown (event: KeyboardEvent) {
  outline.handleKeyDown(event)
}

// Focus container for keyboard events
function focusContainer () {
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
    <!-- Header -->
    <div class="editor-outline__header">
      <h3 class="editor-outline__title">Outline</h3>
    </div>

    <!-- Tree content -->
    <div class="editor-outline__content">
      <EditorOutlineTree
        v-if="outline.tree.value.length > 0"
        :nodes="outline.tree.value"
        :outline="outline"
      />

      <!-- Empty state -->
      <div v-else class="editor-outline__empty">
        <p>No headings found.</p>
        <p class="editor-outline__empty-hint">
          Add H2-H6 headings to see the document outline.
        </p>
      </div>
    </div>

    <!-- Footer with keyboard shortcuts -->
    <div class="editor-outline__footer">
      <div class="editor-outline__shortcuts">
        <span class="editor-outline__shortcut">
          <kbd>↑↓</kbd> Navigate
        </span>
        <span class="editor-outline__shortcut">
          <kbd>⌘↑↓</kbd> Move
        </span>
        <span class="editor-outline__shortcut">
          <kbd>⌘←→</kbd> Level
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.editor-outline {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--outline-bg, #ffffff);
  border: 1px solid var(--outline-border, #e5e7eb);
  border-radius: 0.5rem;
  overflow: hidden;
}

.editor-outline:focus {
  outline: none;
  border-color: var(--outline-focus-border, #3b82f6);
  box-shadow: 0 0 0 3px var(--outline-focus-ring, rgba(59, 130, 246, 0.2));
}

.editor-outline__header {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--outline-border, #e5e7eb);
  background-color: var(--outline-header-bg, #f9fafb);
}

.editor-outline__title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--outline-title-color, #374151);
}

.editor-outline__content {
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem;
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

.editor-outline__footer {
  padding: 0.5rem 1rem;
  border-top: 1px solid var(--outline-border, #e5e7eb);
  background-color: var(--outline-footer-bg, #f9fafb);
}

.editor-outline__shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  font-size: 0.625rem;
  color: var(--outline-shortcut-color, #9ca3af);
}

.editor-outline__shortcut {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.editor-outline__shortcut kbd {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.25rem;
  font-family: inherit;
  font-size: 0.625rem;
  font-weight: 500;
  background-color: var(--outline-kbd-bg, #e5e7eb);
  border-radius: 0.25rem;
  border: 1px solid var(--outline-kbd-border, #d1d5db);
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
