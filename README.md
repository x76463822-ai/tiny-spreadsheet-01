# Checked Sheets — tiny spreadsheet

A complete spreadsheet formula evaluator in one small TypeScript file.
Implements the full formula grammar from the task spec: cell and range
references, arithmetic, comparison, concatenation, percent, and the
built-in function set, with spec-exact error values and cycle detection.

## Layout

- `main.ts` — the whole evaluator, packed into a single entry file.
- `LICENSE` — MIT.