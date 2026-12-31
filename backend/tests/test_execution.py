def test_output_and_steps(trace):
    r = trace("x = 1\nx += 1\nprint(x)")
    assert r["output"] == "2\n" and r["error"] is None
    assert [s["line"] for s in r["steps"] if s["event"] == "line"] == [1, 2, 3]


def test_runtime_error_line(trace):
    r = trace("a = [1]\nprint(a[5])")
    assert r["error"]["type"] == "IndexError" and r["error"]["line"] == 2


def test_input(trace):
    assert trace("print('hi ' + input())", ["sam"])["output"] == "sam\nhi sam\n"
    assert trace("input()")["error"]["type"] == "EOFError"


def test_step_limit(trace):
    r = trace("while True:\n    pass", max_steps=20)
    assert r["truncated"] == "Step limit reached" and len(r["steps"]) == 20


def test_output_limit(trace):
    r = trace("print('a' * 100)", max_output_chars=10)
    assert r["truncated"] == "Output limit reached" and len(r["output"]) == 10


def test_syntax_error(trace):
    assert trace("def")["error"]["type"] == "SyntaxError"
