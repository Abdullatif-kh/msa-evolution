# Contributing

Ideas, corrections and pull requests are welcome. The site is plain HTML, CSS and JavaScript: there is nothing to install and nothing to build.

## Start

```bash
git clone https://github.com/Abdullatif-kh/msa-evolution.git
cd msa-evolution
python -m http.server 8000
```

Open http://localhost:8000. Add `?unlock` to open every level, or `?level=4` to start at one.

## Where things are

| To change | Open |
|---|---|
| The first page | `index.html` and `assets/js/app.js` |
| The DNA strand | `assets/js/dna.js` |
| Colours and text sizes | `assets/css/styles.css`, and `PALETTE` and `FACES` in `assets/js/board3d.js` for the 3D pieces |
| A level | `assets/js/levels-a.js` (1 to 4) or `assets/js/levels-b.js` (5 to 9) |
| The algorithm | `assets/js/ga.js` |
| What is published, and where | `wrangler.jsonc` and `.assetsignore` |

## What every change keeps

- **Both languages.** Check the page from right to left as well.
- **Day and night.** Each colour has one meaning: blue guides, green matches, amber is a gap, red is a loss.
- **Few words.** A level says one thing at a time: a short title and a line or two.
- **Phones first.** Text is at least 16 px, and anything to tap is at least 44 px.
- **The credit stays.** The algorithm belongs to Manish Kumar. Say clearly what comes from the paper and what does not.

## Before a pull request

1. Run `node tools/verify.mjs`. It compares the algorithm with the worked example.
2. Run `python tools/version.py check`.
3. Play the level you changed, on a phone size and on a computer.
4. Add a line under Unreleased in [CHANGELOG.md](CHANGELOG.md). [VERSIONING.md](VERSIONING.md) says which number the change needs.

Never commit keys, passwords or personal data.
