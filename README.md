# Universe Tuner

**Turn up gravity.** Eight dials change the numbers nature runs on. See if stars still form, what colour they are, and how long they last.

Live: https://amogh-code.github.io/universe-tuner/

Built by Amogh Sai Krishnan. More: [All my cool projects](https://amogh-code.github.io/)

![A cloud of gas falls in and lights up](shots/cloud.jpg)

There is no server and no AI. Everything is worked out in the browser.

## The dials

Gravity, electric force, strong force, weak force, electron weight, dark energy, dark matter, and the size of the Big Bang's ripples. The lit part of each dial has stars, in the colour they would be. It is worked out again whenever another dial moves.

## The four questions

1. **Atoms.** Is any hydrogen left after the first minutes, and does it hold together?
2. **Clumps.** Does matter gather before dark energy pulls it apart?
3. **Cools.** Can a clump lose its heat and fall in, without all of it ending in black holes?
4. **Lights.** Does a shrinking ball of gas get hot enough to burn before crowded electrons hold it up?

## How well it does

| | Here | Known |
|---|---|---|
| Lightest star | 0.097 Suns | about 0.08 |
| Life of a star like the Sun | 12.8 billion years | about 10 |
| Helium after the Big Bang | within 10% | 24.7% |
| Age of our universe | within 2% | 13.8 billion years |
| Gravity a million times stronger, same gas, a billionth of the Sun's mass | 9,600 years | about 10,000 (Martin Rees) |

Our stars from 0.1 to 100 Suns match measured or detailed-model light to within 35%. In play, "their sun" at a million times gravity lasts about eight years, not 10,000, because that universe also makes far more helium and its smallest stars are heavier.

## Limits

- The star model is a simple one: a ball of gas with one shape, burning evenly. It is tuned to match our own stars.
- Published limits for gravity run from about 200,000 to 10 million times ours for stars burning hydrogen. This one also lets stars burn helium, which goes further. Treat anything past a million as a best guess.
- The weights of the proton and the quarks stay fixed.
- The lit share of the map is not a probability.
- The moving web and cloud are for seeing. They don't decide the answer.

## Files

- `js/engine.js` the four questions. `js/stars.js` the star. `js/cosmos.js` the Big Bang, clumps and cooling. `js/constants.js` measured values
- `js/gravity.js` particle gravity on the graphics chip. `js/view.js` draws it
- `js/app.js` the page. `js/dial.js` the dials. `js/worker.js` lights them. `js/missions.js` the puzzles. `js/sound.js` the hiss

Run it: `npx serve .` No build step. Test it: `npm test`. Play the whole page by script: `npm run play` (needs Playwright).

## Sources

- [Stars in other universes](https://arxiv.org/abs/0807.3697), Fred Adams, 2008
- [The degree of fine-tuning in our universe, and others](https://arxiv.org/abs/1902.03928), Fred Adams, 2019
- [Binding the diproton in stars](https://arxiv.org/abs/1512.06090), Luke Barnes, 2015
- [On the habitability of universes without stable deuterium](https://arxiv.org/abs/1612.04741), Adams and Grohs, 2016
- [Ab initio calculation of the neutron-proton mass difference](https://arxiv.org/abs/1406.4088), Borsanyi and others, 2015
- [Dimensionless constants, cosmology and other dark matters](https://arxiv.org/abs/astro-ph/0511774), Tegmark, Aguirre, Rees and Wilczek, 2006
- Just Six Numbers, Martin Rees, 1999
- [Radio Canada](https://github.com/googlefonts/radiocanadafonts) typeface (OFL). The licence is next to the file.

## The start page

`index.html` is the start page. It is written by [`start/make.mjs`](https://github.com/amogh-code/amogh-code.github.io/tree/main/start) in the home page repo, so change it there. Links with a `?` or `#` skip straight to `play.html`.
