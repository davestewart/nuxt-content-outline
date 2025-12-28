<script setup lang="ts">
import { ref } from 'vue'
import { useEditorStore } from '../stores/editor'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const textareaRef = ref<HTMLTextAreaElement | null>(null)
const mirrorRef = ref<HTMLTextAreaElement | null>(null)

const editorStore = useEditorStore()

function handleKeydown (e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && !e.altKey) {
    if (e.key === 'z') {
      e.preventDefault()
      if (e.shiftKey) {
        editorStore.redo()
      }
      else {
        editorStore.undo()
      }
    }
  }
}

function scrollToLine (line: number) {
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
  const lines = props.modelValue.split('\n')
  // Take lines before the target line (line - 1 because line is 1-indexed)
  const contentBefore = lines.slice(0, line - 1).join('\n')

  // Set content to mirror
  mirror.textContent = contentBefore

  // Calculate position
  // mirror.scrollHeight includes padding-top + content + padding-bottom.
  // We want to scroll to the top of the *next* line, which starts at (padding-top + content).
  // So we subtract the padding-bottom of the mirror to align exactly.
  const paddingBottom = Number.parseFloat(style.paddingBottom) || 0
  const scrollTop = mirror.scrollHeight - paddingBottom - paddingBottom

  textarea.scrollTo({
    top: scrollTop,
    behavior: 'smooth',
  })
}

defineExpose({
  scrollToLine,
})
</script>

<template>
  <div class="playground__editor">
    <div class="playground__editor-wrapper flex">
      <textarea
        ref="textareaRef"
        :value="modelValue"
        class="playground__textarea-el"
        @keydown="handleKeydown"
        @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      />
      <!-- Mirror div for scroll calculations -->
      <textarea
        ref="mirrorRef"
        class="playground__mirror"
        aria-hidden="true"
      />
    </div>
  </div>
</template>

<style scoped>
.playground__editor {
  background-color: white;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.playground__editor-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  position: relative;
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
  box-sizing: border-box;
  /* Match textarea default */
  resize: none;
}

/* Dark mode */
@media (prefers-color-scheme: dark) {
  .playground__editor {
    background-color: #1f2937;
    border-color: #374151;
  }
}
</style>
