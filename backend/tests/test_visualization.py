def test_variable_changes(trace):
    steps = trace("x = 1\nx = 'a'\ndel x\ny = 0")["steps"]
    seen = [s["frames"][0]["locals"].get("x", {}).get("type") for s in steps]
    assert seen[:4] == [None, None, "int", "str"]  # call, then state before each line
    assert seen[4] is None  # deleted


def test_call_stack_args_and_return(trace):
    steps = trace("def add(a, b):\n    return a + b\nadd(2, 3)")["steps"]
    ret = next(s for s in steps if s["event"] == "return" and len(s["frames"]) == 2)
    frame = ret["frames"][-1]
    assert frame["name"] == "add" and frame["args"] == ["a", "b"]
    assert ret["returnValue"]["v"] == "5"


def test_shared_references_and_cycles(trace):
    last = trace("a = [1]\nb = a\na.append(a)\n")["steps"][-1]
    local = last["frames"][0]["locals"]
    assert local["a"]["ref"] == local["b"]["ref"]
    assert last["heap"][local["a"]["ref"]]["items"][1][1]["ref"] == local["a"]["ref"]


def test_objects_do_not_call_user_repr(trace):
    code = "class P:\n    def __init__(s):\n        s.n = 1\n    def __repr__(s):\n        print('REPR')\n        return 'x'\np = P()\n"
    r = trace(code)
    assert r["output"] == ""
    last = r["steps"][-1]
    obj = last["heap"][last["frames"][0]["locals"]["p"]["ref"]]
    assert obj["type"] == "P" and obj["items"][0][0] == "n"
