# PPIC Agent Suite

PPIC Agent Suite adalah workspace dan paket skill Codex khusus untuk workflow PPIC: forecast harian, rencana produksi, kebutuhan bahan baku, dan alert operasional.

## Struktur Utama

- `codex-skills/`: skill PPIC untuk Codex
- `ppic-workspace/`: input, context, output, dan run history PPIC
- `ppic-tools/`: CLI, engine, workbook generator, dan test suite
- `docs/`: usage guide, demo script, dan implementation plan
- `scripts/`: installer skill ke `~/.codex/skills`

## Skill

- `ppic-forecast-planner`

## Instalasi Skill ke Codex

macOS/Linux symlink:

```bash
zsh scripts/symlink-ppic-skills.sh
```

macOS/Linux copy:

```bash
zsh scripts/install-ppic-skills.sh
```

Windows symlink:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\symlink-ppic-skills.ps1
```

Windows copy:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-ppic-skills.ps1
```
