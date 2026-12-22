#!/usr/bin/env python3
"""Draw docs/assets/*.svg (light and dark) from docs/results.json: python scripts/draw_charts.py [--check]"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
THEMES = {
    "light": {"surface": "#ffffff", "edge": "#e7e7e7", "ink": "#191919", "soft": "#666666", "axis": "#c2c2c2", "now": "#257de0", "before": "#c2c2c2"},
    "dark": {"surface": "#191919", "edge": "#303030", "ink": "#efefef", "soft": "#9c9c9c", "axis": "#474747", "now": "#338ced", "before": "#5c5c5c"},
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
    column, left, top, step = 376, 32, 112, 62
    rows = max(len(chart["rows"]) for chart in data["charts"])
    out = [text(left, 40, "Before and after", c["ink"], 20, 600),
           f'<rect x="{left}" y="56" width="12" height="12" rx="3" fill="{c["before"]}"/>', text(left + 18, 67, data["before"], c["soft"], 13),
           f'<rect x="{left + 140}" y="56" width="12" height="12" rx="3" fill="{c["now"]}"/>', text(left + 158, 67, "this version", c["soft"], 13)]
    for i, chart in enumerate(data["charts"]):
        x, most = left + i * column, max(max(row[1:]) for row in chart["rows"])
        out.append(text(x, top - 8, f'{chart["title"]}, {chart["unit"]}', c["ink"], 14, 600))
        for j, (name, before, now) in enumerate(chart["rows"]):
            y, scale = top + 10 + j * step, 250 / most
            out += [text(x + 6, y + 10, name, c["soft"], 12), bar(x, y + 16, before * scale, 11, c["before"]), bar(x, y + 29, now * scale, 11, c["now"]),
                    text(x + now * scale + 7, y + 39, f"{now:,}", c["ink"], 13, 600), text(x + before * scale + 7, y + 26, f"{before:,}", c["soft"], 12)]
        out.append(f'<path d="M{x} {top + 20}V{top + rows * step + 2}" stroke="{c["axis"]}"/>')
    foot = top + rows * step + 34
    out.append(text(left, foot, f'{data["machine"]}. {data["measured"]}. Temperature 0, two alternated runs a version.', c["soft"], 12))
    return page(left * 2 + column * len(data["charts"]) - 40, foot + 22, "Speed of the three models before and after", c, out)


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
