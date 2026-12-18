# 可移植的折射控件

只做产品接入时，从下面的 HTML 开始。调整视觉看「样式与运动」，修改框架适配看「状态与生命周期」。示例以原生表单为状态源，可在无网络的 Chromium 或 Electron 渲染页运行。AgentViewer 的 React 精确对照另见[原版预览](../assets/buttons.html)。

## 从两个文件开始

复制 [controls.css](../assets/controls/controls.css) 和 [controls.js](../assets/controls/controls.js) 到同一目录，把下面的代码存为该目录的 HTML。两个文件包含实用样式、控件行为和 worker，使用端没有 npm 依赖。文件间可使用相对 URL。项目若启用 CSP，需要允许随包脚本和样式、`worker-src blob:`、`img-src blob:`，并按项目规则加载初始化脚本。Chromium 的 SVG 背景折射适合用后文的像素对照确认。

```html
<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<link rel="stylesheet" href="./controls.css">
<main id="tools">
  <button type="button" class="lg-button" id="save">保存</button>
  <label class="lg-switch">自动保存<input type="checkbox" role="switch" checked></label>
  <div class="lg-segments" role="radiogroup" aria-label="视图">
    <label><input type="radio" name="view" value="read" checked>阅读</label>
    <label><input type="radio" name="view" value="source">源码</label>
  </div>
  <output id="status" aria-live="polite"></output>
</main>
<script src="./controls.js"></script>
<script>
  const tools = document.querySelector('#tools');
  const glass = LiquidGlassControls.mount(tools);
  tools.querySelector('#save').onclick = () => document.querySelector('#status').value = '已保存';
  tools.addEventListener('change', event => {
    const input = event.target;
    document.querySelector('#status').value = input.type === 'checkbox'
      ? (input.checked ? '已开启' : '已关闭') : input.value;
  });
</script>
</html>
```

在变动的应用里，向已经挂载的子树插入控件、更换选项、设置 `checked` 或 `value` 后调用 `glass.refresh()`。销毁页面或组件时调用 `glass.destroy()`，释放几何观察器、监听器、动画帧和材质 lease。框架可在挂载后的 ref 上调用 `mount`，让这棵 DOM 子树由一个渲染方管理。原生 `change` 或按钮的 `click` 用来更新业务状态。表单重置会在浏览器恢复值后同步镜片。

## 按钮、开关与滑杆

| 想要的效果 | 标记及交互 |
| --- | --- |
| 独立胶囊按钮 | `<button type="button" class="lg-button">保存</button>`。独享一片材质，按下时缩至 0.9，释放时从当前位置回弹。 |
| 图标按钮 | 在同一按钮加 `data-lg-icon aria-label="添加书签"`。图标用普通 SVG 或文字，纯装饰图标加 `aria-hidden="true"`。 |
| 持续按下的动作 | 给按钮设置 `aria-pressed="false"`。在应用的 click 处理中写回布尔值，CSS 同步填充。已有菜单或工具条内沿用现有点击命令。 |
| 二态开关 | 在 `.lg-switch` 的 label 中放原生 checkbox。点击标签、Space 与拖过中点都能切换；拖动结束只产生一次原生提交。 |
| 分段选择 | 每个直接子 label 内放一个 radio。同组共用 `name`，不同表单组取不同名字。标签可以不等宽。方向键选择，Home / End 跳到第一个或最后一个可用项，禁用项直接用 `disabled`。 |
| 连续滑杆 | `<label class="lg-range"><input type="range" aria-label="强度" min="0" max="100" step="5" value="40"></label>`。用 `input` 更新预览，`change` 保存最终值，方向键和步长由浏览器处理。 |

开关的轨道、可变宽分段镜片、滑杆的透明原生输入层都由初始化函数接入。压下时开关与滑杆拇指变得更清透，松开同时恢复缩放、填充和折射。单次提交、拖动取消、失焦复位的实际处理在[控件源码](../assets/controls/controls.ts)和[指针手势](../assets/controls/gesture.ts)。

## 常驻、悬停与文字选区工具条

