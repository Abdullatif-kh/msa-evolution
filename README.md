# MSA Evolution

**A hands-on 3D game, in English and Arabic, that teaches how a genetic algorithm solves multiple sequence alignment (MSA). You do every step of the algorithm yourself before the computer does it for you.**

I built it to explain the algorithm to my classmates in an Algorithms and Complexity course. It opens with a short introduction to the problem, then takes you through nine full-screen levels. Each level is *watch, then your turn*: the board shows one step, then hands you the pieces.

![Introduction](docs/01-intro.webp)

**Play it:** https://msa.abdullatifkh.com

## Credit and copyright

The algorithm taught here is **not mine**. It was developed by **Manish Kumar** and published as:

> Kumar M. *An enhanced algorithm for multiple sequence alignment of protein sequences using genetic algorithm.* EXCLI Journal 2015;14:1232-1255. [doi:10.17179/excli2015-302](https://doi.org/10.17179/excli2015-302)

The paper is open access under CC BY 4.0. All rights to the algorithm belong to its author. This project is an independent teaching aid, not affiliated with the author or the journal. The game design, the worked example, the code and the 3D scenes are my own work.

Also used: the PAM250 matrix (Dayhoff et al.), [Three.js](https://threejs.org) (MIT, vendored in `assets/vendor`), the fonts [Geologica](https://fonts.google.com/specimen/Geologica) and [IBM Plex Sans Arabic](https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic) (SIL OFL), and the cytochrome c sequences on the first page from [UniProt](https://www.uniprot.org) (P99999, P67881, P84029, P00044, P00068; CC BY 4.0).

## How the game teaches

A first version of this site was an explainer with quiz questions, and it taught very little. This version follows a different rule: **nobody answers questions, everybody moves pieces.** The board gives the feedback, and every level has one thing you must achieve with your hands.

| Level | You do | What it teaches |
|---|---|---|
| 1. Line them up | Slide letters into gaps until three columns turn green | Why sequences need gaps |
| 2. Score it | Slide letters to push the fitness from −28 to 15 or more; tap a column to see its pair scores | Sum-of-pairs fitness, PAM250, gap penalties |
| 3. Choose parents | Drag the two best of four boards into the Parents box | Selection (best 60%) |
| 4. Crossover | Drag a cut handle across the parents and watch the children's fitness change; switch between the two operators | Crossover I and II |
| 5. Mutation | Try the four operators on a child and keep the best one | Exchange, Reverse, Position, Inverse |
| 6. Next generation | Drag boards into the next-generation stack: best 2 parents and best 2 children | The 60/40 rule |
| 7. Evolve it | Watch a real run build up as a 3D wall and press Stop when it stops improving | Convergence and stopping rules |
| 8. What it costs | Move three sliders and see the cost as a 3D block until the head start (the hybrid) loses | Complexity |
| 9. Lab | Run the real algorithm on your own sequences | Everything together |

The first lesson step of each level is performed *for* you (watch), the second is yours (play). The levels use the paper's worked example (S1 = AGCT, S2 = AGRT, S3 = ACRT), computed by hand in the course report. `node tools/verify.mjs` checks the engine against every number in it: fitness 13 / 7 / −1, both crossover children (7 and 13), and the four mutation results (15, 5, 7, −10).

| | |
|---|---|
| ![Line them up](docs/03-line-them-up.webp) | ![Score it](docs/04-score-it.webp) |
| ![Choose parents](docs/05-choose-parents.webp) | ![Crossover](docs/06-crossover.webp) |
| ![Mutation](docs/07-mutation.webp) | ![Next generation](docs/08-next-generation.webp) |
| ![Evolve it](docs/09-evolve.webp) | ![What it costs](docs/10-cost.webp) |
| ![Watch, then your turn](docs/02-watch.webp) | ![Level complete](docs/11-level-complete.webp) |

### Stars

Every level shows its star rule while you play, and the finish card explains the stars you got and what the next one needs. One measurable number per level: moves (levels 1, 4, 8), fitness reached (2), wrong picks (3, 5, 6) or generations the run sat stuck before you stopped it (7). Hints are free.

### Design choices

- **Colour carries one meaning each**: blue guides and selects, green is good, amber is a gap, red is bad.
- **The 3D is interactive**: orbit by dragging, double-click to reset, drag letters, boards and cut handles.
- **One bar at the top of the game**: the nine steps, language, and day or night. Levels unlock as you finish them.
- **The colours come from biology**: the four traces of a sequencing chart, on pale leaf green by day and deep green by night. The same four mark the bases of the DNA strand on the first page.
- **The first page never waits.** It is complete without Three.js. The game loads quietly behind it, and a service worker keeps everything for offline play.

## The course report

The game grew out of a course project for *CCS 3302, Algorithms and Complexity* at the Islamic University of Madinah. The report describes the algorithm in my own words, traces the worked example by hand, proposes a hybrid progressive-plus-genetic start, and analyses the complexity. Names and personal details have been removed.

- [Report (PDF)](report/MSA-Genetic-Algorithm-Report.pdf)
- [Report (Word, editable)](report/MSA-Genetic-Algorithm-Report.docx)

The report and the game explain the same paper, so the credit above applies to both.

## Complexity analysis

With N sequences, alignment length L, population P and G generations, scoring is the expensive step: **O(P · N² · L)** per generation.

| Case | Bound |
|---|---|
| Best | Ω(P · N² · L), converges in one generation |
| Worst | O(G · P · N² · L), all 50 generations |
| Average | Θ(G · P · N² · L), about 35 generations assumed |

The improvement idea seeds 20% of the first generation with a progressive alignment (pairwise scores O(N²L²), guide tree O(N³), merge O(NL²)). If it converges in about 11 generations instead of 35 the start-up cost pays for itself, until the sequences are long and the population small. Level 8 lets you find that crossover point. The 35 and 11 are assumptions of the analysis, not measurements.

## Arabic and phones

One button switches the whole game to Arabic (right to left); numbers and sequences stay left to right. Another switches between day and night. Layouts adapt to phones.

| | |
|---|---|
| ![Arabic](docs/12-arabic.webp) | ![Phone](docs/13-phone.webp) |

## Where this differs from the paper

The paper leaves a few things open. My choices are in `assets/js/ga.js`:

- **Pairing parents**: after sorting, rank 1 with 2, 3 with 4, and so on.
- **Mutation repair**: the lab rejects a mutation that would reorder a sequence's letters.
- **Empty columns**: columns made only of gaps are dropped after crossover.
- **Hybrid start**: a centre-star progressive alignment stands in for a full guide tree. This is my idea, not the paper's.

This project explains the algorithm; it does not re-run the paper's BAliBASE benchmarks.

## Run it

No build step. Serve the folder with any static server:

```
python -m http.server 8000
```

Then open `http://localhost:8000` in a browser with WebGL. Handy URL options: `?lang=ar`, `?level=4`, `?unlock`.

## Structure

```
index.html              introduction page and game shell
sw.js                   offline cache
assets/css/styles.css   styles
assets/js/app.js        the first page, language, progress and Start
assets/js/dna.js        the DNA strand (plain canvas)
assets/js/theme.js      day and night
assets/js/play.js       loads the game
assets/js/ga.js         the algorithm (no DOM)
assets/js/board3d.js    3D stage and boards (Three.js)
assets/js/game.js       level runner and dock
assets/js/levels-a.js   levels 1-4
assets/js/levels-b.js   levels 5-9
assets/js/run.js        the generation wall and chart
assets/js/kit.js        shared helpers
tools/verify.mjs        checks ga.js against the worked example
tools/version.py        checks and raises the version number
wrangler.jsonc          hosting on Cloudflare
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to change things, and [CHANGELOG.md](CHANGELOG.md) lists what changed.

## License

Code: MIT (see `LICENSE`). The algorithm belongs to its author, see Credit above.
