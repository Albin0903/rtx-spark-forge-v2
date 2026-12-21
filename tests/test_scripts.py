import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "tools")]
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
