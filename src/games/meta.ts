/* Titles + goal lines for each game (shared by the curriculum and the game screens). */
export const GAME_TITLES: Record<string, string> = { balloon: 'Balloon Pop', meteor: 'Meteor Shield', mole: 'Mole Patrol', lava: 'Lava Row', race: 'Rival Race' };

export const GAME_GOAL_TEXT: Record<string, (n: number) => string> = {
  balloon: (n) => `Pop ${n} balloons`,
  meteor: (n) => `Destroy ${n} meteors`,
  mole: (n) => `Bonk ${n} moles`,
  lava: (n) => `Freeze ${n} rocks`,
  race: (n) => `Beat the ${n} wpm rival`,
};

/* Free-play key sets on the Games tab. */
export const FREE_SETS: Record<string, { label: string; chars: string; lettersOnly?: boolean }> = {
  home: { label: 'Home row', chars: 'asdfghjkl;' },
  top: { label: '+ Top row', chars: 'asdfghjkl;qwertyuiop' },
  all: { label: 'All letters', chars: 'abcdefghijklmnopqrstuvwxyz' },
  num: { label: 'Numbers', chars: '0123456789', lettersOnly: true },
  // Lava Row only (the home row is lava there)
  toprow: { label: 'Top row', chars: 'qwertyuiop' },
  reach: { label: 'Top + bottom', chars: 'qwertyuiopzxcvbnm' },
  bottomrow: { label: 'Bottom row', chars: 'zxcvbnm' },
};

/* Canvas can't read CSS custom properties, so the game palette mirrors tokens.css in sRGB. */
export const PAL = {
  ink: '#1b1f27', paper: '#fbf8ec', white: '#ffffff',
  pear: '#f2d43d', pearDeep: '#c9a92a', cyan: '#1f9ae0', coral: '#f4566b',
  mint: '#6fd895', lavender: '#b18cf0', orange: '#ff9f45',
};
