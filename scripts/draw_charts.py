#!/usr/bin/env python3
"""Draw docs/assets/*.svg (light and dark) from docs/results.json and docs/comparison.json: python scripts/draw_charts.py [--check]"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
THEMES = {
    "light": {"surface": "#ffffff", "edge": "#e7e7e7", "ink": "#191919", "soft": "#666666", "axis": "#c2c2c2", "now": "#257de0", "before": "#c2c2c2", "other": "#7d7d7d"},
    "dark": {"surface": "#191919", "edge": "#303030", "ink": "#efefef", "soft": "#9c9c9c", "axis": "#474747", "now": "#338ced", "before": "#5c5c5c", "other": "#9c9c9c"},
}
FONT = 'font-family="Segoe UI, Helvetica Neue, Arial, sans-serif"'


def text(x: float, y: float, words: str, color: str, size: int = 14, weight: int = 400, anchor: str = "start") -> str:
    words = words.replace("&", "&amp;").replace("<", "&lt;")
    return f'<text x="{x:g}" y="{y:g}" fill="{color}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{words}</text>'


def bar(x: float, y: float, width: float, height: float, color: str) -> str:
    """A bar on its baseline, its data end rounded."""
    r = min(4, width)
    return (f'<path d="M{x:g} {y:g}h{width - r:.1f}a{r:g} {r:g} 0 0 1 {r:g} {r:g}v{height - 2 * r:g}a{r:g} {r:g} 0 0 1 -{r:g} {r:g}'
            f'h-{width - r:.1f}z" fill="{color}"/>')


def page(width: int, height: int, label: str, c: dict, body: list[str]) -> str:
    return "\n".join([f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}" role="img" '
                      f'aria-label="{label}" {FONT}>',
                      f'<rect x=".5" y=".5" width="{width - 1}" height="{height - 1}" rx="10" fill="{c["surface"]}" stroke="{c["edge"]}"/>', *body, "</svg>", ""])


def benchmarks(data: dict, c: dict) -> str:
    """Three measures, both models, each engine measured on this chip under Windows with the same prompts (docs/comparison.json)."""
    rows = [row for row in json.loads((ROOT / "docs/comparison.json").read_text(encoding="utf-8"))["rows"] if row["machine"] == "n1x-windows" and row["bench"] == "nibbler-app"]
    engines = [("Forge", ("Forge",), "", c["now"]), ("Basalt 0.11.0", ("Basalt",), "0.11", c["before"]), ("Nibbler", ("Nibbler", "Nibbler, best settings"), "", c["other"])]
    measures = [("Writing code, one client", "code, mean of 15 tasks", 1, None), ("Writing code, eight clients", "new code, all clients together", 8, None), ("Reading 16K of code", "source code", 1, 16384)]

    def find(model: str, names: tuple, version: str, words: str, clients: int, prompt: int | None) -> int | None:
        for name in names:
            for row in rows:
                if (row["model"], row["engine"], row["text"], row["clients"]) == (model, name, words, clients) and row["version"].startswith(version) and row["prompt_tokens"] in (prompt, None):
                    return row["tokens_per_second"] and round(row["tokens_per_second"])
        return None

    column, left, top, group = 376, 32, 112, 92
    out = [text(left, 40, "Same chip, same prompts, tokens a second", c["ink"], 20, 600)]
    for i, (name, _, _, color) in enumerate(engines):
        out += [f'<rect x="{left + i * 130}" y="56" width="12" height="12" rx="3" fill="{color}"/>', text(left + 18 + i * 130, 67, name, c["soft"], 13)]
    for i, (title, words, clients, prompt) in enumerate(measures):
        x = left + i * column
        values = {model: [find(model, names, version, words, clients, prompt) for _, names, version, _ in engines] for model in ("qwen4", "nano")}
        most = max(value or 0 for group_values in values.values() for value in group_values)
        out.append(text(x, top - 8, title, c["ink"], 14, 600))
        for j, (model, label) in enumerate((("qwen4", "Qwen4 35B"), ("nano", "Mistral 5 Nano 95B"))):
            y = top + 10 + j * group
            out.append(text(x + 6, y + 10, label, c["soft"], 12))
            for k, value in enumerate(values[model]):
                line = y + 16 + k * 20
                if value:
                    out += [bar(x, line, value * 250 / most, 14, engines[k][3]), text(x + value * 250 / most + 7, line + 12, f"{value:,}", c["ink"] if k == 0 else c["soft"], 13, 600 if k == 0 else 400)]
                else:
                    out.append(text(x + 6, line + 12, "not published", c["soft"], 11))
        out.append(f'<path d="M{x} {top + 20}V{top + 2 * group + 2}" stroke="{c["axis"]}"/>')
    foot = top + 2 * group + 34
    out.append(text(left, foot, "RTX Spark N1X, Windows 11 ARM64, 23 December 2026. Forge and Basalt measured here; Nibbler by its author, eight clients on Nano with unpublished weights.", c["soft"], 12))
    return page(left * 2 + column * 3 - 40, foot + 22, "Speed of Forge, Basalt 0.11.0 and Nibbler on the same chip", c, out)


def banner(data: dict, c: dict) -> str:
    chart = {chart["title"]: {name: now for name, _, now in chart["rows"]} for chart in data["charts"]}
    facts = [(f'{chart["Reading a 16K prompt"]["Qwen4-35B-A3B (Swift)"]:,}', "tokens/s read, Qwen4 35B"),
             (f'{chart["Editing code, one client"]["Qwen4-35B-A3B (Swift)"]:,}', "tokens/s editing code, Qwen4 35B"),
             (f'{chart["Writing free text, one client"]["Mistral 5 Nano 95B"]:,}', "tokens/s written, Mistral 5 Nano 95B")]
    out = [f'<path d="M48 58h44l-14 22h22l-46 58 12-40H42z" fill="{c["now"]}"/>', text(122, 92, "RTX Spark Forge", c["ink"], 44, 700),
           text(122, 126, "Three large models on one Windows laptop.", c["soft"], 19)]
    for i, (value, name) in enumerate(facts):
        out += [text(122 + i * 330, 196, value, c["ink"], 34, 600), text(122 + i * 330, 220, name, c["soft"], 14)]
    return page(1160, 256, "RTX Spark Forge", c, out)


def box(x: int, y: int, width: int, height: int, title: str, lines: list[str], c: dict, edge: str = "axis") -> list[str]:
    out = [f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="8" fill="none" stroke="{c[edge]}"/>',
           text(x + width / 2, y + 30, title, c["ink"], 16, 600, "middle")]
    return out + [text(x + width / 2, y + 54 + i * 20, line, c["soft"], 13, 400, "middle") for i, line in enumerate(lines)]


def arrow(path: str, tip: str, c: dict) -> list[str]:
    return [f'<path d="{path}" fill="none" stroke="{c["soft"]}" stroke-width="1.5"/>', f'<path d="{tip}" fill="{c["soft"]}"/>']


def architecture(data: dict, c: dict) -> str:
    out = box(32, 92, 230, 136, "Your agents", ["OpenCode, Claude Code,", "Cline, Aider, Pi…", "several at once"], c)
    out += box(322, 92, 270, 136, "Basalt server, port 9950", ["OpenAI and Anthropic API", "conversations kept in RAM", "and on disk for the next turn"], c)
    out += box(652, 32, 250, 112, "Reading a prompt", ["thousands of tokens a pass", "arithmetic sets the speed"], c, "now")
    out += box(652, 176, 250, 112, "Writing the answer", ["4-bit weights read each pass", "memory sets the speed"], c, "now")
    out += box(962, 92, 166, 136, "Unified memory", ["128 GB", "about 270 GB/s", "measured"], c)
    out += arrow("M262 160H312", "M322 160l-11-6v12z", c)
    out += arrow("M592 160H622V88H642M622 160V232H642", "M652 88l-11-6v12zM652 232l-11-6v12z", c)
    out += arrow("M902 88H932V160H952M902 232H932V160", "M962 160l-11-6v12z", c)
    return page(1160, 320, "Agents call one server, which reads prompts and writes answers from the unified memory", c, out)


def main() -> int:
    data, stale = json.loads((ROOT / "docs/results.json").read_text(encoding="utf-8")), []
    for theme, colors in THEMES.items():
        for name, draw in (("benchmarks", benchmarks), ("banner", banner), ("architecture", architecture)):
            path, svg = ROOT / f"docs/assets/{name}-{theme}.svg", draw(data, colors)
            if "--check" not in sys.argv:
                path.write_text(svg, encoding="utf-8", newline="\n")
            elif not path.exists() or path.read_text(encoding="utf-8") != svg:
                stale.append(path.name)
    print("stale: " + ", ".join(stale) if stale else "charts up to date")
    return bool(stale)


if __name__ == "__main__":
    sys.exit(main())
