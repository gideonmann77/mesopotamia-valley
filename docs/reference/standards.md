# PYTHON
- Python is the preferred language for implementation.
- Use UV for running python and managing dependencies.

# Executables

All project binaries live in a `bin/` directory at the project root. Each binary is a thin shell wrapper that invokes the underlying Python entry point via `uv run`.

Convention:
- Binaries are runnable from the project root as `bin/<name>`
- Each `docs/<element>/README.md` spec corresponds to a `bin/<name>` executable when applicable
- Wrapper scripts use `#!/usr/bin/env bash` and `exec uv run ...`
- Scripts should `cd` to the project root (relative to their own location) so they work regardless of the caller's working directory
