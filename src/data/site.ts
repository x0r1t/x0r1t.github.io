// ===========================================================================
//  ✏️  EDIT THIS FILE FIRST — everything personal lives here.
// ===========================================================================

export const SITE = {
  name: 'x0r1t',
  /** Shown in the nav logo and behind the home page hero */
  role: 'Computer Science Student',
  /** One-liner used in <meta description> and under your name on the home page */
  tagline:
    'Systems | Reverse Engineering | Cryptography',

  /** Short word shown large behind the home page hero */
  welcome: 'Welcome, hooman :3',

  /** The short line at the very bottom of the home page hero */
  greeting: 'Hi, I am x0r1t!',

  /** Longer "about me" paragraphs. 2–3 sentences works well. */
  bio: [
    'I am a pre-final year Computer Engineering student interested in Cybersecurity and Systems Engineering. I mostly do it by reading technical research, trying to build things from the first principles and sometimes breaking them.',
  ],

  // --- Socials ---
  socials: [
    { label: 'GitHub', href: 'https://github.com/x0r1t', icon: 'github' },
    { label: 'X / Twitter', href: 'https://x.com/0xfusedvani', icon: 'x' },
  ],

  copyright: `© ${new Date().getFullYear()} x0r1t`,
};

/** Keywords used for <meta> tags and JSON-LD */
export const SEO = {
  title: 'x0r1t',
  description:
    'Portfolio of x0r1t, a Computer Engineering student learning Cybersecurity and Systems Engineering.',
  keywords: [
    'x0r1t',
    'portfolio',
    'computer engineering student',
    'systems programmer',
    'cybersecurity',
    'open source',
  ],
  // ✏️  Drop a 1200×630 PNG at public/images/og.png (or change this path).
  //     Most social platforms refuse SVG here, so a real PNG is worth the 30 seconds.
  ogImage: '/images/og.png',
};
