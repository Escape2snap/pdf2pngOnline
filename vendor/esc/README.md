# Esc UI 1.0（vendored）

来源：[Escape2snap/e5c4p3Template](https://github.com/Escape2snap/e5c4p3Template) · `dist/`（2026-12，commit `b022457`）。

- `esc.min.css`：设计系统样式，字体路径相对本文件指向 `./fonts/`；壳层尺寸 token
  （`--esc-bar-h` / `--esc-statusbar-h` / `--esc-controls-w` / `--esc-workspace-h`）来自模板 `docs/sizing.md`。
- `esc.js`：主题 / 色相 / 浮层 / toast / 拖拽等行为，ES module。
- `boot.js`：在首帧前恢复 `esc:theme` / `esc:hue` / `esc:density`，必须放在样式表之前。
- `icons.js`：注入 64 个图标的 SVG sprite。
- `fonts/`：Roboto 与 JetBrains Mono 的 woff2 子集及 OFL 许可证。
- `LICENSE`：Esc UI 代码的 MIT 许可证。

项目自己的样式写在 `assets/style.css`，只叠在 Esc UI layer 之上；
不要直接改这里的 vendor 文件，升级时整体替换即可。
