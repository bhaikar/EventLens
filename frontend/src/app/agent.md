# Dashboard

[layout.tsx](layout.tsx) loads fonts and [globals.css](globals.css). [page.tsx](page.tsx) loads local events after mount, manages the editor and shows cards filtered by date and search.

## Part 1 · Workflow checkpoint

Keep the saved list intact when filtering. Save changes before updating state so a failed write cannot appear successful. If saved data cannot be read, show an error and disable creation. Check the affected flow at phone and desktop widths and update this guide when routes, layout or dashboard behavior change.
