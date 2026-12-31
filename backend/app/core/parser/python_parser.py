import ast
import re

from .ast_analyzer import summarize
from .syntax_validator import validate


def parse(code: str) -> dict:
    tree, error = validate(code)
    return {"tree": tree, "syntax_error": error, "summary": summarize(tree) if tree else None}


def format_code(code: str) -> str:
    """Safe tidy-up: leading tabs, trailing spaces, final newline.
    Keeps the original if the change would alter the program's meaning."""
    lines = []
    for line in code.replace("\r\n", "\n").split("\n"):
        indent = re.match(r"[ \t]*", line).group()
        lines.append((indent.replace("\t", "    ") + line[len(indent):]).rstrip())
    tidy = "\n".join(lines).rstrip("\n") + "\n"
    try:
        if ast.dump(ast.parse(code)) != ast.dump(ast.parse(tidy)):
            return code
    except (SyntaxError, ValueError):
        pass
    return tidy
