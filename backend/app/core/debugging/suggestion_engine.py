from ..parser.python_parser import parse
from ..sandbox.security_validator import security_notes
from .bug_detector import detect

DISCLAIMER = "Heuristic checks only. No warnings does not mean the code is correct."


def analyze(code: str) -> dict:
    parsed = parse(code)
    tree = parsed["tree"]
    try:
        issues = detect(tree) if tree else []
    except RecursionError:
        issues = []
    return {
        "valid": tree is not None,
        "syntax_error": parsed["syntax_error"],
        "summary": parsed["summary"],
        "issues": issues,
        "security_notes": security_notes(tree) if tree else [],
        "disclaimer": DISCLAIMER,
    }
