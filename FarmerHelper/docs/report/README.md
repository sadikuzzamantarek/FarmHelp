# FarmHelper progress report (LaTeX)

Supervisor-facing progress report, generated 2026-12-13. It summarises what a
reviewer can demonstrate today, how much of the SRS is implemented, the evidence
behind each claim, and the open blockers.

## Files

| Path | Purpose |
|---|---|
| `main.tex` | The whole report (single file, pdfLaTeX) |
| `figures/*.png` | 15 device screenshots captured on the Pixel 6a emulator |
| `check_tex.py` | Small structural check: environment/brace balance, missing figures |

## Build on Overleaf

1. Zip this folder (`docs/report`) or upload `main.tex` and the `figures/` folder
   into a new Overleaf project, keeping the folder structure.
2. Menu -> Compiler: **pdfLaTeX** (default). No shell-escape, no fonts to install.
3. Recompile. Expected output: about 11 pages, A4.

Local build with a TeX distribution:

```
cd docs/report
pdflatex main.tex
pdflatex main.tex   # second pass for the table of contents and page refs
```

## Structure

1. Title page and status summary
2. Executive summary: state of the project, indicators, honest caveats
3. System in one page: architecture, roles, data volume
4. Ten verified working scenarios, each with steps and screenshot
5. Requirement coverage against FR-01 to FR-22 of `docs/doc.md`
6. Evidence: static checks, runtime checks, explicit non-claims
7. Known limitations and risk register (P1 to P4) with the fix plan
8. Work completed and repository state
9. Next steps and questions for the supervisors
10. Appendices: how to reproduce the demo, document index

## Notes

- Every screenshot is a real capture; the only edit is downscaling to 760 px wide.
- Test data created while capturing evidence: one land (`North plot`, 1 acre) and
  one booking request for `Provider_51`. Both can be deleted without affecting code.
- The report deliberately separates "works", "partial" and "not built"; it should
  read as an honest status, not a sales sheet.
