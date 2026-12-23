#!/usr/bin/env python3
"""Play N agents at once on one Basalt build, each with its own long context, for two turns.

  python tools/agents.py qwen4 --models-root C:/models --engine C:/basalt --agents 4 16 --context 16384
  python tools/agents.py qwen4 --models-root C:/models --engine C:/basalt --agents 8 --replay <aa-agentperf-local>/agentperf_local/data/replays/agentperf-default-v1

Turn 1 reads the context and answers; turn 2 adds a tool result to the same conversation and answers again, as a coding agent
does. Printed for each turn: the wait before the first token (median and worst), the tokens a second of one agent and of
all of them, and the part of the prompt taken from the cache.

--replay plays recorded agent tasks instead (the traces of https://github.com/ArtificialAnalysis/aa-agentperf-local): real files,
tools and answer lengths. That tool plays its tasks one after the other; here every agent plays one at the same time."""
from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import measure  # noqa: E402


SAMPLING = {"temperature": 0}   # --temperature


def stream(url: str, model: str, messages: list[dict], tokens: int, **more) -> dict:
    body = {"model": model, "messages": messages, "max_tokens": tokens, **SAMPLING, "reasoning_effort": "none",
            "stream": True, "stream_options": {"include_usage": True}, **more}
    request = urllib.request.Request(url + "/v1/chat/completions", json.dumps(body).encode(), {"Content-Type": "application/json"})
    start, first, text, usage = time.time(), None, [], {}
    with urllib.request.urlopen(request, timeout=1800) as answer:
        for line in answer:
            if not line.startswith(b"data: {"):
                continue
            chunk = json.loads(line[6:])
            usage = chunk.get("usage") or usage
            for choice in chunk.get("choices", []):
                delta = choice["delta"]
                # a token of the reasoning is a token: some models think even when asked not to
                if delta.get("content") or delta.get("reasoning_content") or delta.get("reasoning") or delta.get("tool_calls"):
                    first = first or time.time()
                text.append(delta.get("content") or "")
    end = time.time()
    return {"start": start, "first": first or end, "end": end, "text": "".join(text), "tokens": usage.get("completion_tokens", 0),
            "prompt": usage.get("prompt_tokens", 0), "cached": (usage.get("prompt_tokens_details") or {}).get("cached_tokens", 0)}


def summary(leg: str, answers: list[dict]) -> dict:
    start, end = min(a["start"] for a in answers), max(a["end"] for a in answers)
    waits = [a["first"] - a["start"] for a in answers]
    # every agent has its first token and none has finished: the steady state
    a0, a1 = max(a["first"] for a in answers), min(a["end"] for a in answers)
    alone = [a["tokens"] / (a["end"] - a["first"]) for a in answers if a["end"] > a["first"]]
    made, read = sum(a["tokens"] for a in answers), sum(a["prompt"] - a["cached"] for a in answers)
    together = sum(a["tokens"] * max(0.0, a1 - a0) / (a["end"] - a["first"]) for a in answers if a["end"] > a["first"])
    return {"leg": leg, "start": start, "end": end, "tokens": made, "tok_s": made / (end - start), "wall": end - start,
            "wait_median": statistics.median(waits), "wait_worst": max(waits), "agent_tok_s": statistics.median(alone) if alone else 0,
            "steady_tok_s": together / (a1 - a0) if a1 - a0 > 0.5 else None, "read": read, "steady_start": a0, "steady_end": a1,
            "cached": 1 - read / max(1, sum(a["prompt"] for a in answers))}


def play(engine: measure.Engine, count: int, context: int, tokens: int, result: int) -> list[dict]:
    talks = [[{"role": "user", "content": f"[agent {count}.{context}.{i}] {measure.filler(context * 2 // 3, count * 100 + i)}\n\n"
               f"The words above are a log to keep in mind.\n{measure.ASKS[i % len(measure.ASKS)]}"}] for i in range(count)]
    legs = []
    for turn in (1, 2):
        with ThreadPoolExecutor(count) as pool:
            answers = list(pool.map(lambda talk: stream(engine.url, engine.alias, talk, tokens), talks))
        legs.append(summary(f"x{count} {context} turn {turn}", answers))
        for i, (talk, answer) in enumerate(zip(talks, answers)):
            talk += [{"role": "assistant", "content": answer["text"]},
                     {"role": "user", "content": f"Tool result:\n{measure.filler(result * 2 // 3, count * 1000 + i)}\n\nContinue exactly where you stopped."}]
    return legs


