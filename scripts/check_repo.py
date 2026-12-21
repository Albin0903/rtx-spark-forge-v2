#!/usr/bin/env python3
"""Offline checks of the files Git tracks or would add: JSON, local links, weights, secrets and personal data."""
from __future__ import annotations

import json
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEIGHTS = {".gguf", ".basalt", ".safetensors", ".pt", ".pth", ".ckpt"}
TEXT = {".md", ".py", ".ps1", ".bat", ".json", ".yml", ".cpp", ".patch", ".txt", ""}
LINK = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)[^)]*\)")
PRIVATE = {
    "private key": re.compile(r"-----BEGIN (?:\w+ )?PRIVATE KEY-----"),
    "token": re.compile(r"\b(?:hf_|gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{20,}"),
    "user path": re.compile(r"[A-Za-z]:[\\/]+Users[\\/]+\w+", re.IGNORECASE),
    "private address": re.compile(r"(?<![\d.])(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+(?![\d.])"),
}
# a patch names its author: only GitHub's no-reply addresses, and nobody's own
MAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")


def tracked(root: Path) -> list[Path]:
    names = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=root, capture_output=True, check=True)
    return [p for name in names.stdout.decode("utf-8").split("\0") if name and (p := root / name).is_file()]


def check_file(root: Path, path: Path) -> list[str]:
    name = path.relative_to(root).as_posix()
    if path.suffix.lower() in WEIGHTS:
        return [f"{name}: model weights stay out of Git"]
    if path.suffix.lower() not in TEXT:
        return []
    text, errors = path.read_text(encoding="utf-8-sig", errors="replace"), []
    if path.suffix == ".json":
        try:
            json.loads(text)
        except json.JSONDecodeError as error:
            errors.append(f"{name}: {error}")
    if path.suffix == ".md":
        for target in LINK.findall(text):
            if not re.match(r"[a-z]+:|#", target) and not (path.parent / urllib.parse.unquote(target.split("#")[0])).exists():
                errors.append(f"{name}: broken link {target}")
    errors += [f"{name}: {label}" for label, pattern in PRIVATE.items() if pattern.search(text)]
    errors += [f"{name}: e-mail address {mail}" for mail in sorted(set(MAIL.findall(text)))
               if not mail.endswith(("@users.noreply.github.com", "@anthropic.com", "@example.com"))]
    return errors


def main(root: Path = ROOT) -> int:
    files = tracked(root)
    errors = [error for path in files for error in check_file(root, path)]
    print("\n".join(errors + [f"check_repo: {len(files)} files, {len(errors)} errors"]))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
