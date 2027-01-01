"""Preview a lab profile. Only --run starts a local server."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shlex
import sys

HERE = Path(__file__).resolve().parent


def build(name, root, port):
    p = json.loads((HERE / (name + ".json")).read_text())
    files = [root / "weights" / f for f in p["weights"]]
    template = root / "template.jinja"
    values = dict(model=str(files[0]), draft=str(files[1]),
                  template=str(template), port=str(port))
    args = [str(root / "server/llama-server")] + [s.format(**values) for s in p["args"]]
    paths = [root / d for d in p["libraries"]]
    env = dict(p["environment"], LD_LIBRARY_PATH=":".join(map(str, paths)))
    return p, files + [template], args, env


def preflight(root, profile, files):
    errors = []
    for d in profile["libraries"]:
        if not (root / d).is_dir():
            errors.append("Missing directory " + str(root / d))
    for f in files:
        if not f.is_file() or not f.stat().st_size:
            errors.append("Missing or empty file " + str(f))
    for rel, expected in profile["sha256"].items():
        path = root / rel
        if not path.is_file():
            errors.append("Missing " + rel)
            continue
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                errors.append("Different build " + rel)
    if not os.access(root / "server/llama-server", os.X_OK):
        errors.append("Server is not executable")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", choices=["qwen4", "glimmer"])
    parser.add_argument("--root", type=Path)
    parser.add_argument("--port", type=int, default=8080)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--run", action="store_true")
    opts = parser.parse_args()
    if not 1 <= opts.port <= 65535:
        parser.error("Port out of range")
    root = (opts.root or Path("runtime") / opts.profile).resolve()
    if sys.platform == "linux" and ":" in str(root):
        parser.error("Library paths cannot contain a colon")
    p, files, args, env = build(opts.profile, root, opts.port)
    if not (opts.check or opts.run):
        print(shlex.join(["env"] + [k + "=" + v for k, v in env.items()] + args))
        return
    if sys.platform != "linux":
        parser.error("Checking and running these builds requires Linux")
    errors = preflight(root, p, files)
    if errors:
        parser.error("\n".join(errors))
    if opts.run:
        os.execve(args[0], args, {**os.environ, **env})
    print("Recorded binaries match. Model and template files present. Server not started.")


if __name__ == "__main__":
    main()
