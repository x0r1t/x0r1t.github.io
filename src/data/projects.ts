// ===========================================================================
//  ✏️  Your projects. Add as many as you like — the grid handles itself.
//  `featured: true` puts a project on the home page (max 3 shown).
//  `stack[0]` is used as the headline language on the card.
// ===========================================================================

export interface Project {
  title: string;
  description: string;
  stack: string[];
  /** 'in-progress' | 'shipped' | 'archived' — colours the status dot */
  status: 'in-progress' | 'shipped' | 'archived';
  featured?: boolean;
  year: string;
  links: {
    repo?: string;
    demo?: string;
    caseStudy?: string;
  };
}

export const PROJECTS: Project[] = [
  {
    title: 'Tinypiler',
    description:
      'A toy compiler built to learn the basics of compilers.',
    stack: ['Python'],
    status: 'shipped',
    featured: true,
    year: '2026',
    links: { repo: 'https://github.com/x0r1t/Tinypiler' },
  },
  {
    title: 'Bootloader',
    description:
      'an x86 bootloader written from scratch in assembly',
    stack: ['C', 'x86-assembly'],
    status: 'shipped',
    featured: true,
    year: '2026',
    links: { repo: 'https://github.com/x0r1t/bootloader' },
  },
  {
    title: 'dotfiles',
    description:
      'linux dots',
    stack: ['Bash', 'CSS', 'kdl'],
    status: 'shipped',
    featured: true,
    year: '2026',
    links: { repo: 'https://github.com/x0r1t/dotfiles' },
  },
  ];
