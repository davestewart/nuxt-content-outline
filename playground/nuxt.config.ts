export default defineNuxtConfig({
  modules: [
    '../src/module',
    '@nuxt/content',
    '@nuxt/ui',
    '@pinia/nuxt',
  ],

  contentOutline: {
    minDepth: 2,
    maxDepth: 6,
  },

  content: {
    // Disabling experimental features to stabilize dev build
    // experimental: {
    //   nativeSqlite: true,
    // },
  },

  css: ['~/assets/css/main.css'],

  devtools: { enabled: true },

  compatibilityDate: '2024-11-01',
})
