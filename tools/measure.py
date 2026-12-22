#!/usr/bin/env python3
"""Compare Basalt builds on one model in about a minute a build, or see where the GPU's time goes.

  python tools/measure.py mistral5-nano --models-root C:/models --engine C:/basalt-a --engine C:/basalt-b
  python tools/measure.py qwen4 --models-root C:/models --engine C:/basalt-a --trace

Two engines run in A B B A order on the same prompts. --trace loads tools/gputrace into the engine and prints each
kernel's share of the wall time; it needs no administrator rights and no special build. It slows the engine by a few percent
and delays the start of large CUDA graphs: time a build without it.
Only the engine processes this script starts are stopped."""
from __future__ import annotations

import argparse
import collections
import json
import os
import re
import socket
import statistics
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASKS = (
    "Write a TypeScript class LruCache<K, V> with get, set, delete and an onEvict callback, then its unit tests.",
    "Explain step by step how a CPU branch predictor works, with a worked example for a nested loop.",
    "Write a Python script that parses an Apache access log and prints the ten slowest URLs, with error handling.",
    "Write a short story about a lighthouse keeper who finds a radio that receives tomorrow's weather report.",
    "Write a SQL schema for a small library (books, copies, members, loans) and five useful queries over it.",
    "Compare B-trees and LSM trees for a write-heavy database, with the cost of each operation.",
    "Write a React component for a sortable, filterable product table in TypeScript, without any library.",
    "Describe how TCP congestion control reacts to packet loss, then give pseudocode for Cubic.",
)
WORDS = "river stone market engine window silver garden matrix kernel planet bridge copper signal harbor number".split()


def http(url: str, body: dict | None = None, timeout: float = 600) -> dict:
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(url, data, {"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=timeout) as answer:
        return json.loads(answer.read().decode("utf-8"))


def chat(url: str, model: str, prompt: str, tokens: int) -> dict:
    start = time.time()
    body = {"model": model, "messages": [{"role": "user", "content": prompt}], "max_tokens": tokens, "temperature": 0,
            "reasoning_effort": "none"}
    answer = http(url + "/v1/chat/completions", body)
    return {"wall": time.time() - start, "text": answer["choices"][0]["message"].get("content") or "", **answer["usage"]}


def filler(tokens: int, seed: int) -> str:
    """About `tokens` tokens that no cache has seen."""
    return " ".join(f"{WORDS[(seed * 7919 + i * i) % len(WORDS)]} {(seed * 104729 + i * 31) % 9973}" for i in range(tokens // 4))


class Engine:
    def __init__(self, root: Path, profile: Path, models: Path, python: str | None, out: Path, trace: bool, extra: list[str]):
        config = json.loads(profile.read_text(encoding="utf-8"))
        model = config["models"][0]
        model["model"] = str(models / model["model"])
        for key in [k for k in model if k.startswith("conversation-cache")]:
            del model[key]   # a conversation another run left on disk would answer for the prompt read
        self.alias, port = model["alias"], config["server"]["port"]
        self.url = f"http://127.0.0.1:{port}"
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"port {port} is in use: stop the engine that serves it first")
        out.parent.mkdir(parents=True, exist_ok=True)
        written = out.parent / f"{out.name}.config.json"
        written.write_text(json.dumps(config, indent=1), encoding="utf-8")
        env = {**os.environ, **dict(pair.split("=", 1) for pair in extra)}
        if trace:
            probe_dir = ROOT / "tools/gputrace"
            env.update(CUDA_INJECTION64_PATH=str(probe_dir / "gputrace.dll"), GPUTRACE_OUT=str(out.resolve()),
                       PATH=f"{probe_dir}{os.pathsep}{env.get('PATH', '')}")   # CUPTI's library is beside the probe
        command = [str(root / "bin/basalt.exe"), "serve", "--config", str(written)] + (
            ["--python", python] if python and not (root / ".venv").exists() else [])   # Basalt finds its own .venv
        self.log = open(out.parent / f"{out.name}.log", "w", encoding="utf-8")
        self.process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=self.log, stderr=subprocess.STDOUT, env=env)
        deadline = time.time() + 300
        while time.time() < deadline and self.process.poll() is None:
            try:
                if http(self.url + "/health", timeout=5).get("loaded"):
                    return
            except OSError:
                pass
            time.sleep(0.5)
        self.stop()
        raise SystemExit(f"the engine did not load: see {self.log.name}")

    def stop(self) -> None:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(self.process.pid)], capture_output=True, check=False)
        self.process.wait(timeout=60)
        self.log.close()
        time.sleep(3)   # the driver gives the memory back


