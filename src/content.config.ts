import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/**
 *  THE BLOG
 *  ---------
 *  Drop a new `.md` file in `src/content/blog/` and it shows up on /blog
 *  automatically. Filename becomes the URL:
 *     my-post.md            ->  /blog/my-post/
 *     notes/rig-setup.md    ->  /blog/notes/rig-setup/
 *
 *  Create one with:  npm run new -- "My Post Title"
 */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
    /** Optional manual override, e.g. "6 min read". Auto-calculated if omitted. */
    readingTime: z.string().optional(),
  }),
});

export const collections = { blog };
