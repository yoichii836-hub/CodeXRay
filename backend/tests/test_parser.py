from app.core.parser.python_parser import format_code, parse


def test_summary():
    s = parse("import math\ndef f():\n    for i in range(2):\n        pass\n")["summary"]
    assert s["functions"] == ["f"] and s["loops"] == 1 and s["imports"] == ["math"]


def test_syntax_error_has_line_and_hint():
    error = parse("x = 1\nif x > 0\n    pass")["syntax_error"]
    assert error["line"] == 2 and "colon" in error["hint"]


def test_format_tabs_and_spaces():
    assert format_code("if 1:\n\tx = 1   \n\n\n") == "if 1:\n    x = 1\n"


def test_format_keeps_multiline_string():
    code = 's = """a   \nb"""\n'
    assert format_code(code) == code
