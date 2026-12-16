# cavuq design notes

These design notes explain why cavuq keeps its alias depth report sorted, small and free of runtime dependencies.

Covers alias depth for YAML documents. Out of scope: everything else.

- Reproducible output, ordered findings.
- Offline, no packages beyond the standard library.
- A document can hold several streams separated by ---, so this case is handled explicitly.
