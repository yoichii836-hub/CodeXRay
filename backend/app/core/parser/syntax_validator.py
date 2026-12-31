import ast

HINTS = {
    "expected ':'": "Add a colon (:) at the end of the if / for / while / def / class line.",
    "was never closed": "A bracket or quote was opened but not closed.",
    "unterminated": "A string is missing its closing quote.",
    "expected an indented block": "The lines inside this block must be indented by 4 spaces.",
    "unexpected indent": "This line has extra spaces at the start.",
    "unindent does not match": "Indentation is inconsistent. Use 4 spaces everywhere.",
    "Maybe you meant '=='": "Use == to compare values; = assigns a value.",
    "cannot assign": "The left side of = must be a variable name.",
    "Missing parentheses in call to 'print'": "Python 3 needs print(...) with parentheses.",
}


def validate(code: str):
    """Return (tree, None) or (None, error_dict). Parsing never executes code."""
    try:
        return ast.parse(code), None
    except SyntaxError as exc:
        hint = next((h for key, h in HINTS.items() if key in (exc.msg or "")),
                    "Check this line and the line just above it.")
        return None, {"type": type(exc).__name__, "message": exc.msg,
                      "line": exc.lineno or 1, "column": exc.offset or 1, "hint": hint}
    except (ValueError, RecursionError, MemoryError) as exc:
        return None, {"type": type(exc).__name__, "message": "Code is too complex to parse.",
                      "line": 1, "column": 1, "hint": "Simplify the code."}
