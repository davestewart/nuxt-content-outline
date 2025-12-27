import { defineCollection, defineContentConfig, z } from '@nuxt/content'

export default defineContentConfig({
    collections: {
        docs: defineCollection({
            source: '**',
            type: 'page',
            schema: z.object({
                rawbody: z.string()
            })
        })
    }
})
