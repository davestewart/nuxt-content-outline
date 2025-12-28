# Nuxt Content Outline

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]
[![Nuxt][nuxt-src]][nuxt-href]

> Edit and organise markdown files via an outline view component

![screenshot](screenshot.png)

<!--
- [✨ &nbsp;Release Notes](/CHANGELOG.md)
- [🏀 Online playground](https://stackblitz.com/github/davestewart/nuxt-content-outline?file=playground%2Fapp.vue)
-->

## Instructions

### Installation

Install and add the module to your Nuxt project:

```bash
nuxi module add nuxt-content-outline
```

### Configuration

Optionally configure the module in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: ['nuxt-content-outline'],
  contentOutline: {
    // Module options
  }
})
```

## Usage

Add the module to a page where you're editing markdown content.

```vue
<template>
  <ContentOutline
    v-model="markdown"
    @action="onOutlineAction"
  />
  <textarea v-model="markdown" ... />
</template>

<script>
// outline and markdown editor share the same content
const markdown = ref('')

// handle events from the outline
function onOutlineAction({ type, line }) {
  if (type === 'select') {
    // Move cursor to line
  }
}
</script>
```

In the example above, the `ContentOutline` component is bound to a `markdown` variable using `v-model`. You can replace the `textarea` with any markdown editor of your choice.

The `markdown` value is expected to be a string containing the full markdown content.

### Events

To handle user interactions, listen for the `action` event emitted by the `ContentOutline` component.

```vue
<ContentOutline @action="onOutlineAction" />
```

The `action` event provides a payload with the following structure:
```ts
{
  type: 'select', // Type of action
  line: number    // Line number of the selected section
}
```

Event types are:

- `select`: Emitted when a section is selected
- `move`: Emitted when a section is moved up
- `promote`: Emitted when a heading or section is promoted
- `demote`: Emitted when a heading or section is demoted
- `delete`: Emitted when a section is deleted

### Undo and redo

The outline component does not provide any undo or redo functionality. You should implement this yourself in your editor component, and the outline will update when the content changes.

## Keyboard shortcuts

Navigation:

- `Up`: Move selection up
- `Down`: Move selection down
- `Enter` / `Click`: Emits `select` event

Manipulation:

- `Cmd+Up`: Move section up
- `Cmd+Down`: Move section down

Heading adjustment:

- `Cmd+Left`: Promote heading
- `Cmd+Right`: Demote heading
- `Cmd+Shift+Left`: Promote heading and subheadings
- `Cmd+Shift+Right`: Demote heading and subheadings

Clipboard:

- `Cmd+X`: Cut section
- `Cmd+V`: Paste section
- `Escape`: Cancel cut

Deletion:

- `Delete` / `Backspace`: Delete section

## Contribution

<details>
  <summary>Local development</summary>

  ```bash
  # Install dependencies
  npm install
  
  # Generate type stubs
  npm run dev:prepare
  
  # Develop with the playground
  npm run dev
  
  # Build the playground
  npm run dev:build
  
  # Run ESLint
  npm run lint
  
  # Run Vitest
  npm run test
  npm run test:watch
  
  # Release new version
  npm run release
  ```

</details>


<!-- Badges -->
[npm-version-src]: https://img.shields.io/npm/v/nuxt-content-outline/latest.svg?style=flat&colorA=020420&colorB=00DC82
[npm-version-href]: https://npmjs.com/package/nuxt-content-outline

[npm-downloads-src]: https://img.shields.io/npm/dm/nuxt-content-outline.svg?style=flat&colorA=020420&colorB=00DC82
[npm-downloads-href]: https://npm.chart.dev/nuxt-content-outline

[license-src]: https://img.shields.io/npm/l/nuxt-content-outline.svg?style=flat&colorA=020420&colorB=00DC82
[license-href]: https://npmjs.com/package/nuxt-content-outline

[nuxt-src]: https://img.shields.io/badge/Nuxt-020420?logo=nuxt
[nuxt-href]: https://nuxt.com
