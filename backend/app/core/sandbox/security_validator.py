"""Informational notes only. This is NOT the security boundary.
Runtime isolation comes from the browser workers described in docs/SECURITY.md."""
import ast

RESTRICTED = {"os", "subprocess", "socket", "shutil", "ctypes", "urllib", "http",
              "requests", "multiprocessing", "threading", "js", "pyodide", "pyodide_js"}


def security_notes(tree: ast.AST) -> list[dict]:
    notes = []
    for node in ast.walk(tree):
        names = []
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            names = [node.module or ""]
        for name in names:
            if name.split(".")[0] in RESTRICTED:
                notes.append({"line": node.lineno,
                              "message": f"'{name}' has no access to your computer or network inside the sandbox."})
    return notes
