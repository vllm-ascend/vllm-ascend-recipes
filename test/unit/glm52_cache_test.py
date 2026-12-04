"""GLM-5.2 single-node verification selects the matching cached checkpoint."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]


class GLM52CacheTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.cache = Path(self.temp.name)
        self.weights = self.cache / "Eco-Tech/GLM-5.2-w8a8c8"
        self.weights.mkdir(parents=True)
        (self.weights / "config.json").write_text("{}", encoding="utf-8")
        self.env = {**os.environ, "RECIPE_REPO_ROOT": str(ROOT), "RECIPE_CACHE_BASE": str(self.cache)}
        self.env.pop("RECIPE_TARGET_ID", None)
        self.env.pop("MODEL_PATH", None)

    def parse(self, language, hardware):
        script = (ROOT / "scripts/verify-recipe.sh").read_text(encoding="utf-8")
        parser = script.split("<<'PYEOF'\n", 1)[1].split("\nPYEOF", 1)[0]
        result = subprocess.run(
            [sys.executable, "-", str(ROOT / f"models/{language}/THUDM/GLM-5.2.yaml"),
             hardware, str(ROOT / "models/_cache_paths.yaml")],
            input=parser, capture_output=True, text=True, env=self.env, check=True,
        )
        return json.loads(result.stdout)

    def test_a3_uses_the_cached_w8a8c8_checkpoint(self):
        for language in ("en", "zh"):
            with self.subTest(language=language):
                plan = self.parse(language, "atlas_800_a3")
                self.assertEqual(plan["action"], "verify")
                self.assertEqual(len(plan["scenarios"]), 1)
                command = plan["scenarios"][0]["serve_cmd"]
                result = subprocess.run(
                    ["bash", "-c", 'vllm() { printf "%s\\n" "$2"; };\n' + command],
                    capture_output=True, text=True, env=self.env, check=True,
                )
                self.assertEqual(result.stdout.strip(), str(self.weights))

    def test_950dt_does_not_use_the_a3_w8a8c8_cache(self):
        for language in ("en", "zh"):
            with self.subTest(language=language):
                plan = self.parse(language, "ascend_950dt")
                self.assertEqual(plan["action"], "skip")
                self.assertFalse(plan.get("scenarios"))


if __name__ == "__main__":
    unittest.main()
