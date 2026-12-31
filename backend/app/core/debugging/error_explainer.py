EXPLANATIONS = {
    "NameError": ("Python does not know this name.", "Check spelling and define it before use."),
    "UnboundLocalError": ("A local variable is used before it gets a value.", "Assign it first, or use global/nonlocal."),
    "TypeError": ("An operation got a value of the wrong type.", "Check types; convert with int() or str()."),
    "ValueError": ("The type is right but the value is not acceptable.", "Validate the value first."),
    "IndexError": ("The list position does not exist.", "Indexes go from 0 to len(list) - 1."),
    "KeyError": ("The dictionary has no such key.", "Use dict.get(key) or check 'key in dict'."),
    "AttributeError": ("This object has no such attribute or method.", "Check the object's type and the spelling."),
    "ZeroDivisionError": ("A number was divided by zero.", "Check the divisor before dividing."),
    "RecursionError": ("A function kept calling itself too deeply.", "Make sure the base case is reached."),
    "ModuleNotFoundError": ("This module is not available in the sandbox.", "Only the Python standard library is supported."),
    "EOFError": ("input() had nothing to read.", "Type one value per line in Program input."),
    "SyntaxError": ("Python could not read the code.", "Check colons, brackets and quotes."),
    "IndentationError": ("The indentation is wrong.", "Use 4 spaces for each block."),
    "AssertionError": ("An assert condition was False.", "Inspect the values in the condition."),
    "MemoryError": ("The program asked for too much memory.", "Use smaller data."),
}


def explain(error_type: str) -> dict:
    meaning, fix = EXPLANATIONS.get(
        error_type, ("The program raised an error.", "Read the message and inspect that line."))
    return {"explanation": meaning, "suggestion": fix}
