# Best Visual Skills

[English](README.md) | [简体中文](README.zh-CN.md)

A collection of visual-interface skills for AI coding agents. Each skill is a self-contained directory with a `SKILL.md` entry point and the references, assets, and helper scripts the agent may need.

## Skills

| Skill | Invoke | Source directory | What it covers |
| --- | --- | --- | --- |
| `liquid-glass` | `$liquid-glass` | [`skills/best-liquid-glass/`](skills/best-liquid-glass/) | Liquid Glass UI for React 19 and Tailwind CSS v4: the upstream WebGL2 component kit and its pinned snapshot, portable refraction controls, a Windows desktop-sampling core, and the liquid-orb / portal study. |
| `best-light-dark-switching` | `$best-light-dark-switching` | [`skills/best-light-dark-switching/`](skills/best-light-dark-switching/) | Light/dark theme switching with a draggable sun/moon control, optional automatic sunset scene, coordinated palettes, and a circular View Transition reveal. |

The folder name and skill name intentionally differ for the first skill: it is stored at `skills/best-liquid-glass/` and installs as `liquid-glass`.

## Requirements

- The `skills` CLI installation below requires **Node.js 22.20 or newer** (verified with `skills@1.11.0`).
- `liquid-glass` React components target **React 19**, **Tailwind CSS v4**, and an `@/` import alias. A few upstream components also require the exact UI SDK packages recorded by their upstream demo; use the upstream install command for your chosen component. Its optional Windows desktop core requires Windows 10 2004+, C++20, MSVC, and the Windows SDK.
- `best-light-dark-switching` ships self-contained React, CSS, and JavaScript modules. React is optional if you adapt the same interaction mechanisms in another framework.

## Install

### Global install for Codex (recommended)

This installs both skills into the user-level shared directory `~/.agents/skills/`:

```bash
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills -g -a codex -y
```

Install just one skill:

```bash
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills --skill liquid-glass -g -a codex -y
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills --skill best-light-dark-switching -g -a codex -y
```

### Project install

Run this in the target project to install into that project's `.agents/skills/` directory:

```bash
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills -p -a codex -y
```

### Other agents

Change `-a codex` to the agent you use, for example `-a claude-code` or `-a cursor`. Run `npx -y skills@1.11.0 add --help` for the supported agent names. If you omit `-g` and `-p`, the CLI uses project scope by default.

### Manual install

The skills are plain directories; no build step is required to install them.

```bash
git clone https://github.com/CaT-Hode/Best-Visual-Skills.git
mkdir -p ~/.agents/skills
cp -R Best-Visual-SKILLS/skills/best-liquid-glass ~/.agents/skills/liquid-glass
cp -R Best-Visual-SKILLS/skills/best-light-dark-switching ~/.agents/skills/best-light-dark-switching
```

On Windows PowerShell, install into the same shared user directory:

```powershell
git clone https://github.com/CaT-Hode/Best-Visual-Skills.git
$source = Join-Path (Get-Location) 'Best-Visual-SKILLS\skills'
$target = Join-Path $env:USERPROFILE '.agents\skills'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'best-liquid-glass') -Destination (Join-Path $target 'liquid-glass') -Recurse
Copy-Item -LiteralPath (Join-Path $source 'best-light-dark-switching') -Destination (Join-Path $target 'best-light-dark-switching') -Recurse
```

For a project-local manual install, replace `$env:USERPROFILE` with the project root; Codex discovers skills under `.agents/skills/` there as well. Restart the agent or reload its skill catalog after a manual copy.

## Use

Once installed, mention the skill by name in a request. In Codex and other hosts that accept dollar-prefixed skill mentions, use `$liquid-glass` or `$best-light-dark-switching`; otherwise ask for the skill by name or point the agent at the installed `SKILL.md`.

Examples:

- “Use `$liquid-glass` to add glass tabs and a confirmation dialog to this React screen. Keep the upstream components verbatim and follow the bundled layout rules.”
- “Use `$best-light-dark-switching` to add a draggable light/dark switch with keyboard support and a circular reveal to the existing theme system.”

Read the selected skill's `SKILL.md` and its linked references before applying it. The two skills solve separate concerns: use `liquid-glass` for glass controls and surfaces, and `best-light-dark-switching` for the theme control and reveal. They can be used together, but neither should overwrite an unrelated existing implementation wholesale.

### `liquid-glass` upstream components

The skill bundles a synchronized snapshot of [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) at commit [`eb79ea775ff7f099145a2731c4468dc756337fbf`](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf). For the upstream kit's current registry install commands, install the chosen component in the target project:

```bash
npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/<item>.json
```

Use the item names in the skill's verb table (for example, `button`, `tabs`, or `dialog`). Keep the generated `components/liquid-glass/` files verbatim; do not edit the shader, engine, or component source. The bundled snapshot and the extra portable-controls, desktop-glass, and liquid-orb material live inside `skills/best-liquid-glass/`, not in a root `components/` folder.

## Repository layout

```text
skills/
├── best-liquid-glass/            # Skill name: liquid-glass
│   ├── SKILL.md
│   ├── agents/ assets/ references/ scripts/
│   └── upstream-liquid-glass/    # Pinned upstream snapshot, docs, demos
└── best-light-dark-switching/
    ├── SKILL.md
    ├── agents/ assets/ references/ scripts/
```

## Checks

There is no root package to install. The repository includes standalone checks for parts of the skills:

```bash
node skills/best-light-dark-switching/scripts/check-reveal.mjs
node skills/best-liquid-glass/scripts/build-liquid-orb.mjs --check
node skills/best-liquid-glass/scripts/check-liquid-orb.cjs
```

These checks cover the generated reveal math, source/template synchronization, and packaged liquid-orb invariants. They do not replace browser, GPU, or native desktop testing of your integration. `build-controls.mjs` and `check-controls.mjs` under `skills/best-liquid-glass/scripts/` need `esbuild` and `playwright` respectively; see the script headers and `references/` for their arguments.

## Upstream and third-party notices

- `skills/best-liquid-glass/upstream-liquid-glass/` is derived from **Liquid Glass UI** by Bilal Abdullah Gürşen and is redistributed under its included MIT license. The full notice is at [`skills/best-liquid-glass/upstream-liquid-glass/LICENSE`](skills/best-liquid-glass/upstream-liquid-glass/LICENSE).
- `skills/best-liquid-glass/assets/buttons.html` contains bundled third-party code whose license notices are retained inline.
- The liquid-orb study embeds media credited to Google DeepMind in `skills/best-liquid-glass/assets/liquid-orb/` and its reference docs. Those media are not authored here; attribution is retained with the demo.

See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for the consolidated list. No repository-wide license is declared for the original skill material beyond the third-party licenses that apply to their respective files.