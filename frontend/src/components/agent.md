# Editor and covers

[Editor.tsx](Editor.tsx) handles form input, validation and delete confirmation. [Cover.tsx](Cover.tsx) draws Wave, Sunset and Bloom using SVG.

## Part 1 · Workflow checkpoint

New events receive an ID. Edits keep the original ID. The editor calls the dashboard's commit function with a validated record or, after confirmed deletion, null. Cancel must leave the saved event intact. Check these interactions and update this guide when component behavior or props change.
