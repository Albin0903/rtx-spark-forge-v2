#!/usr/bin/env python3
"""Append the commits of a Basalt clone to engine/patches: export_patches.py <clone> <last exported commit> <newest commit>"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

PATCHES = Path(__file__).resolve().parents[1] / "engine" / "patches"


def git(clone: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(clone), *args], capture_output=True, check=True, encoding="utf-8").stdout.strip()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("clone", type=Path)
    parser.add_argument("since", help="the commit that matches the last patch (not exported again)")
    parser.add_argument("until")
    args = parser.parse_args()
    span = f"{args.since}..{args.until}"
    if git(args.clone, "rev-list", "--merges", span):
        sys.exit("merge commits in the range: rebase first")
    others = [mail for mail in git(args.clone, "log", "--format=%ae", span).split() if not mail.endswith("@users.noreply.github.com")]
    if others:
        sys.exit(f"{len(others)} commits without a GitHub no-reply author: nothing written")
    start = max((int(p.name[:4]) for p in PATCHES.glob("*.patch")), default=0) + 1
    # zero commit, no [n/m]: a re-export does not change what a patch already says
    print(git(args.clone, "format-patch", "--zero-commit", "-N", f"--start-number={start}", "-o", str(PATCHES), span))
    return 0


if __name__ == "__main__":
    sys.exit(main())
