# Public repository safety

This repository contains PPIC application code, documentation, empty input
templates, and synthetic test fixtures only. It must never contain operational
sales, inventory, store, supplier, BOM, POS, credential, report, or production
output data.

Before committing, run:

```bash
git status --short
git diff --cached --name-only
```

Only add input files whose names end in `.template.csv`. Keep live PPIC files
on the authorized PPIC laptop or in an approved private storage location.

`SBK_POS_API_TOKEN` must be configured only as a local environment variable;
never add it to a file, issue, pull request, or chat transcript.
