export default defineNuxtConfig({
  modules: [
    '../src/module',
    '@nuxt/content',
    '@nuxt/ui',
  ],

  contentOutline: {
    minDepth: 2,
    maxDepth: 6,
  },

  content: {
    experimental: {
      nativeSqlite: true,
    },
  },

  devtools: { enabled: true },

  compatibilityDate: '2025-01-01',
})