def replay(engine: measure.Engine, count: int, folder: Path, turns: int) -> dict:
    """`count` agents at once, each playing its recorded task turn by turn; every answer has its recorded length."""
    tasks = [[json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()][:turns or None]
             for path in sorted((folder / "traces").glob("*.jsonl"))]
    if not tasks:
        raise SystemExit(f"no traces/*.jsonl in {folder}")

    def agent(i: int) -> list[dict]:
        answers = []
        for row in tasks[i % len(tasks)]:
            first, *rest = row["messages"]
            text = first["content"] if isinstance(first["content"], str) else json.dumps(first["content"])
            size = row["target_output_tokens"]
            answers.append(stream(engine.url, engine.alias, [{**first, "content": f"[agent {count}.{i}]\n{text}"}, *rest], size,
                                  tools=row.get("tools") or [], ignore_eos=True, min_tokens=size))
        return answers

    with ThreadPoolExecutor(count) as pool:
        played = list(pool.map(agent, range(count)))
    leg = summary(f"replay x{count}", [a for answers in played for a in answers])
    later = [a["first"] - a["start"] for answers in played for a in answers[1:]]
    return {**leg, "steady_tok_s": None, "requests": sum(map(len, played)), "wait_median": statistics.median(later),
            "wait_p95": sorted(later)[int(0.95 * (len(later) - 1))], "wait_worst": max(later), "wait_total": sum(later)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", choices=sorted(p.stem for p in (measure.ROOT / "profiles").glob("*.json")))
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--url", help="play on a server that is already running (any OpenAI-compatible engine) instead of --engine")
    parser.add_argument("--models-root", type=Path)
    parser.add_argument("--python")
    parser.add_argument("--agents", type=int, nargs="+", default=[4, 16])
    parser.add_argument("--context", type=int, nargs="+", default=[16384])
    parser.add_argument("--tokens", type=int, default=192)
    parser.add_argument("--result", type=int, default=1024, help="tokens of the tool result added for turn 2")
    parser.add_argument("--replay", type=Path, help="a folder with traces/*.jsonl: play these recorded tasks instead")
    parser.add_argument("--turns", type=int, default=0, help="with --replay, the first turns of each task only (0: all)")
    parser.add_argument("--temperature", default="0", help="0 (greedy, the default), a number, or `model` for the model file's own sampling")
    parser.add_argument("--extra", action="append", default=[], metavar="NAME=VALUE", help="an environment variable for the engine")
    parser.add_argument("--set", action="append", default=[], metavar="KEY=JSON", help="change one setting of the profile's model")
    parser.add_argument("--trace", action="store_true")
    parser.add_argument("--top", type=int, default=20)
    args = parser.parse_args()
    SAMPLING.clear()
    if args.temperature != "0":
        SAMPLING["seed"] = 7
    if args.temperature != "model":
        SAMPLING["temperature"] = float(args.temperature)
    profile = json.loads((measure.ROOT / "profiles" / f"{args.model}.json").read_text(encoding="utf-8"))
    for pair in args.set:
        key, value = pair.split("=", 1)
        profile["models"][0][key] = json.loads(value)
    base = measure.ROOT / "travail" / f"{args.model}-agents"
    base.parent.mkdir(exist_ok=True)
    for old in base.parent.glob(base.name + ".*"):
        old.unlink()
    changed = base.parent / f"{base.name}.profile.json"
    changed.write_text(json.dumps(profile), encoding="utf-8")
    if bool(args.url) == bool(args.engine and args.models_root) or (args.url and (args.trace or args.set or args.extra)):
        parser.error("--engine with --models-root, or --url alone")
    engine = (measure.Remote(args.url) if args.url else
              measure.Engine(args.engine, changed, args.models_root, args.python, base, args.trace, args.extra))
    legs: list[dict] = []
    try:
        measure.chat(engine.url, engine.alias, "Say hi.", 24)
        for count in args.agents if args.replay else []:
            leg = replay(engine, count, args.replay, args.turns)
            legs.append(leg)
            print(f"{leg['leg']:>12}: {leg['requests']} turns, wait {leg['wait_median']:5.2f} s (p95 {leg['wait_p95']:5.2f}, worst {leg['wait_worst']:5.2f})"
                  f"  agent {leg['agent_tok_s']:5.1f} tok/s  all {leg['tok_s']:6.1f}  read {leg['read']:7d} tokens, {100 * leg['cached']:3.0f} % cached"
                  f"  wall {leg['wall']:6.1f} s", flush=True)
        for context in args.context if not args.replay else []:
            for count in args.agents:
                for leg in play(engine, count, context, args.tokens, args.result):
                    legs.append(leg)
                    steady = f"{leg['steady_tok_s']:6.1f}" if leg["steady_tok_s"] else "     -"
                    print(f"{leg['leg']:>18}: wait {leg['wait_median']:6.2f} s (worst {leg['wait_worst']:6.2f})  agent {leg['agent_tok_s']:6.1f} tok/s"
                          f"  all {steady}  read {leg['read']:7d} tokens, {100 * leg['cached']:3.0f} % cached  wall {leg['wall']:6.1f} s", flush=True)
        metrics = {} if args.url else measure.http(engine.url + "/metrics")
        if args.trace:
            time.sleep(2.5)
    finally:
        engine.stop()
    result = {"model": args.model, "engine": args.url or str(args.engine), "set": args.set, "legs": legs, "engine_info": metrics.get("engine")}
    if args.trace:
        steady = [{**leg, "start": leg["steady_start"], "end": leg["steady_end"], "tokens": round(leg["steady_tok_s"] * (leg["steady_end"] - leg["steady_start"]))}
                  for leg in legs if leg["steady_tok_s"]]
        result["trace"] = measure.report(base, steady, args.top)
    (base.parent / f"{base.name}.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