class Remote:
    """A server someone else started (another engine): measured the same way, never stopped."""

    def __init__(self, url: str, alias: str | None = None):
        self.url = url.rstrip("/")
        self.alias = alias or http(self.url + "/v1/models", timeout=10)["data"][0]["id"]

    def stop(self) -> None:
        pass


def play(engine: Engine | Remote, clients: list[int], tokens: int, prompt: int) -> list[dict]:
    chat(engine.url, engine.alias, "Say hi.", 24)
    chat(engine.url, engine.alias, filler(2048, 3) + "\nReply with one word.", 1)
    legs = []
    if prompt:
        start = time.time()
        answer = chat(engine.url, engine.alias, filler(prompt, 11) + "\nReply with one word.", 1)
        legs.append({"leg": f"prompt {prompt}", "start": start, "end": time.time(), "tokens": answer["prompt_tokens"],
                     "tok_s": answer["prompt_tokens"] / answer["wall"]})
    for count in clients:
        asks = [f"[{count}.{i}] {ASKS[i % len(ASKS)]}" for i in range(count)]
        with ThreadPoolExecutor(count) as pool:
            start = time.time()
            answers = list(pool.map(lambda ask: chat(engine.url, engine.alias, ask, tokens), asks))
            end = time.time()
        made = sum(a["completion_tokens"] for a in answers)
        legs.append({"leg": f"decode x{count}", "start": start, "end": end, "tokens": made, "tok_s": made / (end - start),
                     "text": [a["text"] for a in answers]})
    return legs


def short_name(symbol: str) -> str:
    """The last identifier of a mangled kernel name."""
    parts, i = [], 3 if symbol.startswith("_ZN") else 2
    if not symbol.startswith("_Z"):
        return symbol
    while (match := re.match(r"\d+", symbol[i:])):
        size = int(match.group())
        i += len(match.group()) + size
        parts.append(symbol[i - size:i])
    parts = [p for p in parts if not p.startswith("_GLOBAL__N") and "INTERNAL" not in p] or [symbol]
    return parts[-1].removesuffix("_kernel")[:48]


