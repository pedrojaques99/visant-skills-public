"""Generate storyboard key frames in parallel via the skill's render.py (ai-generate-image).
Usage: python -I frames.py frames.json [name ...]   (outputs go to out/ next to frames.json)
frames.json: {"defaults": {...args}, "refs": {"key": url}, "frames": [{"name", "prompt", "refs": [keys], "after": "name"?}]}
A ref key "@name" means the URL of an already generated frame (read from out/<name>.url).
Frames without unmet "@" deps run first, in parallel; the rest run when their deps exist.
"""
import json, os, subprocess, sys, concurrent.futures as cf

RENDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "render.py")
cfg = json.load(open(sys.argv[1], encoding="utf-8"))
only = set(sys.argv[2:])
out = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), "out"); os.makedirs(out, exist_ok=True)


def url_of(ref):
    if ref.startswith("@"):
        p = os.path.join(out, ref[1:] + ".url")
        return open(p).read().strip() if os.path.exists(p) else None
    return cfg["refs"][ref]


def run(f):
    args = dict(cfg["defaults"]); args["prompt"] = f["prompt"]
    args["referenceImages"] = [url_of(r) for r in f.get("refs", [])]
    a = os.path.join(out, f["name"] + "_args.json")
    json.dump(args, open(a, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    r = subprocess.run([sys.executable, "-I", RENDER, a, os.path.join(out, f["name"] + ".png"),
                        "--tool", "ai-generate-image"], capture_output=True, text=True)
    line = (r.stdout.strip().splitlines() or [""])[-1]
    try:
        u = json.loads(line)["url"]
        # the Visant router can silently fall back to Ideogram (1 character ref only): discard those
        log = [json.loads(l) for l in open(os.path.join(out, "takes.jsonl"), encoding="utf-8")]
        model = next((e.get("model") or "" for e in reversed(log) if e["out"] == f["name"] + ".png"), "")
        if "ideogram" in model:
            os.makedirs(os.path.join(out, "_discard"), exist_ok=True)
            os.replace(os.path.join(out, f["name"] + ".png"), os.path.join(out, "_discard", f["name"] + "_ideogram.png"))
            return f["name"] + " DISCARDED (fell back to " + model + ")"
        open(os.path.join(out, f["name"] + ".url"), "w").write(u)
        return f["name"] + " OK"
    except Exception:
        return f["name"] + " FAIL " + (r.stdout + r.stderr)[-300:]


todo = [f for f in cfg["frames"] if not only or f["name"] in only]
while todo:
    ready = [f for f in todo if all(url_of(r) for r in f.get("refs", []))]
    if not ready:
        sys.exit("blocked: " + ", ".join(f["name"] for f in todo))
    with cf.ThreadPoolExecutor(8) as ex:
        for msg in ex.map(run, ready):
            print(msg, flush=True)
    done = {f["name"] for f in ready}
    todo = [f for f in todo if f["name"] not in done]
