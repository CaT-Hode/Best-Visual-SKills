# Best Visual Skills

[English](README.md)

两套可安装的 Agent Skills，分别用于真实折射的液态玻璃控件，以及带拖拽和圆形揭幕的深浅主题切换。

## 效果预览

### 液态玻璃 · `$liquid-glass`

![条纹背景上的折射工具条，旁边是分段控件、开关和滑杆](docs/media/liquid-glass.webp)

图中使用仓库自带的可移植 HTML 控件。[技能](skills/best-liquid-glass/SKILL.md)还附带固定版本的 WebGL2 React 组件套件、[Windows 桌面采样核心](skills/best-liquid-glass/references/desktop-integration.md)和[水球转场示例](skills/best-liquid-glass/references/liquid-orb.md)。

### 深浅主题切换 · `$best-light-dark-switching`

![同一个主题控件的浅色、落日自动档和深色三种状态，下方展示各自的阅读面板](docs/media/theme-switching.webp)

[技能](skills/best-light-dark-switching/SKILL.md)提供 React 控件、深浅配色和圆形揭幕。自动档跟随系统主题。[接入指南](skills/best-light-dark-switching/references/motion-and-integration.md)说明如何处理键盘输入、减少动态效果，以及如何复用项目已有的主题设置。

## 安装到 Codex

使用 Node.js 22.20 或更高版本，运行下面的命令把两个技能安装到 `~/.agents/skills/`：

```sh
npx -y skills@1.11.0 add CaT-Hode/Best-Visual-SKills -g -a codex -y
```

只装一个时，加上 `--skill liquid-glass` 或 `--skill best-light-dark-switching`。若要安装到项目的 `.agents/skills/`，在项目根目录运行，并将 `-g` 换成 `-p`。使用其他代理时，将 `-a codex` 换成对应的[代理 ID](https://github.com/vercel-labs/skills/blob/main/docs/agents.md)。

<details>
<summary>使用 Git 手动安装</summary>

先克隆到固定目录，再把技能文件夹完整复制到代理的技能目录。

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

上述复制命令适用于首次安装。若已有自己修改过的副本，先对比差异再替换。

</details>

## 使用示例

- **玻璃控件：**“用 `$liquid-glass` 给这个 React 页面加玻璃标签页和确认对话框。”
- **主题切换：**“用 `$best-light-dark-switching` 加一个支持键盘操作和圆形揭幕的主题控件，保留已有的主题设置。”

### 在应用中加入 React 玻璃组件

上面的命令把指导说明和示例安装给 Codex。应用需要的组件则从上游 Registry 单独安装。例如，安装玻璃标签页：

```sh
npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/tabs.json
```

组件套件面向 React 19、Tailwind CSS v4 和 `@/` 别名。保留安装生成的组件源码和 Registry 指定的 UI SDK 版本。其他组件见[组件目录](skills/best-liquid-glass/upstream-liquid-glass/components.md)。预览图里的可移植 HTML 控件可以独立使用，无需 React。

## 来源与许可证

随仓库附带的 Liquid Glass UI 快照固定在 [bilalgursen/liquid-glass@eb79ea7](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf)，适用其 [MIT 许可证](skills/best-liquid-glass/upstream-liquid-glass/LICENSE)。其他随附代码和素材见[第三方声明](THIRD_PARTY_NOTICES.md)。仓库原创内容目前未声明统一的许可证。
