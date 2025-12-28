export default defineNuxtConfig({
  modules: [
    '../src/module',
    '@nuxt/content',
    '@nuxt/ui',
    '@pinia/nuxt',
  ],

  devtools: { enabled: true },

  css: ['~/assets/css/main.css'],

  content: {
    // Disabling experimental features to stabilize dev build
    // experimental: {
    //   nativeSqlite: true,
    // },
  },

  compatibilityDate: '2024-11-01',

  contentOutline: {
    minDepth: 2,
    maxDepth: 6,
  },
})
