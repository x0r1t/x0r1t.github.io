import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { SITE, SEO } from '../data/site';
import { sortPosts, readingTime } from '../lib/posts';

export async function GET(context) {
  const posts = sortPosts(await getCollection('blog'));

  const site = context.site ?? new URL('https://x0r1t.github.io/');
  const siteUrl = site.href.replace(/\/$/, '');

  // Use the newest content date, not the build time, so unrelated deploys
  // don't make the feed look updated.
  const newest = posts.length
    ? Math.max(...posts.map((post) => (post.data.updatedDate ?? post.data.pubDate).valueOf()))
    : Date.now();

  return rss({
    title: `${SITE.name} — Blog`,
    description: SEO.description,
    site,
    trailingSlash: true,
    xmlns: {
      atom: 'http://www.w3.org/2005/Atom',
      blog: 'https://x0r1t.github.io/ns/blog/',
    },
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}/`,
      categories: post.data.tags,
      customData: `<blog:readingTime>${readingTime(post)}</blog:readingTime>`,
    })),
    customData: `
      <language>en-us</language>
      <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml"/>
      <lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>
    `,
  });
}