常驻条给现有容器加 `.lg-bar`、`role="toolbar"` 和可访问名称，子按钮使用 `.lg-button`。整条共用一张折射场。焦点进入后，用左右方向键或 Home / End 切换可用按钮。由宿主 CSS 决定停靠位置。

悬停条多一层 `.lg-float`。把外壳放到文档 body 下，在同一文档挂载材质。壳由 fixed 定位，内层独立做进入和退出动画。下面两种绑定按场景选用，同一壳只有一个定位控制器。

```html
<button type="button" id="paragraph-tools" class="lg-button">段落工具</button>
<div id="format-float" class="lg-float" hidden>
  <div class="lg-bar" role="toolbar" aria-label="段落格式" data-lg-soft>
    <button type="button" class="lg-button">加粗</button>
    <button type="button" class="lg-button">插入链接</button>
  </div>
</div>
```

```js
const shell = document.querySelector('#format-float');
const trigger = document.querySelector('#paragraph-tools');
const controls = LiquidGlassControls.mount(document);
const popover = LiquidGlassControls.floatingBar(shell, {
  trigger,
  gap: 8,
  obstacles: () => [...document.querySelectorAll('.fixed-navigation')]
});
// trigger 悬停或聚焦打开，↓ 把焦点送入工具条，Esc 关闭。
// 原文布局被应用移动后可主动调用 popover.refresh()。
// 卸载时先 popover.destroy()，再 controls.destroy()。
```

文字选区可复用同一段结构，在 `floatingBar(shell)` 中省略 trigger。每次选择变化，把仍属于当前编辑器的非空 Range 交给 `show`。视口滚动时会重新读取它的位置。需要跨原生编辑器或 iframe 时，由宿主将坐标换成工具条所在视口的 CSS 像素，传入 `DOMRect`；坐标更新时再次调用 `show`。

```js
const floating = LiquidGlassControls.floatingBar(shell);
function placeSelection() {
  const selection = document.getSelection();
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
  if (range && !range.collapsed && editor.contains(range.commonAncestorContainer)) {
    floating.show(range.cloneRange());
  } else {
    floating.hide();
  }
}
document.addEventListener('selectionchange', placeSelection);
// 卸载时移除 selectionchange 监听并调用 floating.destroy()。
```

定位依次尝试上、下、右、左；横向对齐受视口内边距限制，候选位置同时避开调用方给出的障碍。全部放不下时，条进入不可命中状态。鼠标从触发器跨到浮条有 130 ms 的离开延迟。退出立即设置 inert；内部按钮的焦点和自身 tooltip 不应被注册成障碍。[悬浮定位与销毁源码](../assets/controls/floating.ts)

## 样式与运动

| 可直接调的项目 | 当前值与入口 |
| --- | --- |
| 主色和可读性 | 在宿主祖先设置 `--lg-ink`、`--lg-muted`、`--lg-accent`、`--lg-tint`、`--lg-solid`、`--lg-shadow`。项目的 `color-scheme: light` 或 `dark` 决定默认色。工具条堆叠层级用 `--lg-z`。 |
| 按压与开关 | 按钮缩放 1 → 0.9 使用刚度 800 / 阻尼 40。拇指缩放 0.65 → 0.9，白色填充 1 → 0.1，折射倍率 0.4 → 0.9，联动弹簧 2000 / 80。轨道约 68 × 28.5 CSS px。 |
| 拖动与分段转场 | 超过 4 个 CSS px 开始拖动；指针位置换算到局部未缩放坐标。位移与选项宽度采用 1000 / 80 弹簧。拖动直接写位置，释放和快速反向保留速度。分段镜片更换基础宽度后用 scaleX 跟随过渡，逐帧只有变换。 |
| 进出与减少动态效果 | 浮条子容器移动 3 px，默认 110 ms；可在 `.lg-float` 覆盖数值型 `--lg-exit-ms`。系统减少动态效果或根元素 `data-motion="reduced"` / `off` 时，弹簧直接落到目标，浮条立即结束过渡。 |
| 边缘与柔化 | 光学参数在 material.ts 的 presets。bar 的边带最大 20 px、厚度 70、折射率 1.5。给 `.lg-bar` 加 `data-lg-soft` 只在其取样链上柔化 2 px。字和图标仍由独立前景绘制。 |

