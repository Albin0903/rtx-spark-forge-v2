#!/usr/bin/env python3
"""Three hundred questions with a checkable answer, asked greedily, before and after a change that costs precision.

  python tools/check_quality.py mistral5-nano --models-root C:/models --engine C:/basalt --out before.json
  python tools/check_quality.py mistral5-nano --models-root C:/models --engine C:/basalt --env NAME=VALUE --against before.json

90 of GSM8K, 100 of MMLU-Pro over its subjects, 50 of HumanEval, 20 tool calls and the 40 of check_answers.py. The public
sets (all MIT) are fetched once into travail/. HumanEval runs the code the model wrote, in its own process and folder."""
from __future__ import annotations

import argparse
import json
import math
import random
import re
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_answers  # noqa: E402
import measure  # noqa: E402

DATA = measure.ROOT / "travail" / "quality-questions.json"
RULE = "\n\nWork it out briefly, then end with a line 'ANSWER: <value>'."
TOOLS = [{"type": "function", "function": {"name": name, "description": about, "parameters": {
    "type": "object", "properties": {k: {"type": t} for k, t in fields.items()}, "required": list(fields)}}}
    for name, about, fields in (
        ("read_file", "Read lines of a file", {"path": "string", "first_line": "integer", "last_line": "integer"}),
        ("search_code", "Search a folder for a text", {"folder": "string", "text": "string"}),
        ("run_command", "Run a shell command", {"command": "string", "timeout_seconds": "integer"}))]


def rows(dataset: str, config: str, offset: int, length: int) -> list[dict]:
    query = urllib.parse.urlencode({"dataset": dataset, "config": config, "split": "test", "offset": offset, "length": length})
    with urllib.request.urlopen(f"https://datasets-server.huggingface.co/rows?{query}", timeout=60) as reply:
        return [r["row"] for r in json.load(reply)["rows"]]


