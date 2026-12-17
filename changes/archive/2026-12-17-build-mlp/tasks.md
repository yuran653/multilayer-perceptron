# Tasks: build-mlp

- [x] 1. Create `.venv`, `mlp/requirements.txt`, install (files: mlp/requirements.txt)
  Check: `.venv/bin/python -c "import numpy, matplotlib, pytest"`
- [x] 2. `data.py`: read/validate, split, standardize (R-mlp-01, R-mlp-02)
  Check: pytest on those tests
- [x] 3. `network.py`: layers, softmax, loss, forward/backward, SGD (R-mlp-03, R-mlp-04.a, .e)
  Check: finite-difference test passes
- [x] 4. `mlp.py` CLI: split, train (epoch lines, plots, save), predict (R-mlp-04.b-d, R-mlp-05)
  Check: split, train, predict run end to end on `mlp/data/data.csv`
- [x] 5. Import-allowlist test (R-mlp-06.a)
- [x] 6. Docs: `mlp/README.md`, AGENTS.md Python test command, architecture row, `.gitignore` for generated split/model files
- [x] Final: run every command in `AGENTS.md`; archive the change.

## Handoff

- **Current step:** done, archived
- **Last passing check:** all AGENTS.md commands
- **Blockers / gotchas:** none
