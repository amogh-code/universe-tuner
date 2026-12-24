// Nine puzzles. Each one can only be solved by finding out how something works.
export const MISSIONS = [
  { say: 'Turn every star blue.', test: u => u.stars && u.sun.T > 10500, won: 'Squeezed harder, stars burn hotter. And hotter is bluer.' },
  { say: 'Put every star out.', test: u => !u.stars, won: 'There are at least nine ways to do that. You found one.' },
  { say: 'Make a sun that dies within a year.', test: u => u.stars && u.sun.life < 1, won: 'Big gravity makes small stars that burn through their fuel at once.' },
  { say: 'Now one that lasts a trillion years.', test: u => u.stars && u.sun.life > 1e12, won: 'A slow, gentle burn. Our own smallest stars will last that long too.' },
  { say: 'Kill the stars using only the electron.', only: ['electron'], test: u => !u.stars, won: 'About two and a half times heavier, and every atom of hydrogen falls in on itself.' },
  { say: 'Dark energy is stuck 20,000 times too strong. Bring the stars back.', set: { darkEnergy: 2e4 }, lock: ['darkEnergy'], test: u => u.stars, won: 'Lumpier beginnings. Clumps now win the race before space tears apart.' },
  { say: 'No dark matter. Get stars anyway.', set: { darkMatter: 0.01 }, lock: ['darkMatter'], test: u => u.stars, won: 'Dark matter is the scaffolding. Without it, you need much bigger ripples to start from.' },
  { say: 'One force hardly matters. Turn it right down and keep the stars.', test: u => u.stars && (u.d.weak < 0.0012), won: 'The weak force. A universe almost without it still shines.' },
  { say: 'Squeeze a planet’s year into a month.', test: u => u.stars && u.year < 30.5 / 365.25, won: 'Tighter atoms make small stars, and warm planets huddle close.' },
];
