import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import types
import unittest
import unittest.mock
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "tools")]
import agents  # noqa: E402
import check_answers  # noqa: E402
import check_repo  # noqa: E402
import measure  # noqa: E402

PWSH = shutil.which("pwsh")


class CheckRepo(unittest.TestCase):
    def errors(self, name: str, text: str) -> list[str]:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / name
            path.write_text(text, encoding="utf-8")
            return check_repo.check_file(Path(folder), path)

    def test_refuses_private_data(self):
        for text in ("hf_" + "a" * 24, "C:" + r"\Users\someone\x", "192.168." + "1.20", "From: A <a@" + "mail.com>"):
            self.assertEqual(len(self.errors("a.md", text)), 1, text)
        self.assertEqual(self.errors("a.md", "127.0.0.1 a@users.noreply.github.com"), [])

    def test_refuses_broken_links_json_and_weights(self):
        self.assertEqual(len(self.errors("a.md", "[x](gone.md) [y](https://example.com)")), 1)
        self.assertEqual(len(self.errors("a.json", "{")), 1)
        self.assertEqual(len(self.errors("a.gguf", "")), 1)


class CheckAnswers(unittest.TestCase):
    def test_questions_are_fixed_and_answered_in_their_text(self):
        asked = check_answers.questions()
        self.assertEqual((len(asked), asked), (40, check_answers.questions()))
        for question, answer in asked:
            if "access code" in question:
                self.assertEqual(question.count(f"The access code is {answer}."), 1)


class Measure(unittest.TestCase):
    def test_kernel_names(self):
        self.assertEqual(measure.short_name("_ZN6basalt7kernels40_GLOBAL__N__8c499186_11_nl_bench_cu_main24"
                                            "native_iq4_nl_mma_kernelILi1EEEvPKh"), "native_iq4_nl_mma")
        self.assertEqual(measure.short_name("[copy 1]"), "[copy 1]")

    def test_prompts_differ_by_seed(self):
        self.assertNotEqual(measure.filler(400, 1), measure.filler(400, 2))


class Agents(unittest.TestCase):
    def test_the_first_token_of_the_reasoning_ends_the_wait(self):
        class Server(BaseHTTPRequestHandler):
            def do_POST(self):
                self.rfile.read(int(self.headers["Content-Length"]))
                self.send_response(200)
                self.end_headers()
                for wait, delta in ((0, {"role": "assistant"}), (0, {"reasoning_content": "hm"}), (0.5, {"content": "ok"})):
                    time.sleep(wait)
                    self.wfile.write(b"data: " + json.dumps({"choices": [{"delta": delta}]}).encode() + b"\n\n")
                    self.wfile.flush()
                usage = {"completion_tokens": 2, "prompt_tokens": 10, "prompt_tokens_details": {"cached_tokens": 6}}
                self.wfile.write(b"data: " + json.dumps({"choices": [], "usage": usage}).encode() + b"\n\ndata: [DONE]\n\n")

            def log_message(self, *args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Server)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            answer = agents.stream(f"http://127.0.0.1:{server.server_port}", "m", [], 2)
        finally:
            server.shutdown()
            server.server_close()
        self.assertGreater(answer["end"] - answer["first"], 0.4)
        self.assertEqual((answer["text"], answer["tokens"]), ("ok", 2))
        leg = agents.summary("x1", [answer])
        self.assertEqual((leg["read"], leg["cached"]), (4, 0.6))

    def test_a_replay_asks_each_agent_its_own_task_turn_by_turn(self):
        asked = []

        def stream(url, model, messages, tokens, **more):
            asked.append((messages[0]["content"], tokens, more["tools"]))
            return {"start": 0.0, "first": 0.5, "end": 1.0, "text": "", "tokens": tokens, "prompt": 10, "cached": 5}

        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "traces").mkdir()
            for name in "ab":
                rows = [{"messages": [{"role": "system", "content": name}], "target_output_tokens": n} for n in (3, 4, 5)]
                (Path(folder) / "traces" / f"{name}.jsonl").write_text("\n".join(map(json.dumps, rows)), encoding="utf-8")
            with unittest.mock.patch.object(agents, "stream", stream):
                leg = agents.replay(types.SimpleNamespace(url="", alias="m"), 2, Path(folder), 2)
        self.assertEqual(sorted(asked), [("[agent 2.0]\na", 3, []), ("[agent 2.0]\na", 4, []),
                                         ("[agent 2.1]\nb", 3, []), ("[agent 2.1]\nb", 4, [])])
        self.assertEqual((leg["requests"], leg["tokens"], leg["wait_median"]), (4, 14, 0.5))


class Profiles(unittest.TestCase):
    def test_every_profile_serves_one_model_on_loopback(self):
        profiles = sorted((ROOT / "profiles").glob("*.json"))
        self.assertEqual([p.stem for p in profiles], ["mistral5-nano", "muse-glimmer-1.5", "qwen4"])
        for path in profiles:
            config = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual((len(config["models"]), config["server"]["host"]), (1, "127.0.0.1"), path.name)
            self.assertFalse(Path(config["models"][0]["model"]).is_absolute(), path.name)


@unittest.skipUnless(PWSH, "PowerShell 7 is not installed")
class PowerShell(unittest.TestCase):
    def run_script(self, name: str, *args: str) -> str:
        done = subprocess.run([PWSH, "-NoProfile", "-File", str(ROOT / "scripts" / name), *args], capture_output=True,
                              text=True, encoding="utf-8", errors="replace", timeout=60, check=False)
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        return done.stdout

    def test_build_dry_run(self):
        out = self.run_script("build_basalt.ps1", "-Source", str(ROOT), "-DryRun")
        self.assertIn("-DCMAKE_CUDA_ARCHITECTURES=121", out)
        self.assertIn('-DBASALT_MODELS="qwen4exp;mistral5;museglimmer"', out)

    def test_serve_dry_run(self):
        for model in ("qwen4", "mistral5-nano", "muse-glimmer-1.5"):
            out = self.run_script("serve.ps1", model, "-Engine", "engine", "-ModelsRoot", "weights", "-DryRun")
            self.assertIn("DRY_RUN basalt serve", out)


if __name__ == "__main__":
    unittest.main()
