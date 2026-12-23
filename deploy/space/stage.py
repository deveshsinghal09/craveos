"""Prepare an isolated Space upload from tracked source and a reviewed benchmark."""

import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
target = Path(tempfile.mkdtemp(prefix="craveos-space-", dir=root.parent))
files = subprocess.check_output(["git", "ls-files", "apps", "packages"], cwd=root).decode().splitlines()
files += ["LICENSE", "THIRD_PARTY_LICENSES.md", "package.json", "tsconfig.json",
          "pnpm-lock.yaml", "pnpm-workspace.yaml"]
for name in files:
    if ".test." in name or name.endswith(("test-db.ts","fixture.ts","smoke.ts","inspector.ts")) or "/src/evaluation/" in name:
        continue
    if Path(name).suffix not in {".tsx",".ts",".json",".mjs",".css",".sql",".md",".yaml",".jpg",".png",".js",".glb",".webp"} and name != "LICENSE":
        raise ValueError(name)
    dest = target / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(subprocess.check_output(["git","show","HEAD:"+name],cwd=root))
for name in ["README.md","Dockerfile","start.sh"]:
    (target/name).write_text((root/"deploy/space"/name).read_text(encoding="utf-8-sig"),encoding="utf-8",newline="\n")
report = root/"evals/reports/dashboard.json"
if report.exists():
    import hashlib
    if hashlib.sha256(report.read_bytes()).hexdigest() != "0a680239ea67e806be038a62fdb6dc85d0675b579d74becdf7d9b04513e4f8cc":
        raise ValueError("Review new dashboard artifact before publishing")
    (target/"evals/reports").mkdir(parents=True)
    (target/"evals/reports/dashboard.json").write_bytes(report.read_bytes())
print(target)
