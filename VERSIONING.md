# Which version number is right?

MSA Evolution follows [Semantic Versioning 2.0.0](https://semver.org). A version has three numbers, `MAJOR.MINOR.PATCH`, and the change decides which one goes up. How much work it was does not matter.

## The three questions

Look at everything that changed since the last release and ask in this order. **Stop at the first yes.**

| | Question | If yes | From 1.4.2 to |
|---|---|---|---|
| 1 | Does something a player already has stop working? | **MAJOR** | `2.0.0` |
| 2 | Can people do something new? | **MINOR** | `1.5.0` |
| 3 | Is something repaired, faster or clearer, with nothing new to learn? | **PATCH** | `1.4.3` |
| | None of them: only documentation or tools | No release needed | `1.4.2` |

One release has one number, and the biggest change in it decides.

## What counts as "stops working"

- **Saved stars:** what the browser keeps under `msa-progress` can no longer be read, or a level gets another id.
- **Links:** an address such as `?level=4` or `?lang=ar` that was shared before no longer works.

Everything else is internal and may change in any version.

## Rules that always apply

1. A number goes up **by one**, and the numbers to its right return to zero.
2. They are whole numbers, not decimals: after `1.9.0` comes `1.10.0`.
3. **A published version is never changed.** If it has a mistake, publish the next PATCH.
4. Every version has an entry in [CHANGELOG.md](CHANGELOG.md).
5. The number lives in `sw.js`. A new number also tells returning browsers to fetch the new files, so every published change to the site needs one.
6. **Not sure between two?** Take the bigger one.

## Making a version

```bash
python tools/version.py minor   # or major, patch
python tools/version.py check
```

The first command moves the lines under Unreleased into the new version and changes `sw.js`. The second one checks that nothing was forgotten.
