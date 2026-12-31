"""Step-by-step tracer.

This file is pure standard-library Python. The browser loads it into the
Pyodide (WebAssembly) sandbox; pytest imports it directly to test it on
trusted snippets. The FastAPI server NEVER calls it with user code.
"""
import builtins
import io
import json
import sys
import types

FILENAME = "<user>"
HIDDEN = {"__builtins__", "__name__", "__doc__", "__module__", "__qualname__",
          "__firstlineno__", "__static_attributes__", "__classdict__",
          "__classdictcell__", "__classcell__", "__class__", "__annotations__",
          "__annotate__", "__annotate_func__", "__conditional_annotations__"}


class StopTrace(BaseException):
    """Raised when a limit is reached (BaseException: `except Exception` cannot swallow it)."""


class LimitedOutput(io.TextIOBase):
    def __init__(self, limit):
        self.limit, self.parts, self.size = limit, [], 0

    def writable(self):
        return True

    def write(self, text):
        if self.size + len(text) > self.limit:
            self.parts.append(text[: self.limit - self.size])
            self.size = self.limit
            raise StopTrace("Output limit reached")
        self.parts.append(text)
        self.size += len(text)
        return len(text)

    def getvalue(self):
        return "".join(self.parts)


class Snapshot:
    """Serialises values without calling user-defined __repr__ or __str__."""

    def __init__(self, limits):
        self.limits, self.heap = limits, {}

    def clip(self, text):
        n = self.limits["max_string"]
        return text if len(text) <= n else text[:n] + "…"

    def value(self, v):
        t = type(v)
        if t in (int, float, bool, complex, type(None)):
            if t is int and v.bit_length() > 600:
                return {"type": "int", "v": f"<int with {v.bit_length()} bits>"}
            return {"type": t.__name__, "v": repr(v)}
        if t in (str, bytes):
            return {"type": t.__name__, "v": self.clip(repr(v[: self.limits["max_string"] + 1]))}
        if t in (types.FunctionType, types.MethodType, types.BuiltinFunctionType):
            return {"type": "function", "v": f"function {v.__name__}"}
        if t is types.ModuleType:
            return {"type": "module", "v": f"module {v.__name__}"}
        return self.reference(v)

    def reference(self, v):
        key = str(id(v))
        t = type(v)
        name = t.__name__
        if key not in self.heap:
            if len(self.heap) >= self.limits["max_heap_objects"]:
                return {"type": name, "v": f"<{name}: not shown>"}
            entry = self.heap[key] = {"type": name, "kind": "object", "items": []}
            cap = self.limits["max_items"]
            if t in (list, tuple, set, frozenset):
                entry["kind"] = "sequence"
                seq = list(v)
                entry["items"] = [[str(i), self.value(x)] for i, x in enumerate(seq[:cap])]
                entry["more"] = max(0, len(seq) - cap)
            elif t is dict:
                entry["kind"] = "mapping"
                pairs = list(v.items())
                entry["items"] = [[self.label(k), self.value(x)] for k, x in pairs[:cap]]
                entry["more"] = max(0, len(pairs) - cap)
            elif isinstance(v, type):
                entry["kind"], entry["type"] = "class", f"class {v.__name__}"
                entry["items"] = [[k, self.value(x)] for k, x in list(vars(v).items())
                                  if not k.startswith("__")][:cap]
            else:
                entry["items"] = [[k, self.value(x)] for k, x in self.attributes(v)[:cap]]
        return {"type": name, "ref": key}

    def label(self, k):
        if type(k) in (str, int, float, bool, type(None)):
            return self.clip(repr(k))
        return f"<{type(k).__name__}>"

    @staticmethod
    def attributes(v):
        try:
            found = dict(object.__getattribute__(v, "__dict__"))
        except AttributeError:
            found = {}
        for cls in type(v).__mro__:
            slots = cls.__dict__.get("__slots__", ())
            for s in (slots,) if isinstance(slots, str) else slots:
                descriptor = cls.__dict__.get(s)
                try:
                    found[s] = descriptor.__get__(v, cls)
                except AttributeError:
                    pass
        return list(found.items())


def run_trace(code, inputs=None, limits=None):
    limits = dict(limits or {})
    result = {"steps": [], "output": "", "error": None, "truncated": None}
    try:
        compiled = compile(code, FILENAME, "exec")
    except SyntaxError as exc:
        result["error"] = {"type": type(exc).__name__, "message": exc.msg, "line": exc.lineno or 1}
        return result

    out = LimitedOutput(limits["max_output_chars"])
    feed = list(inputs or [])
    ids, counter = {}, [0]

    def fake_input(prompt=""):
        out.write(str(prompt))
        if not feed:
            raise EOFError("No more input lines. Add them in the Program input box.")
        line = feed.pop(0)
        out.write(line + "\n")
        return line

    def record(frame, event, arg):
        if len(result["steps"]) >= limits["max_steps"]:
            raise StopTrace("Step limit reached")
        stack, f = [], frame
        while f is not None:
            if f.f_code.co_filename == FILENAME:
                stack.append(f)
            f = f.f_back
        if len(stack) > limits["max_stack_depth"]:
            raise StopTrace("Call depth limit reached")
        snap, frames = Snapshot(limits), []
        for f in reversed(stack):
            if id(f) not in ids:
                counter[0] += 1
                ids[id(f)] = counter[0]
            local_vars = {k: snap.value(v) for k, v in list(f.f_locals.items())
                          if k not in HIDDEN and not k.startswith(".")}
            co = f.f_code
            frames.append({
                "id": ids[id(f)],
                "name": co.co_name,
                "line": f.f_lineno,
                "args": list(co.co_varnames[: co.co_argcount + co.co_kwonlyargcount]),
                "locals": local_vars,
            })
        step = {"line": frame.f_lineno, "event": event, "frames": frames}
        if event == "return":
            step["returnValue"] = snap.value(arg)
        if event == "exception":
            step["exception"] = arg[0].__name__
        step["heap"] = snap.heap
        step["outputLength"] = out.size
        result["steps"].append(step)

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != FILENAME:
            return None
        record(frame, event, arg)
        if event == "return":
            ids.pop(id(frame), None)
        return tracer

    safe_builtins = dict(vars(builtins))
    safe_builtins["input"] = fake_input
    namespace = {"__builtins__": safe_builtins, "__name__": "__main__"}
    old_out, old_err, old_trace = sys.stdout, sys.stderr, sys.gettrace()
    sys.stdout = sys.stderr = out
    try:
        sys.settrace(tracer)
        exec(compiled, namespace)
    except StopTrace as stop:
        result["truncated"] = str(stop)
    except BaseException as exc:  # includes SystemExit from user code
        sys.settrace(old_trace)
        line, tb = 1, exc.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == FILENAME:
                line = tb.tb_lineno
            tb = tb.tb_next
        try:
            message = str(exc)[:500]
        except BaseException:
            message = "(message unavailable)"
        result["error"] = {"type": type(exc).__name__, "message": message, "line": line}
    finally:
        sys.settrace(old_trace)
        sys.stdout, sys.stderr = old_out, old_err
    result["output"] = out.getvalue()
    return result


def run_trace_json(code, inputs_json, limits_json):
    return json.dumps(run_trace(code, json.loads(inputs_json), json.loads(limits_json)))
