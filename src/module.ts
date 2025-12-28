import { defineNuxtModule, createResolver, addComponentsDir, addImportsDir } from '@nuxt/kit'

// Module options TypeScript interface definition
export interface ModuleOptions {
  /** Minimum heading depth to include (default: 2, ignores H1) */
  minDepth?: number
  /** Maximum heading depth to include (default: 6) */
  maxDepth?: number
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-content-outline',
    configKey: 'contentOutline',
  },
  // Default configuration options of the Nuxt module
  defaults: {
    minDepth: 2,
    maxDepth: 6,
  },
  setup (_options, _nuxt) {
    const resolver = createResolver(import.meta.url)

    // Register components for auto-import
    addComponentsDir({
      path: resolver.resolve('./runtime/components'),
    })

    // Register composables for auto-import
    addImportsDir(resolver.resolve('./runtime/composables'))
  },
})
