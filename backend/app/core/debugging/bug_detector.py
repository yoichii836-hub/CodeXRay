"""Rule-based checks. Heuristics: they can miss bugs and can raise false alarms."""
import ast
import builtins

SHADOWABLE = {"list", "dict", "set", "str", "int", "sum", "max", "min", "len", "input",
              "print", "id", "type", "range", "sorted", "tuple", "float"}
SCOPES = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)


def _issue(node, rule, severity, message, suggestion):
    return {"line": node.lineno, "rule": rule, "severity": severity,
            "message": message, "suggestion": suggestion}


def _is_const(node, value):
    return isinstance(node, ast.Constant) and node.value is value


def _walk_same_loop(statements):
    """Yield nodes belonging to this loop (skips nested loops and functions for `break`)."""
    stack = list(statements)
    while stack:
        node = stack.pop()
        yield node
        if not isinstance(node, SCOPES + (ast.For, ast.While)):
            stack.extend(ast.iter_child_nodes(node))


def detect(tree: ast.AST) -> list[dict]:
    issues = []
    stored, loaded, imported, bound = {}, set(), {}, set(dir(builtins)) | {"__name__", "__file__"}
    star_import = False

    for node in ast.walk(tree):
        if isinstance(node, ast.Name):
            if isinstance(node.ctx, ast.Load):
                loaded.add(node.id)
            else:
                bound.add(node.id)
                stored.setdefault(node.id, node)
                if node.id in SHADOWABLE and isinstance(node.ctx, ast.Store):
                    issues.append(_issue(node, "shadow-builtin", "warning",
                        f"'{node.id}' hides Python's built-in {node.id}().",
                        f"Rename the variable, for example my_{node.id}."))
        elif isinstance(node, ast.arg):
            bound.add(node.arg)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            bound.add(node.name)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in node.names:
                if alias.name == "*":
                    star_import = True
                    continue
                name = (alias.asname or alias.name).split(".")[0]
                bound.add(name)
                imported[name] = node
        elif isinstance(node, ast.ExceptHandler):
            if node.name:
                bound.add(node.name)
            if node.type is None:
                issues.append(_issue(node, "bare-except", "warning",
                    "A bare except hides every error, including typos.",
                    "Catch a specific error, e.g. except ValueError:"))
        elif isinstance(node, (ast.MatchAs, ast.MatchStar)) and node.name:
            bound.add(node.name)

        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
            for default in node.args.defaults + [d for d in node.args.kw_defaults if d]:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    issues.append(_issue(default, "mutable-default", "error",
                        "A list/dict default is shared between all calls.",
                        "Use None as the default and create the value inside the function."))
        if isinstance(node, ast.Compare):
            left = node.left
            for op, right in zip(node.ops, node.comparators):
                if isinstance(op, (ast.Eq, ast.NotEq)) and (_is_const(right, None) or _is_const(left, None)):
                    issues.append(_issue(node, "none-compare", "info",
                        "Comparing with None using == or !=.", "Use 'is None' or 'is not None'."))
                if isinstance(op, (ast.Is, ast.IsNot)) and any(
                        isinstance(x, ast.Constant) and type(x.value) in (int, str, float)
                        for x in (left, right)):
                    issues.append(_issue(node, "is-literal", "error",
                        "'is' checks identity, not equality.", "Use == or !=."))
                left = right
        if (isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod))
                and isinstance(node.right, ast.Constant) and node.right.value == 0):
            issues.append(_issue(node, "zero-division", "error",
                "Division by zero will raise ZeroDivisionError.", "Check the divisor first."))
        if isinstance(node, ast.While) and isinstance(node.test, ast.Constant) and node.test.value:
            exits = (ast.Break, ast.Return, ast.Raise)
            own = any(isinstance(n, exits) for n in _walk_same_loop(node.body))
            returns = any(isinstance(n, (ast.Return, ast.Raise)) for n in ast.walk(node))
            if not own and not returns:
                issues.append(_issue(node, "infinite-loop", "error",
                    "This loop has no visible way to stop.", "Add a break or change the condition."))
        if isinstance(node, ast.For) and isinstance(node.iter, ast.Name):
            for inner in ast.walk(node):
                if (isinstance(inner, ast.Call) and isinstance(inner.func, ast.Attribute)
                        and isinstance(inner.func.value, ast.Name)
                        and inner.func.value.id == node.iter.id
                        and inner.func.attr in {"remove", "pop", "insert", "append"}):
                    issues.append(_issue(inner, "modify-while-iterating", "warning",
                        f"Changing '{node.iter.id}' while looping over it can skip items.",
                        f"Loop over a copy: for x in {node.iter.id}[:]:"))
        for field in ("body", "orelse", "finalbody"):
            block = getattr(node, field, None)
            if isinstance(block, list):
                for first, second in zip(block, block[1:]):
                    if isinstance(first, (ast.Return, ast.Raise, ast.Break, ast.Continue)):
                        issues.append(_issue(second, "unreachable", "warning",
                            "This line can never run.", "Remove it or move it above."))
                        break

    for name, node in imported.items():
        if name not in loaded:
            issues.append(_issue(node, "unused-import", "info",
                f"'{name}' is imported but never used.", "Remove the import."))
    if not star_import:
        seen = set()
        for node in ast.walk(tree):
            if (isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load)
                    and node.id not in bound and node.id not in seen):
                seen.add(node.id)
                issues.append(_issue(node, "undefined-name", "error",
                    f"'{node.id}' is never defined.", "Check the spelling or assign it first."))
    for func in (n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))):
        shared = {x for n in ast.walk(func) if isinstance(n, (ast.Global, ast.Nonlocal)) for x in n.names}
        used = {n.id for n in ast.walk(func) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load)}
        reported = set()
        for n in ast.walk(func):
            if isinstance(n, ast.Assign):
                for target in n.targets:
                    if (isinstance(target, ast.Name) and target.id not in used | shared | reported
                            and not target.id.startswith("_")):
                        reported.add(target.id)
                        issues.append(_issue(target, "unused-variable", "info",
                            f"'{target.id}' is assigned but never used.", "Use it or remove it."))
    return sorted(issues, key=lambda i: i["line"])
