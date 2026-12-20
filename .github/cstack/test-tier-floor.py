#!/usr/bin/env python3
"""Regression tests for tier-floor.py. Run: python3 -I .github/cstack/test-tier-floor.py"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).parent
SCRIPT = HERE / "tier-floor.py"
PROJECT_MAP = HERE / "tier-map.json"

MAP = {
    "version": 1,
    "default": "B",
    "paths": {
        "A": ["docs/", "README.md"],
        "B": ["src/"],
        "C": ["src/engine/projection.ts", ".github/"],
        "D": [".env*"],
    },
    "suffixes": {"A": [".test.ts"]},
}

RECURSIVE_MAP = {
    "version": 1,
    "default": "B",
    "paths": {
        "A": [
            "docs/",
            "tests/",
            "tests/fixtures/deep/nested/",
            "tests/fixtures/.env",
            "**/README.md",
        ],
        "B": ["src/"],
        "C": ["migrations/", "src/engine/projection.ts", ".github/"],
        "D": ["**/.env*", "**/secrets.json"],
    },
    "suffixes": {"A": [".test.ts"]},
}

PRECEDENCE_MAP = {
    "version": 1,
    "default": "B",
    "paths": {
        "A": [".env.example", "config.local*"],
        "C": ["config.local"],
        "D": [".env.example*"],
    },
}

CASES = [
    (["docs/x.md"], "A", 0, "a docs change is A"),
    (["docs/x.md"], "B", 0, "declaring above the floor is allowed"),
    (["docs/x.md"], "C", 0, "any higher tier is allowed"),
    (["README.md"], "A", 0, "an exact file rule applies"),
    (["src/app/ui.tsx"], "B", 0, "src is B by default"),
    (["src/app/ui.tsx"], "A", 1, "declaring below the floor fails"),
    (["src/engine/projection.ts"], "B", 1, "an exact C rule beats the src prefix"),
    (["src/engine/engine.test.ts"], "A", 0, "a test suffix is A"),
    (["src/engine/projection.test.ts"], "A", 0, "a suffix beats a shorter prefix"),
    (["src/jurisdictions/ie/rules.ts"], "A", 1, "unknown paths take the default"),
    ([".github/cstack/tier-map.json"], "B", 1, "the map is inside a C path"),
    (["lib/new.ts"], "B", 0, "an unlisted path takes the default"),
    (["docs/a.md", "src/b.ts"], "B", 0, "the floor is the highest file"),
    (["docs/a.md", "src/b.ts"], "A", 1, "one high-consequence file raises it"),
    ([".env"], "D", 0, "trailing-* glob_prefix matches exact stem"),
    ([".env"], "C", 1, "trailing-* glob_prefix rejects lower tier"),
    ([".env.example"], "C", 1, "trailing-* glob_prefix matches dotted variant"),
    ([".envrc"], "C", 1, "trailing-* glob_prefix matches suffixless variant"),
    ([".env.staging"], "D", 0, "trailing-* glob_prefix accepts matching tier"),
    (["sub/.env"], "B", 0, "root-anchored glob_prefix does not match nested path"),
    (["lib/new.ts"], "A", 1, "unlisted path falls back to map default B"),
    ([], "A", 0, "an empty diff has no floor"),
    (["src/b.ts"], "", 1, "a missing declared tier fails"),
    (["src/b.ts"], "Z", 1, "an invalid tier fails"),
]

NULL_CASES = [
    ([".env\nprod"], "C", 1, "NUL mode rejects newline-in-filename bypass of .env*"),
    ([".env\"quote"], "C", 1, "NUL mode rejects quote-in-filename bypass of .env*"),
    ([".env\u2028sep"], "C", 1, "NUL mode rejects U+2028 line separator bypass of .env*"),
    (["src/engine/projection.ts", ".env\nprod"], "D", 0, "NUL mode allows declared D"),
    (["docs/a\nsrc/engine/projection.ts"], "A", 0, "NUL mode keeps newline filename as one docs/ path instead of splitting"),
]

RECURSIVE_CASES = [
    ([".env"], "C", 1, "**/.env* floors root .env at D"),
    ([".env"], "D", 0, "**/.env* accepts D for root .env"),
    ([".env.local"], "C", 1, "**/.env* floors root .env.local at D"),
    ([".envrc"], "C", 1, "**/.env* floors root .envrc at D"),
    (["tests/fixtures/.env"], "C", 1, "**/.env* outranks Tier A tests/ prefix and lower-tier exact path"),
    (["tests/fixtures/.env"], "D", 0, "**/.env* accepts D for tests/fixtures/.env"),
    (["tests/fixtures/deep/nested/.env.local"], "C", 1, "**/.env* outranks long Tier A directory prefix"),
    (["tests/fixtures/deep/nested/.env.local"], "D", 0, "**/.env* accepts D under long Tier A directory prefix"),
    (["src/.env.local"], "C", 1, "**/.env* outranks Tier B src/ prefix"),
    (["src/.env.local"], "D", 0, "**/.env* accepts D for src/.env.local"),
    (["migrations/.env"], "C", 1, "**/.env* outranks Tier C migrations/ prefix"),
    (["migrations/.env"], "D", 0, "**/.env* accepts D for migrations/.env"),
    (["docker/.env.prod"], "C", 1, "**/.env* floors nested .env.prod under unlisted directory at D"),
    (["docker/.env.prod"], "D", 0, "**/.env* accepts D for docker/.env.prod"),
    (["tests/fixtures/.env.test.ts"], "C", 1, "**/.env* outranks Tier A prefix and .test.ts suffix"),
    (["tests/fixtures/.env.test.ts"], "D", 0, "**/.env* accepts D when .test.ts suffix also matches"),
    (["tests/fixtures/my.env"], "A", 0, "**/.env* does not match basename that does not start with .env"),
    (["config/secrets.json"], "C", 1, "**/secrets.json exact basename floors nested path at D"),
    (["config/secrets.json"], "D", 0, "**/secrets.json accepts D for nested path"),
    (["config/secrets.json.bak"], "B", 0, "**/secrets.json does not match basename with trailing suffix"),
    ([".github/README.md"], "B", 1, "Tier A **/README.md never lowers Tier C .github/ floor"),
    ([".github/README.md"], "C", 0, "Tier A **/README.md preserves Tier C .github/ floor"),
    (["packages/app/README.md"], "A", 0, "Tier A **/README.md applies when no path or suffix rule matches"),
]

RECURSIVE_NULL_CASES = [
    (["tests/fixtures/.env\nprod"], "C", 1, "NUL mode rejects nested newline-in-filename bypass of **/.env*"),
    (["tests/fixtures/.env\nprod"], "D", 0, "NUL mode accepts D for nested newline .env filename"),
    (["migrations/.env\"quote"], "C", 1, "NUL mode rejects nested quote-in-filename bypass of **/.env*"),
    (["src/.env\u2028sep"], "C", 1, "NUL mode rejects nested U+2028 bypass of **/.env*"),
    (["docs/a\n/.env"], "C", 1, "NUL mode catches .env under directory name containing newline"),
    (["docs/a\nsrc/.env.local"], "C", 1, "NUL mode catches nested .env.local after newline directory segment"),
    (["tests/fixtures/.env\nprod.test.ts"], "C", 1, "NUL mode **/.env* beats .test.ts suffix with newline in name"),
    (["docs/a\nsrc/engine/projection.ts"], "A", 0, "NUL mode preserves docs/ match for non-env newline filename"),
]

PROJECT_MAP_CASES = [
    (["docs/guide.md"], "A", 0, "project tier-map.json keeps docs/ at A"),
    (["e2e/home.spec.ts"], "A", 0, "project tier-map.json keeps e2e/ at A"),
    (["src/app/styles/tokens.css"], "A", 0, "project tier-map.json keeps src/app/styles/ at A"),
    (["src/app/ui.tsx"], "B", 0, "project tier-map.json keeps src/ at B"),
    (["src/app/ui.tsx"], "A", 1, "project tier-map.json rejects A for src/"),
    (["src/engine/engine.test.ts"], "A", 0, "project tier-map.json keeps engine .test.ts at A"),
    (["src/jurisdictions/ie/rules.ts"], "B", 1, "project tier-map.json floors src/jurisdictions/ie/ at C"),
    (["src/jurisdictions/ie/rules.test.ts"], "B", 1, "project tier-map.json keeps rules.test.ts at C over .test.ts suffix"),
    (["src/jurisdictions/ie/rules.test.ts"], "C", 0, "project tier-map.json accepts C for rules.test.ts"),
    ([".github/workflows/cstack-tier.yml"], "B", 1, "project tier-map.json floors .github/ at C"),
    ([".github/cstack/tier-floor.py"], "C", 0, "project tier-map.json accepts C for .github/cstack/tier-floor.py"),
    (["eslint-rules/cstack-guardrails.mjs"], "B", 1, "project tier-map.json floors eslint-rules/ at C"),
    (["src/test/invariants.suppression.test.ts"], "B", 1, "project tier-map.json floors invariants.suppression.test.ts at C"),
    (["holdout/budget-2027.json"], "B", 1, "project tier-map.json floors holdout/ at C"),
]

PRECEDENCE_CASES = [
    ([".env.example"], "A", 0, "exact rule beats equal-stem higher-tier glob_prefix via len(pattern)+1"),
    ([".env.example.secret"], "C", 1, "glob_prefix still floors longer matching path at D"),
    ([".env.example.secret"], "D", 0, "glob_prefix accepts D for longer matching path"),
    (["config.local"], "B", 1, "higher-tier exact rule beats equal-stem lower-tier glob_prefix"),
    (["config.local"], "C", 0, "higher-tier exact rule accepts matching tier C"),
    (["config.local.json"], "A", 0, "lower-tier glob_prefix matches longer path"),
]

INVALID_RECURSIVE_PATTERNS = [
    ("**/", "empty recursive basename pattern rejected"),
    ("**/*", "wildcard-only recursive basename pattern rejected"),
    ("**/*.pem", "leading wildcard recursive pattern rejected"),
    ("**/sub/.env*", "multi-segment recursive pattern rejected"),
    ("**/secrets/", "recursive directory pattern rejected"),
    ("**/.env*local*", "multiple wildcards in recursive pattern rejected"),
]


def run(files, declared, null=False, tier_map=None, map_path=None):
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        if map_path is None:
            map_path = d / "map.json"
            map_path.write_text(json.dumps(MAP if tier_map is None else tier_map))
        if null:
            (d / "files.txt").write_bytes(b"".join(f.encode("utf-8") + b"\0" for f in files))
        else:
            (d / "files.txt").write_text("\n".join(files), encoding="utf-8")
        cmd = [sys.executable, "-I", str(SCRIPT), "--map", str(map_path),
               "--files", str(d / "files.txt"), "--declared", declared]
        if null:
            cmd.append("--null")
        return subprocess.run(cmd, capture_output=True, text=True)


def run_isolated_shadow_cases():
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        for mod in ("json.py", "argparse.py", "re.py"):
            (d / mod).write_text(
                f'raise RuntimeError("shadowed {mod} imported")\n', encoding="utf-8"
            )
        copied_script = d / "tier-floor.py"
        shutil.copy2(SCRIPT.resolve(), copied_script)
        (d / "files.txt").write_text(".github/workflows/cstack-tier.yml\n", encoding="utf-8")
        (d / "event.json").write_text(
            json.dumps({"pull_request": {"body": "**Tier:** C\n"}}), encoding="utf-8"
        )
        env = dict(os.environ, PYTHONPATH=str(d), GITHUB_EVENT_PATH=str(d / "event.json"))

        script_res = subprocess.run(
            [
                sys.executable,
                "-I",
                str(copied_script),
                "--map",
                str(PROJECT_MAP.resolve()),
                "--files",
                str(d / "files.txt"),
                "--declared",
                "C",
            ],
            cwd=d,
            env=env,
            capture_output=True,
            text=True,
        )

        inline_code = (
            "import json, os, re\n"
            'with open(os.environ["GITHUB_EVENT_PATH"], encoding="utf-8") as f:\n'
            '    body = (json.load(f).get("pull_request") or {}).get("body") or ""\n'
            r'm = re.search(r"\*\*Tier:(?:\*\*[ \t]*|[ \t]*)([ABCD])\b", body)'
            "\n"
            'print(m.group(1) if m else "")\n'
        )
        inline_res = subprocess.run(
            [sys.executable, "-I", "-c", inline_code],
            cwd=d,
            env=env,
            capture_output=True,
            text=True,
        )
        return script_res, inline_res


def main():
    failures = 0
    suites = [
        (CASES, False, MAP, None),
        (NULL_CASES, True, MAP, None),
        (RECURSIVE_CASES, False, RECURSIVE_MAP, None),
        (RECURSIVE_NULL_CASES, True, RECURSIVE_MAP, None),
        (PROJECT_MAP_CASES, False, None, PROJECT_MAP),
        (PRECEDENCE_CASES, False, PRECEDENCE_MAP, None),
    ]
    total = sum(len(cases) for cases, _, _, _ in suites) + len(INVALID_RECURSIVE_PATTERNS) + 2
    for cases, null, tier_map, map_path in suites:
        for files, declared, expected, why in cases:
            got = run(files, declared, null=null, tier_map=tier_map, map_path=map_path)
            if got.returncode != expected:
                failures += 1
                print(f"FAIL {why}\n  files={files} declared={declared!r}\n"
                      f"  expected {expected}, got {got.returncode}\n"
                      f"  stdout: {got.stdout.strip()}\n  stderr: {got.stderr.strip()}")
    for bad_pattern, why in INVALID_RECURSIVE_PATTERNS:
        bad_map = {"version": 1, "default": "C", "paths": {"D": [bad_pattern]}}
        got = run(["a.txt"], "D", tier_map=bad_map)
        if got.returncode != 2:
            failures += 1
            print(f"FAIL {why}\n  pattern={bad_pattern!r}\n"
                  f"  expected 2, got {got.returncode}\n"
                  f"  stdout: {got.stdout.strip()}\n  stderr: {got.stderr.strip()}")
    script_res, inline_res = run_isolated_shadow_cases()
    if script_res.returncode != 0:
        failures += 1
        print("FAIL python3 -I ignores hostile script-dir/PYTHONPATH json.py/argparse.py when running tier-floor.py\n"
              f"  expected 0, got {script_res.returncode}\n"
              f"  stdout: {script_res.stdout.strip()}\n  stderr: {script_res.stderr.strip()}")
    if inline_res.returncode != 0 or inline_res.stdout.strip() != "C":
        failures += 1
        print("FAIL python3 -I -c ignores hostile cwd/PYTHONPATH json.py/re.py when parsing GITHUB_EVENT_PATH\n"
              f"  expected (0, 'C'), got ({inline_res.returncode}, {inline_res.stdout.strip()!r})\n"
              f"  stderr: {inline_res.stderr.strip()}")
    print(f"{total - failures}/{total} cases pass")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
