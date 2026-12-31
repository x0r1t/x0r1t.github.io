import type { CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

/**
 * Reading time in words/minute.
 * Prefers an explicit `readingTime` in frontmatter, otherwise estimates it from
 * the raw markdown body (the glob loader exposes that as `entry.body`).
 */
export function readingTime(post: Post): string {
  if (post.data.readingTime) return post.data.readingTime;

  const body = (post as { body?: string }).body ?? '';
  if (!body) return '';

  const words = body
    .replace(/```[\s\S]*?```/g, ' ') // ignore code blocks
    .replace(/`[^`]*`/g, ' ') // ignore inline code
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // keep alt text only
    .replace(/[#>*_~|-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

  const minutes = Math.max(1, Math.round(words / 220));
  return `${minutes} min read`;
}

/** Newest first, drafts excluded. */
export function sortPosts(posts: Post[]): Post[] {
  return posts
    .filter((p) => !p.data.draft)
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** All unique tags across the blog, most used first. */
export function allTags(posts: Post[]): string[] {
  const counts = new Map<string, number>();
  for (const p of posts) {
    for (const t of p.data.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** Seconds since the post was published — used for the "x days ago" hint. */
export function daysAgo(date: Date): number {
  return Math.round((Date.now() - date.valueOf()) / 86_400_000);
}
