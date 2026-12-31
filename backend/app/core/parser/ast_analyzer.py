import ast


def summarize(tree: ast.AST) -> dict:
    nodes = list(ast.walk(tree))
    imports = []
    for n in nodes:
        if isinstance(n, ast.Import):
            imports += [a.name for a in n.names]
        elif isinstance(n, ast.ImportFrom):
            imports.append(n.module or ".")
    return {
        "functions": [n.name for n in nodes if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))],
        "classes": [n.name for n in nodes if isinstance(n, ast.ClassDef)],
        "loops": sum(isinstance(n, (ast.For, ast.While, ast.AsyncFor)) for n in nodes),
        "conditions": sum(isinstance(n, ast.If) for n in nodes),
        "imports": sorted(set(imports)),
    }
