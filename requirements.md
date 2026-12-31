# CodeXRay — Product requirements

## Purpose
CodeXRay is a browser-based Python learning and debugging tool. It helps people understand execution by combining a familiar code editor with a safe, step-by-step trace.

## Core experience
- Provide a Python editor with Run, Analyze, Format, example loading, program input, reset, clear, and save actions.
- Run Python in the existing browser-side WebAssembly sandbox; do not execute submitted code on the API server.
- After Run completes, show the complete captured program output immediately. Keep variable, call-stack, memory, and timeline state synchronized as the user navigates execution steps.
- Preserve the original step controls and update output to the selected step when stepping through a trace.
- Provide lessons and exercises, plus saved execution history and settings through the API.
- Preserve the existing dark visual design and responsive layout.

## Deployment and persistence
- Deliver a stable, permanently hosted website through Manus Webdev publication.
- Keep analysis and user code execution in the browser. Use the existing API for rule-based analysis, explanations, history, learning progress, and settings.
- Keep saved runs, lesson progress, and theme preferences in browser-local storage so different visitors do not see or modify each other's code or history.
- Keep the public API stateless and limited to analysis, formatting, execution policy, and explanations. Do not store visitors' code or outputs in shared server tables.
- Browser-local history persists in that browser profile; it is not synced across devices and may be removed when browser storage is cleared.
