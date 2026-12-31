// ===========================================================================
//  ✏️  The toolkit, grouped. Rendered as a plain list — no cards.
// ===========================================================================

export interface SkillGroup {
  title: string;
  items: string[];
}

export const SKILLS: SkillGroup[] = [
  {
    title: 'Languages',
    items: [ 'Python', 'C/C++', 'x86-assembly', 'Lua', 'Bash', 'Nix' ],
  },
  {
    title: 'Tools',
    items: ['git' , 'GDB', 'Pwndbg', 'Ghidra', 'Neovim' ],
  },
  {
    title: 'Operating systems',
    items: ['Arch linux', 'NixOS'],
  },
];
