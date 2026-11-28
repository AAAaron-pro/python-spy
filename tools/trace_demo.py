"""Run a demo snippet under sys.settrace and record one frame per executed line (Python Tutor style, much smaller).

Each step: {"line": line that just ran (1-based), "cap": caption, "stack": [{"fn", "vars": [[name, val]]}],
            "heap": {n: obj}, "out": stdout so far, "err": exception text or absent}
val is {"v": repr} for plain values or {"r": n} pointing at heap object n (n is stable for the whole demo).
"""
import contextlib, inspect, io, sys, types

MAX_STEPS = 90
FILE = "<demo>"


def _short(s, n=48):
    return s if len(s) <= n else s[: n - 1] + "…"


def trace(code):
    raw = code.strip("\n").split("\n")
    caps = {i + 1: l.split("#>", 1)[1].strip() for i, l in enumerate(raw) if "#>" in l}
    clean = [l.split("#>", 1)[0].rstrip() for l in raw]
    src = "\n".join(clean)
    ids, keep = {}, []
    steps = []
    out = io.StringIO()
    last = {}  # frame -> line that ran most recently in it
    g = {"__name__": "__main__"}

    def num(o):
        if id(o) not in ids:
            ids[id(o)] = len(ids) + 1
            keep.append(o)  # keep alive so ids stay unique
        return ids[id(o)]

    def enc(v, heap, depth):
        if v is None or isinstance(v, (bool, int, float, str)):
            return {"v": _short(repr(v))}
        user_cls = isinstance(v, type) and v.__module__ == "__main__"
        user_obj = type(v).__module__ == "__main__" and not isinstance(v, (type, types.FunctionType))
        if isinstance(v, (list, tuple, dict, set)) or user_cls or user_obj:
            n = num(v)
            if n not in heap and depth < 5:
                heap[n] = None
                heap[n] = describe(v, heap, depth + 1)
            return {"r": n}
        if isinstance(v, types.FunctionType):
            return {"v": f"函式 {v.__name__}"}
        if isinstance(v, type):
            return {"v": f"類別 {v.__name__}"}
        return {"v": _short(repr(v))}

    def describe(v, heap, depth):
        if isinstance(v, (list, tuple, set)):
            return {"k": type(v).__name__, "items": [enc(x, heap, depth) for x in (sorted(v, key=repr) if isinstance(v, set) else v)]}
        if isinstance(v, dict):
            return {"k": "dict", "items": [[enc(a, heap, depth), enc(b, heap, depth)] for a, b in v.items()]}
        if isinstance(v, type):
            attrs = [[k, enc(x, heap, depth)] for k, x in vars(v).items()
                     if not k.startswith("__") and not callable(x) and not isinstance(x, (property, classmethod, staticmethod))]
            meths = [k for k, x in vars(v).items() if not k.startswith("__") and (callable(x) or isinstance(x, (property, classmethod, staticmethod)))]
            meths += [k for k in ("__init__", "__str__") if k in vars(v)]
            return {"k": "class", "name": v.__name__, "bases": [b.__name__ for b in v.__bases__ if b is not object],
                    "attrs": attrs, "methods": meths}
        return {"k": "obj", "cls": type(v).__name__, "attrs": [[k, enc(x, heap, depth)] for k, x in vars(v).items()]}

    def snap(frame, line, extra_cap=None, err=None):
        if len(steps) >= MAX_STEPS:
            return
        chain = []
        f = frame
        while f is not None and f.f_code.co_filename == FILE:
            chain.append(f)
            f = f.f_back
        heap, stack = {}, []
        for f in reversed(chain):
            is_mod = f.f_code.co_name == "<module>"
            items = [(k, x) for k, x in f.f_locals.items()
                     if not k.startswith("__") and not isinstance(x, types.ModuleType)
                     and not (is_mod and isinstance(x, type) and x.__module__ != "__main__")]
            stack.append({"fn": "全域" if is_mod else f.f_code.co_name, "vars": [[k, enc(x, heap, 0)] for k, x in items]})
        cap = caps.get(line, "")
        if extra_cap:
            cap = (cap + "　" if cap else "") + extra_cap
        st = {"line": line, "cap": cap, "stack": stack, "heap": heap, "out": out.getvalue()}
        if err:
            st["err"] = err
        steps.append(st)

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != FILE:
            return None
        if event == "call":
            if frame.f_code.co_name != "<module>" and not frame.f_code.co_flags & inspect.CO_OPTIMIZED:
                return None  # class body: defining methods step by step teaches nothing
            last[frame] = None
            if frame.f_code.co_name != "<module>":
                snap(frame, frame.f_code.co_firstlineno, f"進入 {frame.f_code.co_name}()")
        elif event == "line":
            if last.get(frame):
                snap(frame, last[frame])
            last[frame] = frame.f_lineno
        elif event == "return":
            if last.get(frame):
                rv = "" if frame.f_code.co_name == "<module>" else f"{frame.f_code.co_name}() 回傳 {_short(repr(arg), 30)}"
                snap(frame, last[frame], rv or None)
            last.pop(frame, None)
        return tracer

    err = None
    with contextlib.redirect_stdout(out):
        sys.settrace(tracer)
        try:
            exec(compile(src, FILE, "exec"), g)
        except Exception as e:  # demo meant to crash: show it as the last frame
            err = f"{type(e).__name__}: {e}"
        finally:
            sys.settrace(None)
    if err and steps:
        steps[-1]["err"] = err
    return {"code": src, "steps": steps, "truncated": len(steps) >= MAX_STEPS}


if __name__ == "__main__":
    import json
    sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
    from demos import DEMOS
    for topic, title, code in DEMOS:
        t = trace(code)
        print(f"{topic:8} {len(t['steps']):3} steps  {title}  | out={t['steps'][-1]['out']!r}"[:150])