一个圆角宿主包含一个裁切材质。背景取样向四周外扩；同一 SVG filter 内先从 RG 位移图读取方向，再叠加高光。宿主和子按钮再各加一道 backdrop-filter 会产生重复采样或重边。对照样例里的常驻条，可以直接看到条外斜线在条内边缘连续弯折。高对比、减少透明度、禁用玻璃，或 worker 无法生成资源时使用可读底色。DOM 取样的范围是当前渲染面，Windows 桌面或另一块原生视图要按[桌面接入说明](desktop-integration.md)提供底图。[样式表](../assets/controls/controls.css) · [材质接入源码](../assets/controls/material.ts) · [解析弹簧](../assets/controls/motion.ts)

## 对齐 AgentViewer 原版

以下尺寸取自 AgentViewer 提交 `b633d55` 的 `apps/desktop/src/renderer/lib/navigation-optics.ts` 和 `glass-presets.ts`。轻量示例把控件缩到可直接嵌入工具栏的尺寸。普通页面按实际可点击区域选择尺寸，位移纹理由该区域的真实圆角生成。

| 项目内的表面 | 尺寸与运动 | 精确实现入口 |
| --- | --- | --- |
| 导航胶囊 | 高 60、圆角 30、边带 29、按钮 34 CSS px。导航宽度弹簧运动中沿用已解码纹理，停止后更新到最终尺寸。 | `components/NavigationToolbar.tsx`、`NavigationGlass.tsx`、`LiquidGlassSurface.tsx` |
| 底部操作条 | 高 42、圆角 21、边带 20、按钮 30 CSS px，共用一层背景。便携示例的常驻条取这个高度。 | `lib/navigation-optics.ts` 的 `AGENT_OPERATION_METRICS`、`AgentOperationToolbar.tsx` |
| 选区工具条 | 2 px 柔化背景、独立前景。项目对位置弹簧的每一步做避障，尺寸独立于位置。便携示例在滚动时直接更新到合法候选位，进出动效作用于内部材质宿主。 | `lib/selection-position.ts`、`selection-toolbar-motion.ts`、`use-selection-toolbar-motion.ts` |
| 控件拇指 | 开关原始几何按 0.425 倍直接计算为 CSS 像素。分段选择在不同宽度间同时移动选中填充和镜片，并用抓取原点补偿放大位移。 | `components/GlassControls.tsx`、`GlassControlIndicator.tsx`、`GlassSegmentedControl.tsx` |

## 修改源码和验收

本套 DOM 写法提取自 AgentViewer 的 glass-elasticity、glass-control-drag、GlassControls、GlassSegmentedControl 及导航/选区胶囊。可移植适配器复用技能已有的四个光学 TS 文件；项目原版的 React 按钮与手势可在[原版预览](../assets/buttons.html)对照。使用支持 TS 和模块 Worker 的构建器时，也可以直接导入 `assets/controls/controls.ts`，保留与 `assets/optics-cache.ts`、`optics-model.ts`、`optics.worker.ts`、`ray-optics.ts` 的相对目录。

在技能目录运行下列命令。最后一个参数是已有工具链目录，省略时从当前工作目录解析开发依赖。成品页面打开 [preview.html](../assets/controls/preview.html) 即可使用。

```sh
node scripts/build-controls.mjs --write /path/to/project-with-esbuild
node scripts/build-controls.mjs --check /path/to/project-with-esbuild
node scripts/check-controls.mjs /path/to/project-with-playwright
```

检查脚本把两个成品文件复制到隔离目录，从本指南的最小 HTML 起步，并用离屏 Chromium 打开完整样例和项目 React 对照页。逐项验证原生提交次数、取消、焦点、避让、关闭命中、释放，以及折射开关前后的像素差。可用环境变量 `GLASS_CHROMIUM_PATH` 指向本机 Chromium。
