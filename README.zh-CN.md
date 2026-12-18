# Best Visual Skills

[English](README.md) | [简体中文](README.zh-CN.md)

面向 AI 编程代理的视觉界面技能集合。每个技能都是独立目录，以 `SKILL.md` 为入口，并附带代理执行时可能需要的参考说明、资源和辅助脚本。

## 包含的技能

| 技能 | 调用名 | 源码目录 | 适用内容 |
| --- | --- | --- | --- |
| `liquid-glass` | `$liquid-glass` | [`skills/best-liquid-glass/`](skills/best-liquid-glass/) | 面向 React 19 与 Tailwind CSS v4 的 Liquid Glass UI：上游 WebGL2 组件套件及固定版本快照、可移植折光控件、Windows 桌面采样核心，以及水球 / 入口转场研究。 |
| `best-light-dark-switching` | `$best-light-dark-switching` | [`skills/best-light-dark-switching/`](skills/best-light-dark-switching/) | 深浅主题切换：可拖拽的太阳 / 月亮控件、可选落日自动场景、成对配色方案，以及圆形 View Transition 揭幕动效。 |

第一个技能的源码目录名与技能名有意不同：目录位于 `skills/best-liquid-glass/`，安装后的技能名为 `liquid-glass`。

## 环境要求

- 下文使用的 `skills` CLI 安装方式要求 **Node.js 22.20 或更高版本**（已使用 `skills@1.11.0` 验证）。
- `liquid-glass` 的 React 组件面向 **React 19**、**Tailwind CSS v4** 和 `@/` 导入别名。少数上游组件还需要其示例记录的精确 UI SDK 版本，请按所选组件的上游安装命令安装。可选的 Windows 桌面核心要求 Windows 10 2004+、C++20、MSVC 和 Windows SDK。
- `best-light-dark-switching` 提供自包含的 React、CSS 与 JavaScript 模块；在其他框架中沿用相同交互机制并不强制引入 React。

## 安装

### 为 Codex 全局安装（推荐）

下面命令把两个技能安装到用户级共享目录 `~/.agents/skills/`：

```bash
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills -g -a codex -y
```

只安装其中一个：

```bash
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills --skill liquid-glass -g -a codex -y
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills --skill best-light-dark-switching -g -a codex -y
```

### 安装到当前项目

在目标项目根目录运行，会安装到该项目的 `.agents/skills/` 目录：

```bash
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-Skills -p -a codex -y
```

### 其他代理

把 `-a codex` 换成你使用的代理，例如 `-a claude-code` 或 `-a cursor`。可用 `npx -y skills@1.11.0 add --help` 查看支持的代理名。省略 `-g` 和 `-p` 时，CLI 默认使用项目级安装。

### 手动安装

这些技能就是普通目录，安装不需要构建：

```bash
git clone https://github.com/CaT-Hode/Best-Visual-Skills.git
mkdir -p ~/.agents/skills
cp -R Best-Visual-SKILLS/skills/best-liquid-glass ~/.agents/skills/liquid-glass
cp -R Best-Visual-SKILLS/skills/best-light-dark-switching ~/.agents/skills/best-light-dark-switching
```

Windows PowerShell 安装到同一个共享用户目录：

```powershell
git clone https://github.com/CaT-Hode/Best-Visual-Skills.git
$source = Join-Path (Get-Location) 'Best-Visual-SKILLS\skills'
$target = Join-Path $env:USERPROFILE '.agents\skills'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'best-liquid-glass') -Destination (Join-Path $target 'liquid-glass') -Recurse
Copy-Item -LiteralPath (Join-Path $source 'best-light-dark-switching') -Destination (Join-Path $target 'best-light-dark-switching') -Recurse
```

若只想手动安装到某个项目，把 `$env:USERPROFILE` 换成项目根目录即可；Codex 也会发现项目下的 `.agents/skills/`。手动复制后请重启代理或重新加载其技能目录。

## 使用

安装完成后，在请求中点名技能即可。在 Codex 以及支持美元符号技能提及的宿主中，可以使用 `$liquid-glass` 或 `$best-light-dark-switching`；其他宿主可以直接写出技能名，或让代理读取已安装的 `SKILL.md`。

示例：

- “使用 `$liquid-glass` 给这个 React 页面加上玻璃标签页和确认对话框。上游组件保持原样，并遵循随包附带的布局规则。”
- “使用 `$best-light-dark-switching`，为现有主题系统加入支持键盘操作、可拖拽的深浅切换按钮和圆形揭幕动效。”

应用技能前先读所选技能的 `SKILL.md` 和其中链接的参考说明。两个技能负责的范围不同：`liquid-glass` 负责玻璃控件与表面，`best-light-dark-switching` 负责主题控件与揭幕动效。它们可以一起使用，但都不应整套覆盖已有的无关实现。

### `liquid-glass` 的上游组件

该技能附带 [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) 在提交 [`eb79ea775ff7f099145a2731c4468dc756337fbf`](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf) 的同步快照。如需使用上游套件当前的 registry 安装方式，在目标项目中安装所选组件：

```bash
npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/<item>.json
```

`<item>` 取自技能内“按动词选择组件”表格，例如 `button`、`tabs` 或 `dialog`。生成到 `components/liquid-glass/` 的文件应保持原样，不要自行改写 shader、engine 或组件源码。快照以及额外的可移植控件、桌面玻璃和水球研究内容均位于 `skills/best-liquid-glass/` 内，不在根目录的 `components/` 下。

## 仓库结构

```text
skills/
├── best-liquid-glass/            # 技能名：liquid-glass
│   ├── SKILL.md
│   ├── agents/ assets/ references/ scripts/
│   └── upstream-liquid-glass/    # 固定版本的上游快照、文档与示例
└── best-light-dark-switching/
    ├── SKILL.md
    ├── agents/ assets/ references/ scripts/
```

## 检查

仓库根目录没有需要安装的 npm 包。仓库包含针对技能部分内容的独立检查：

```bash
node skills/best-light-dark-switching/scripts/check-reveal.mjs
node skills/best-liquid-glass/scripts/build-liquid-orb.mjs --check
node skills/best-liquid-glass/scripts/check-liquid-orb.cjs
```

这些检查分别验证生成的揭幕运动数学轨迹、源文件 / 模板同步，以及打包后的水球不变量；不能替代针对你实际集成的浏览器、GPU 或原生桌面测试。`skills/best-liquid-glass/scripts/` 下的 `build-controls.mjs` 和 `check-controls.mjs` 分别需要 `esbuild` 和 `playwright`，参数说明见脚本头部及 `references/`。

## 上游与第三方声明

- `skills/best-liquid-glass/upstream-liquid-glass/` 来自 Bilal Abdullah Gürşen 的 **Liquid Glass UI**，按随附的 MIT 许可证再分发。完整许可证见 [`skills/best-liquid-glass/upstream-liquid-glass/LICENSE`](skills/best-liquid-glass/upstream-liquid-glass/LICENSE)。
- `skills/best-liquid-glass/assets/buttons.html` 包含打包后的第三方代码，其许可证声明保留在文件内。
- 水球研究在 `skills/best-liquid-glass/assets/liquid-orb/` 及其参考文档中嵌入了注明来自 Google DeepMind 的素材；素材并非本项目原创，演示和文档中保留了来源说明。

汇总说明见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。除各第三方文件适用的许可证外，本仓库目前未为原创技能内容声明全仓库适用的许可证。