def report(base: Path, legs: list[dict], top: int) -> dict:
    import numpy as np
    traces = [p for p in base.parent.glob(base.name + ".*.rec") if p.stat().st_size]
    if not traces:
        raise SystemExit("no trace was written: build tools/gputrace first")
    trace = max(traces, key=lambda p: p.stat().st_size).with_suffix("")
    record = np.dtype([("start", "u8"), ("end", "u8"), ("bytes", "u8"), ("name", "u4"), ("stream", "u4"), ("corr", "u4"), ("kind", "u4")])
    rows = np.fromfile(f"{trace}.rec", record)
    names = [short_name(n) for n in Path(f"{trace}.names").read_text(encoding="utf-8").splitlines()]
    clock = np.loadtxt(f"{trace}.clock", ndmin=2)
    shift = np.median(clock[:, 1] - clock[:, 0])
    found = {}
    for leg in legs:
        part = rows[(rows["start"] + shift >= leg["start"] * 1e9) & (rows["end"] + shift <= leg["end"] * 1e9)]
        if not len(part):
            continue
        part = part[np.argsort(part["start"])]
        start, end = part["start"].astype("i8"), part["end"].astype("i8")
        reach = np.maximum.accumulate(end)
        before = np.concatenate([[start[0]], reach[:-1]])
        own = np.maximum(0, end - np.maximum(before, start)) / 1e6   # kernels side by side do not count twice
        span, idle = (reach[-1] - start[0]) / 1e6, np.maximum(0, start - before).sum() / 1e6
        total: dict = collections.defaultdict(lambda: [0.0, 0])
        for name, ms in zip(part["name"], own):
            total[names[name]][0] += float(ms)
            total[names[name]][1] += 1
        ranked = sorted(((ms, n, name) for name, (ms, n) in total.items()), reverse=True)
        print(f"\n{leg['leg']}: {leg['tok_s']:.1f} tok/s with the trace on, no kernel running {100 * idle / span:.1f} % of {span:.0f} ms")
        for ms, n, name in ranked[:top]:
            print(f"  {100 * ms / span:5.1f} %  {ms / leg['tokens'] * 1e3:8.1f} us/token  {n:7d} x {1e3 * ms / n:8.1f} us  {name}")
        found[leg["leg"]] = {"span_ms": span, "idle_ms": idle, "tokens": leg["tokens"], "kernels": ranked}
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", choices=sorted(p.stem for p in (ROOT / "profiles").glob("*.json")))
    parser.add_argument("--engine", type=Path, action="append", default=[], help="a Basalt directory (bin/basalt.exe); give two to compare")
    parser.add_argument("--url", help="measure a server that is already running (any OpenAI-compatible engine) instead of --engine")
    parser.add_argument("--models-root", type=Path)
    parser.add_argument("--python", help="the interpreter of an engine without its own .venv (uv sync)")
    parser.add_argument("--clients", type=int, nargs="+", default=[1, 4])
    parser.add_argument("--tokens", type=int, default=256)
    parser.add_argument("--prompt", type=int, default=16384, help="tokens of the prompt read, 0 for none")
    parser.add_argument("--trace", action="store_true")
    parser.add_argument("--env-b", action="append", default=[], metavar="NAME=VALUE", help="set for the second engine only")
    parser.add_argument("--top", type=int, default=24)
    parser.add_argument("--out", type=Path, default=ROOT / "travail")
    args = parser.parse_args()
    if args.url:
        if args.engine or args.trace:
            parser.error("--url measures one running server, without --engine or --trace")
        legs = play(Remote(args.url), args.clients, args.tokens, args.prompt)
        print("  ".join(f"{leg['leg']}: {leg['tok_s']:.1f}" for leg in legs))
        args.out.mkdir(parents=True, exist_ok=True)
        (args.out / f"{args.model}-url.json").write_text(json.dumps({"url": args.url, "legs": legs}, indent=1), encoding="utf-8")
        return 0
    if not 1 <= len(args.engine) <= 2 or not args.models_root:
        parser.error("one or two --engine with --models-root, or --url")
    order = [0] if len(args.engine) == 1 else [0, 1] if args.trace else [0, 1, 1, 0]
    runs: list[list[dict]] = [[] for _ in args.engine]
    result: dict = {"model": args.model, "engines": [str(e) for e in args.engine], "runs": []}
    for turn, arm in enumerate(order):
        base = args.out / f"{args.model}-{turn}{'AB'[arm]}"
        for old in base.parent.glob(base.name + ".*"):
            old.unlink()
        engine = Engine(args.engine[arm], ROOT / "profiles" / f"{args.model}.json", args.models_root, args.python, base, args.trace,
                        args.env_b if arm else [])
        try:
            legs = play(engine, args.clients, args.tokens, args.prompt)
            if args.trace:
                time.sleep(2.5)   # the probe's last buffers
        finally:
            engine.stop()
        runs[arm].append(legs)
        result["runs"].append({"arm": "AB"[arm], "legs": legs})
        print(f"{'AB'[arm]} " + "  ".join(f"{leg['leg']}: {leg['tok_s']:.1f}" for leg in legs), flush=True)
        if args.trace:
            result["runs"][-1]["trace"] = report(base, legs, args.top)
    if len(args.engine) == 2:
        print()
        for i, leg in enumerate(runs[0][0]):
            a, b = ([run[i]["tok_s"] for run in side] for side in runs)
            print(f"{leg['leg']:>14}: A {statistics.mean(a):8.1f}  B {statistics.mean(b):8.1f} tok/s  {100 * (statistics.mean(b) / statistics.mean(a) - 1):+6.1f} %"
                  f"   (A spread {max(a) - min(a):.1f}, B {max(b) - min(b):.1f})")
    (args.out / f"{args.model}.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
