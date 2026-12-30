"""The version number of the site: `check` it, or make the next one with `major`, `minor` or `patch`."""
import datetime
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SW, LOG = ROOT / "sw.js", ROOT / "CHANGELOG.md"
read = lambda path: path.read_text(encoding="utf8")


def current():
    return re.search(r'VERSION = "msa-(\d+\.\d+\.\d+)"', read(SW)).group(1)


def check():
    problems, version = [], current()
    released = re.findall(r"^## (\d+\.\d+\.\d+)", read(LOG), re.M)
    if released[:1] != [version]:
        problems.append(f"sw.js says {version}, the newest entry in CHANGELOG.md is {released[:1]}")
    stored = set(re.findall(r'"((?:assets/|index)[^"]+)"', read(SW)))
    problems += [f"sw.js stores {f}, which does not exist" for f in sorted(stored) if not (ROOT / f).exists()]
    needed = {p.relative_to(ROOT).as_posix() for p in (ROOT / "assets").rglob("*") if p.suffix in (".js", ".css", ".woff2", ".svg")}
    problems += [f"{f} is not in the offline list of sw.js" for f in sorted(needed - stored)]
    for page in [*ROOT.glob("*.md")]:
        for link in re.findall(r"\]\(([^)#\s]+)", read(page)):
            if "://" not in link and not (page.parent / link).exists():
                problems.append(f"{page.name} links to {link}, which does not exist")
    print("\n".join(problems) or f"{version}: everything matches")
    return bool(problems)


def bump(kind):
    parts = [int(n) for n in current().split(".")]
    at = ["major", "minor", "patch"].index(kind)
    new = ".".join(str(n) for n in parts[:at] + [parts[at] + 1] + [0] * (2 - at))
    log = read(LOG)
    if not re.search(r"## Unreleased\n+(?!## )\S", log):
        sys.exit("Write what changed under Unreleased in CHANGELOG.md first.")
    log = log.replace("## Unreleased\n", f"## Unreleased\n\n## {new} ({datetime.date.today()})\n", 1)
    LOG.write_text(log, encoding="utf8", newline="\n")
    SW.write_text(read(SW).replace(f"msa-{current()}", f"msa-{new}"), encoding="utf8", newline="\n")
    print(new)


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "check":
        sys.exit(check())
    if what not in ("major", "minor", "patch"):
        sys.exit("Use: python tools/version.py check | major | minor | patch")
    bump(what)
