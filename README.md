# Best Visual Skills

[简体中文](README.zh-CN.md)

Two installable Agent Skills for UI work: refractive glass controls and light/dark switching with a draggable theme control.

## Previews

### Liquid Glass · `$liquid-glass`

![Refractive glass toolbar over a striped backdrop, with a segmented control, switch, and slider beside it](docs/media/liquid-glass.webp)

The screenshot shows the bundled portable HTML controls. The [skill](skills/best-liquid-glass/SKILL.md) also includes the pinned WebGL2 React kit, [Windows desktop sampling](skills/best-liquid-glass/references/desktop-integration.md), and a [liquid-orb transition study](skills/best-liquid-glass/references/liquid-orb.md).

### Light/Dark Switching · `$best-light-dark-switching`

![The same theme switch in its light, automatic sunset, and dark positions, each above a reading panel](docs/media/theme-switching.webp)

The [skill](skills/best-light-dark-switching/SKILL.md) ships the React control, matching palettes, and a circular reveal. Automatic mode follows the system theme. The [integration guide](skills/best-light-dark-switching/references/motion-and-integration.md) covers keyboard input, reduced motion, and adapting the control to an existing theme system.

## Install in Codex

With Node.js 22.20 or newer, run this command to install both skills in `~/.agents/skills/`:

```sh
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-SKills -g -a codex -y
```

Install one skill by adding `--skill liquid-glass` or `--skill best-light-dark-switching`. To install in the current project's `.agents/skills/`, run the command from that project and replace `-g` with `-p`. For another supported agent, change `-a codex` to its [agent ID](https://github.com/vercel-labs/skills/blob/main/docs/agents.md).

<details>
<summary>Manual install with Git</summary>

Clone into a fixed directory, then copy each complete skill folder into the agent's skill directory.

**macOS / Linux**

```sh
git clone https://github.com/CaT-Hode/Best-Visual-SKills.git best-visual-skills
mkdir -p ~/.agents/skills
cp -R best-visual-skills/skills/best-liquid-glass ~/.agents/skills/liquid-glass
cp -R best-visual-skills/skills/best-light-dark-switching ~/.agents/skills/best-light-dark-switching
```

**Windows PowerShell**

```powershell
git clone https://github.com/CaT-Hode/Best-Visual-SKills.git best-visual-skills
$target = Join-Path $env:USERPROFILE '.agents/skills'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse 'best-visual-skills/skills/best-liquid-glass' (Join-Path $target 'liquid-glass')
Copy-Item -Recurse 'best-visual-skills/skills/best-light-dark-switching' (Join-Path $target 'best-light-dark-switching')
```

These copy commands assume a fresh install. If you have a customized copy, review the differences before replacing it.

</details>

## Use the skills

- **Glass controls:** “Use `$liquid-glass` to add glass tabs and a confirmation dialog to this React page.”
- **Theme switching:** “Use `$best-light-dark-switching` to add a keyboard-accessible theme control with a circular reveal. Keep my existing theme preferences.”

### Add a React glass component to your app

Install the skill above to give Codex the instructions and examples. Then install the component you need from the upstream registry in your app. For example, to add glass tabs:

```sh
npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/tabs.json
```

The kit targets React 19 and Tailwind CSS v4 with an `@/` alias. Keep the installed component source and registry-selected UI SDK versions intact. See the [component catalog](skills/best-liquid-glass/upstream-liquid-glass/components.md) for other items. The portable HTML controls in the screenshot are a separate option and do not require React.

## Sources and licenses

The vendored Liquid Glass UI snapshot is pinned to [bilalgursen/liquid-glass@eb79ea7](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf) under its [MIT license](skills/best-liquid-glass/upstream-liquid-glass/LICENSE). [Third-party notices](THIRD_PARTY_NOTICES.md) cover the other bundled code and media. The repository has no blanket license for its original material.
