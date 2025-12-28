<script setup lang="ts">
import type { OutlineNode } from '../../core/types'
import type { UseEditorOutlineReturn } from '../composables/useEditorOutline'

const props = defineProps<{
  nodes: OutlineNode[]
  outline: UseEditorOutlineReturn
  depth?: number
}>()

const depth = props.depth ?? 0

function handleNodeClick (node: OutlineNode, event: MouseEvent) {
  event.stopPropagation()
  props.outline.selectNode(node.id)
}

function handleToggle (node: OutlineNode, event: MouseEvent) {
  event.stopPropagation()
  props.outline.toggleExpanded(node.id)
}

function getNodeClasses (node: OutlineNode) {
  const isFocused = props.outline.focusedId.value === node.id
  const isCut = props.outline.cutId.value === node.id

  return {
    'outline-node': true,
    'outline-node--focused': isFocused,
    'outline-node--cut': isCut,
  }
}
</script>

<template>
  <ul
    class="outline-tree"
    :class="{ 'outline-tree--nested': depth > 0 }"
  >
    <li
      v-for="node in nodes"
      :key="node.id"
      :class="getNodeClasses(node)"
      :data-depth="node.depth"
      :data-id="node.id"
    >
      <div
        class="outline-node__content"
        @click="handleNodeClick(node, $event)"
      >
        <!-- Expand/collapse toggle -->
        <button
          v-if="node.children.length > 0"
          class="outline-node__toggle"
          tabindex="-1"
          @click="handleToggle(node, $event)"
        >
          <svg
            class="outline-node__chevron"
            :class="{ 'outline-node__chevron--expanded': outline.isExpanded(node.id) }"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fill-rule="evenodd"
              d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
              clip-rule="evenodd"
            />
          </svg>
        </button>
        <span
          v-else
          class="outline-node__toggle-placeholder"
        />

        <!-- Heading text -->
        <span class="outline-node__text">
          {{ node.text }}
        </span>

        <!-- Depth indicator -->
        <span class="outline-node__depth">H{{ node.depth }}</span>
      </div>

      <!-- Children -->
      <EditorOutlineTree
        v-if="node.children.length > 0 && outline.isExpanded(node.id)"
        :nodes="node.children"
        :outline="outline"
        :depth="depth + 1"
      />
    </li>
  </ul>
</template>

<style scoped>
.outline-tree {
  list-style: none;
  margin: 0;
  padding: 0;
}

.outline-tree--nested {
  padding-left: 1rem;
}

.outline-node {
  margin: 0;
  padding: 0;
}

.outline-node__content {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.375rem 0.5rem;
  border-radius: 0.375rem;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease;
}

.outline-node__content:hover {
  background-color: var(--ui-bg-elevated, rgba(0, 0, 0, 0.1));
  /* background-color: var(--outline-hover-bg, rgba(0, 0, 0, 0.05)); */
}

.outline-node--focused > .outline-node__content {
  background-color: var(--outline-focus-bg, rgba(59, 130, 246, 0.15));
  outline: 2px solid var(--outline-focus-border, rgba(59, 130, 246, 0.5));
  outline-offset: -1px;
}

.outline-node--cut > .outline-node__content {
  opacity: 0.4;
}

.outline-node__toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  color: var(--outline-toggle-color, #6b7280);
  border-radius: 0.25rem;
  flex-shrink: 0;
}

.outline-node__toggle:hover {
  background-color: var(--ui-bg-elevated, rgba(0, 0, 0, 0.1));
}

.outline-node__toggle-placeholder {
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
}

.outline-node__chevron {
  width: 0.875rem;
  height: 0.875rem;
  transition: transform 0.15s ease;
}

.outline-node__chevron--expanded {
  transform: rotate(90deg);
}

.outline-node__text {
  flex: 1;
  font-size: 0.875rem;
  color: var(--outline-text-color, #1f2937);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.outline-node__depth {
  font-size: 0.625rem;
  font-weight: 500;
  color: var(--outline-depth-color, #9ca3af);
  background-color: var(--outline-depth-bg, rgba(0, 0, 0, 0.05));
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  flex-shrink: 0;

  .outline-node--focused > .outline-node__content & {
    background-color: var(--ui-bg-inverted, rgba(0, 0, 0, 0.65));
    color: var(--ui-text-inverted, white);
  }
}

/* Dark mode support via CSS variables */
@media (prefers-color-scheme: dark) {
  :root {
    --outline-hover-bg: rgba(255, 255, 255, 0.05);
    --outline-focus-bg: rgba(59, 130, 246, 0.2);
    --outline-focus-border: rgba(59, 130, 246, 0.6);
    --outline-toggle-color: #9ca3af;
    --outline-toggle-hover-bg: rgba(255, 255, 255, 0.1);
    --outline-text-color: #e5e7eb;
    --outline-depth-color: #6b7280;
    --outline-depth-bg: rgba(255, 255, 255, 0.05);
  }
}
</style>
