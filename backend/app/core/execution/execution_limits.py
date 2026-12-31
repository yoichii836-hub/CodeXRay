"""Single source of truth for execution limits (served to the browser sandbox)."""
LIMITS = {
    "max_code_chars": 20_000,
    "max_steps": 600,
    "max_output_chars": 10_000,
    "max_items": 30,
    "max_string": 200,
    "max_heap_objects": 80,
    "max_stack_depth": 60,
    "timeout_ms": 5_000,
}
