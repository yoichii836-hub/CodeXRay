import pytest

from app.core.debugging.suggestion_engine import analyze


@pytest.mark.parametrize("code,rule", [
    ("def f(a=[]):\n    return a", "mutable-default"),
    ("try:\n    pass\nexcept:\n    pass", "bare-except"),
    ("x = None\nif x == None:\n    pass", "none-compare"),
    ("x = 1\nprint(x is 1)", "is-literal"),
    ("print(1 / 0)", "zero-division"),
    ("while True:\n    pass", "infinite-loop"),
    ("print(totl)", "undefined-name"),
    ("list = []", "shadow-builtin"),
    ("a = [1]\nfor x in a:\n    a.remove(x)", "modify-while-iterating"),
    ("def f():\n    return 1\n    print()", "unreachable"),
    ("import os", "unused-import"),
    ("def f():\n    y = 1", "unused-variable"),
])
def test_rules(code, rule):
    assert rule in [i["rule"] for i in analyze(code)["issues"]]


def test_clean_code_has_no_issues():
    assert analyze("def sq(n):\n    return n * n\n\nprint(sq(3))")["issues"] == []
