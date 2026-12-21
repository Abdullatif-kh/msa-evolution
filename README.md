# MSA Evolution

**An interactive 3D lesson, in English and Arabic, that explains how a genetic algorithm solves multiple sequence alignment (MSA).**

I built this site to teach my classmates how the algorithm works, as part of an Algorithms and Complexity course. It walks through one tiny example from the first random guess to the final answer, then lets you run the real algorithm (100 individuals, 50 generations) on your own sequences.

![Hero](docs/01-hero.webp)

## Credit and copyright

The algorithm taught here is **not mine**. It was developed by **Manish Kumar** and published as:

> Kumar M. *An enhanced algorithm for multiple sequence alignment of protein sequences using genetic algorithm.* EXCLI Journal 2015;14:1232-1255. [doi:10.17179/excli2015-302](https://doi.org/10.17179/excli2015-302)

The paper is open access under CC BY 4.0. All rights to the algorithm belong to its author. This project is an independent teaching aid, not affiliated with the author or the journal. The explanation, the worked example, the code and the 3D scenes are my own work.

Also used: the PAM250 substitution matrix (Dayhoff et al.), [Three.js](https://threejs.org) (MIT, vendored in `assets/vendor`), and the fonts Inter, Archivo, JetBrains Mono and Almarai (SIL OFL, in `assets/fonts`).

## Why a lesson and not just a report

Reading the algorithm is easy; seeing it is what makes it click. Every part of the algorithm that stores something is drawn as something you can look at:

- **The population** is a set of alignment boards.
- **Parents and children** are literal stacks, and you watch boards leave one stack and join the next generation.
- **Random draws** are a gauge: the roll lands on one side of the threshold or the other.
- A **memory panel** beside the scene shows exactly what the computer holds at that step.

Each of the nine levels ends with a short question, and a star counter turns the lesson into a small game.

| | |
|---|---|
| ![Scoring](docs/02-scoring.webp) | ![Crossover](docs/03-crossover.webp) |
| ![Mutation](docs/04-mutation.webp) | ![Stacks](docs/05-stacks.webp) |

## What is in the lesson

1. **The puzzle**: why we insert gaps.
2. **The scoreboard**: PAM250 pair scores and the gap rules (letter-gap −2, gap-letter −3, gap-gap −1). Pick any two letters and see their score.
3. **Start**: build random alignments, width 1.2 × the longest sequence.
4. **Fitness**: sum-of-pairs, column by column, with the running total.
5. **Parents**: sort and pick the best.
6. **Crossover**: the 0.8 roll, then Operator I (vertical cut) or II (horizontal cut).
7. **Mutation**: the 0.01 roll, then all four operators (Exchange, Reverse, Position, Inverse) are tried and the best is kept.
8. **Next generation**: 60% best parents, 40% best children, shown as stacks.
9. **Stop and answer**.

The worked example (S1 = AGCT, S2 = AGRT, S3 = ACRT) is the one I computed by hand for the course report. `node tools/verify.mjs` checks the code against every number in it: fitness 13 / 7 / −1, column totals, both crossover children, and the four mutation results (15, 5, 7, −10).

## The playground

![Playground](docs/06-playground.webp)

The real algorithm on your own sequences (2 to 6, up to 40 letters), with sliders for population, generations, crossover and mutation probability, a seed so runs can be repeated, and a 3D wall where each bar is one alignment and each row is one generation. A **hybrid start** option and a **Compare** button plot the random start against a start seeded with a progressive alignment.

## Complexity analysis

The site includes the complexity analysis from the course work, with a calculator.

With N sequences, alignment length L, population P and G generations, fitness is the expensive step: **O(P · N² · L)** per generation.

| Case | Bound |
|---|---|
| Best | Ω(P · N² · L) |
| Worst | O(G · P · N² · L) |
| Average | Θ(G · P · N² · L), with about 35 generations in our analysis |

The improvement idea seeds 20% of the first generation with a progressive alignment (pairwise scores O(N²L²), guide tree O(N³), merge O(NL²)) and keeps 80% random. If it converges in about 11 generations instead of 35, the start-up cost pays for itself. The 35 and 11 are assumptions of the analysis, not measurements.

![Complexity](docs/07-complexity.webp)

## Arabic and phones

The whole site switches to Arabic (right to left) with one button; numbers and sequences stay left to right. It works on phones and tablets, caches everything for offline use, and loads its fonts and 3D library once at start.

| | |
|---|---|
| ![Arabic](docs/08-arabic.webp) | ![Phone](docs/09-phone.webp) |

## Where this differs from the paper

The paper leaves a few things open. My choices, all in `assets/js/ga.js`:

- **Pairing parents**: after sorting, rank 1 with 2, 3 with 4, and so on.
- **Mutation repair**: the sandbox rejects a mutation result that would reorder a sequence's letters. The guided lesson uses the report's example as written.
- **Empty columns**: columns containing only gaps are dropped after crossover.
- **Hybrid start**: a center-star progressive alignment stands in for a full guide tree. This is my improvement idea, not part of the paper.

This site explains the algorithm; it does not re-run the paper's BAliBASE benchmarks.

## Run it

No build step. Serve the folder with any static server and open it:

```
python -m http.server 8000
```

Then visit `http://localhost:8000`. It needs a browser with WebGL.

## Structure

```
index.html            page
sw.js                 offline cache
assets/css            styles
assets/js/ga.js       the algorithm (no DOM)
assets/js/lesson.js   nine guided levels
assets/js/play.js     playground
assets/js/three-kit.js  3D boards, stage, tweens
assets/js/content.js  text sections and the calculator
tools/verify.mjs      checks ga.js against the worked example
```

## License

Code and lesson: MIT (see `LICENSE`). The algorithm belongs to its author, see Credit above.