def questions() -> list[dict]:
    if DATA.exists():
        return json.loads(DATA.read_text(encoding="utf-8"))
    out = [{"kind": "math", "ask": r["question"] + RULE, "answer": r["answer"].split("####")[1].strip().replace(",", "")}
           for r in rows("openai/gsm8k", "main", 0, 90)]
    for i in range(10):
        for r in rows("TIGER-Lab/MMLU-Pro", "default", 300 + i * 1170, 10):
            options = "\n".join(f"{chr(65 + n)}. {o}" for n, o in enumerate(r["options"]))
            out.append({"kind": "knowledge", "ask": f"{r['question']}\n{options}\n\nThink briefly, then end with a line 'ANSWER: <letter>'.",
                        "answer": r["answer"]})
    out += [{"kind": "code", "ask": "Complete this function. Reply with the whole function in one Python code block.\n\n" + r["prompt"],
             "answer": f"{r['test']}\ncheck({r['entry_point']})\n", "head": r["prompt"]}
            for r in rows("openai/openai_humaneval", "openai_humaneval", 0, 50)]
    rng = random.Random(11)
    for i in range(20):
        path, a = f"src/{rng.choice(measure.WORDS)}/{rng.choice(measure.WORDS)}.py", rng.randrange(1, 400)
        ask, want = ((f"Show me lines {a} to {a + 25} of {path}.", ["read_file", {"path": path, "first_line": a, "last_line": a + 25}]),
                     (f"Find where 'handler_{a}' appears under the folder {path[:-3]}.",
                      ["search_code", {"folder": path[:-3], "text": f"handler_{a}"}]),
                     (f"Run exactly `pytest -q {path}` with a limit of {a} seconds.",
                      ["run_command", {"command": f"pytest -q {path}", "timeout_seconds": a}]))[i % 3]
        out.append({"kind": "tools", "ask": ask, "answer": want})
    out += [{"kind": "computed", "ask": q + RULE, "answer": a} for q, a in check_answers.questions()]
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def right(q: dict, message: dict) -> bool:
    text = message.get("content") or ""
    if q["kind"] == "tools":
        calls = message.get("tool_calls") or []
        name, want = q["answer"]
        try:
            return len(calls) == 1 and calls[0]["function"]["name"] == name and json.loads(calls[0]["function"]["arguments"]) == want
        except ValueError:
            return False
    if q["kind"] == "code":
        blocks = re.findall(r"```(?:python)?\n(.*?)```", text, re.S)
        if not blocks:
            return False
        imports = "\n".join(line for line in q["head"].splitlines() if line.startswith(("from ", "import ")))
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "t.py").write_text(f"{imports}\n{max(blocks, key=len)}\n{q['answer']}", encoding="utf-8")
            try:
                return subprocess.run([sys.executable, "-I", "t.py"], cwd=folder, capture_output=True, timeout=10).returncode == 0
            except subprocess.TimeoutExpired:
                return False
    said = re.findall(r"ANSWER:\W*(-?[\w.,]+)", text.replace("$", ""))
    if not said:
        return False
    got = said[-1].rstrip(".,").replace(",", "").lower()
    try:
        return float(got) == float(q["answer"])
    except ValueError:
        return got == q["answer"].lower()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", choices=sorted(p.stem for p in (measure.ROOT / "profiles").glob("*.json")))
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--models-root", type=Path, required=True)
    parser.add_argument("--python")
    parser.add_argument("--env", action="append", default=[], metavar="NAME=VALUE")
    parser.add_argument("--clients", type=int, default=6)
    parser.add_argument("--tokens", type=int, default=900)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--against", type=Path, help="an earlier --out to compare with, question by question")
    args = parser.parse_args()
    asked = questions()
    engine = measure.Engine(args.engine, measure.ROOT / "profiles" / f"{args.model}.json", args.models_root, args.python,
                            measure.ROOT / "travail" / f"{args.model}-quality", False, args.env)

    def ask(q: dict) -> dict:
        body = {"model": engine.alias, "messages": [{"role": "user", "content": q["ask"]}], "max_tokens": args.tokens,
                "temperature": 0, "reasoning_effort": "none"}
        if q["kind"] == "tools":
            body["tools"] = TOOLS
        reply = measure.http(engine.url + "/v1/chat/completions", body)
        return {"message": reply["choices"][0]["message"], "tokens": reply["usage"]["completion_tokens"]}

    start = time.time()
    try:
        with ThreadPoolExecutor(args.clients) as pool:
            replies = list(pool.map(ask, asked))
    finally:
        engine.stop()
    wall, tokens = time.time() - start, sum(r["tokens"] for r in replies)
    with ThreadPoolExecutor(8) as pool:
        good = list(pool.map(right, asked, [r["message"] for r in replies]))
    kinds = sorted({q["kind"] for q in asked})
    print(f"{args.model}: {sum(good)}/{len(asked)} right, {tokens} tokens in {wall:.0f} s; " + ", ".join(
        f"{k} {sum(g for g, q in zip(good, asked) if q['kind'] == k)}/{sum(q['kind'] == k for q in asked)}" for k in kinds))
    if args.out:
        args.out.write_text(json.dumps([{"right": g, **r} for g, r in zip(good, replies)], ensure_ascii=False), encoding="utf-8")
    if args.against:
        before = [r["right"] for r in json.loads(args.against.read_text(encoding="utf-8"))]
        lost, won = sum(b and not g for b, g in zip(before, good)), sum(g and not b for b, g in zip(before, good))
        n = lost + won   # an exact sign test over the questions whose verdict changed
        chance = min(1.0, 2 * sum(math.comb(n, i) for i in range(min(lost, won) + 1)) / 2 ** n) if n else 1.0
        print(f"before {sum(before)}, after {sum(good)}: {lost} lost, {won} gained, a gap this large by chance {100 * chance:.0f} %")
    return 0


if __name__ == "__main__":
    sys.exit(main())
