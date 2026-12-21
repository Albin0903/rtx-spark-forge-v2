#!/usr/bin/env python3
"""Forty questions with one computed answer each, asked greedily: a build that breaks a kernel loses them.

  python tools/check_answers.py mistral5-nano --models-root C:/models --engine C:/basalt"""
from __future__ import annotations

import argparse
import random
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import measure  # noqa: E402


def questions(seed: int = 7) -> list[tuple[str, str]]:
    rng, out = random.Random(seed), []
    words = measure.WORDS
    for _ in range(8):
        a, b, c = rng.randrange(120, 990), rng.randrange(12, 99), rng.randrange(100, 999)
        out.append((f"What is {a} * {b} + {c}?", str(a * b + c)))
        n = [rng.randrange(10, 999) for _ in range(7)]
        out.append((f"What is the second largest number of this list: {n}?", str(sorted(n)[-2])))
        w = rng.sample(words, 6)
        out.append((f"Sort these words alphabetically: {', '.join(w)}. Which word is fourth?", sorted(w)[3]))
        code = f"x = {a}\nfor i in range({b % 7 + 3}):\n    x = (x * 3 + i) % 101\nprint(x)"
        x = a
        for i in range(b % 7 + 3):
            x = (x * 3 + i) % 101
        out.append((f"What does this Python program print?\n{code}", str(x)))
        hidden = str(rng.randrange(10000, 99999))
        text = measure.filler(1500, rng.randrange(999))
        out.append((f"{text} The access code is {hidden}. {measure.filler(1500, rng.randrange(999))}\n\nWhat is the access code?", hidden))
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", choices=sorted(p.stem for p in (measure.ROOT / "profiles").glob("*.json")))
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--models-root", type=Path, required=True)
    parser.add_argument("--python")
    parser.add_argument("--clients", type=int, default=4)
    args = parser.parse_args()
    engine = measure.Engine(args.engine, measure.ROOT / "profiles" / f"{args.model}.json", args.models_root, args.python,
                            measure.ROOT / "travail" / f"{args.model}-answers", False, [])
    try:
        asked = questions()
        rule = "\n\nWork it out briefly, then end with a line 'ANSWER: <value>'."
        with ThreadPoolExecutor(args.clients) as pool:
            texts = list(pool.map(lambda q: measure.chat(engine.url, engine.alias, q[0] + rule, 700)["text"], asked))
    finally:
        engine.stop()
    right = 0
    for (question, answer), text in zip(asked, texts):
        said = re.findall(r"ANSWER:\W*(\w+)", text)
        good = bool(said) and said[-1].lower() == answer
        right += good
        if not good:
            print(f"wrong: {question[-90:]!r} expected {answer}, got {said[-1:] or text[-60:]!r}")
    print(f"{args.model}: {right}/{len(asked)} right")
    return 0


if __name__ == "__main__":
    sys.exit(main())
