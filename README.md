# PDF 工坊

纯前端的 PDF → PNG 工具。PDF 只在浏览器内解析和渲染，不会上传服务器。

界面使用 [Esc UI](https://github.com/Escape2snap/e5c4p3Template) 1.0：由单一 `--esc-hue` 驱动的设计系统，
顶栏 / 参数卡 / 预览 pane / 状态栏骨架、虚线分隔、等宽数字和四层表面都来自它。

## 快速开始

```bash
cd ~/pdf2pngOnline
python3 -m http.server 8765
# 打开 http://127.0.0.1:8765/
```

必须通过 HTTP(S) 访问，不能直接双击 `index.html`：PDF.js 的 worker 和 WASM/CMap 资源需要正常的 HTTP 环境。

## 功能

- 拖拽 / 点击选择 PDF，读取文件头校验，最多 100 MB
- PDF.js 渲染预览，支持加密 PDF 的密码输入
- DPI 可调，默认 **300**；预设 72 / 96 / 150 / 200 / 300 / 600
- 导出的 PNG 写入 pHYs DPI 元数据，文件属性里的 DPI 与所选值一致（像素尺寸也按同一 DPI 计算）
- 全部页面或自定义页码范围
- 逐页渲染 PNG，显示尺寸、文件大小，单页下载
- 一键打包 ZIP（PNG 已压缩，ZIP 采用 store 模式，不再重复压缩）
- 预估单页输出尺寸和 RGBA 内存，超过安全上限时提示
- 浅色 / 深色 / 跟随系统，主题色相 0–360 可调，记忆选择
- 全程无后端、无上传；静态资源同源加载

## 设计与主题

Esc UI 的色调、间距、圆角与动效全部来自 `--esc-*` token。

- 顶栏右侧可以调主题色相（0–360），并切换亮 / 暗 / 跟随系统。
- 选择保存在 `localStorage` 的 `esc:theme` / `esc:hue`；旧版 `pdf-theme` 会在启动时自动迁移。
- 截图 / 评审可临时用 URL 参数覆盖：`?theme=dark&hue=180&density=compact`（不会写回本地）。

### 尺寸

壳层尺寸全部走 Esc UI 的共享 token：`--esc-bar-h`、`--esc-statusbar-h`、`--esc-controls-w`、`--esc-workspace-h`。
本项目不覆盖 `--esc-split-aside` / `--esc-pane-h`：参数列取默认 21rem，结果区统一使用 `--esc-workspace-h`
（随视口在 22–40rem 之间），状态栏保持单行；ICP 备案等页脚信息放在 `.esc-footer`。
约定详见 [docs/sizing.md](https://github.com/Escape2snap/e5c4p3Template/blob/main/docs/sizing.md)。

## 文件结构

```text
pdf2pngOnline/
├── index.html
├── favicon.svg
├── .gitignore
├── deploy.sh
├── deploy.conf.example
├── assets/
│   ├── style.css        Esc UI 之上的应用层样式
│   └── app.js           PDF 加载、预览、转换、ZIP、主题
├── vendor/
│   ├── esc/             Esc UI 1.0（esc.min.css / esc.js / boot.js / icons.js / fonts / LICENSE）
│   ├── pdfjs/           pdfjs-dist 6.4.299（含 worker、cmaps、字体、wasm、icc）
│   └── fflate/          fflate 0.8.2，浏览器 ZIP
```

没有构建步骤；改完刷新即可。`vendor/pdfjs`、`vendor/fflate` 和 `vendor/esc` 的许可证已放在各自目录。

## 资源限制

| 限制 | 值 |
|---|---:|
| 单个 PDF | 100 MB |
| 文档页数 | 300 |
| 单次导出页数 | 100 |
| 单页输出像素 | 60 MP |
| 单次导出总像素 | 300 MP |

这是为了在移动端/低内存设备上尽量不把页面拖死。超过限制时界面会提示降低 DPI 或缩小页面范围。

## 部署

部署使用 `./deploy.sh stage` 自检，`./deploy.sh push` 上传。首次使用先复制 `deploy.conf.example` 为 `deploy.conf`（已 gitignore），并按环境填写。

nginx 至少需要正确的 MIME 和缓存：

```nginx
types {
    application/javascript mjs;
    application/wasm wasm;
}

location ~* \.(mjs|wasm)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

如果站点部署在子路径下，`assets/app.js` 里的资源路径使用 `import.meta.url`，会跟随文件位置；不需要改死路径。

### 关于 UA

这个页面是纯静态前端，**没有做 User-Agent 访问控制**。前端无法可靠地强制 UA；如果部署层（nginx / Cloudflare / 网关）要求携带 UA，应在那一层校验，而不是在 JS 里做。

## 隐私

- 选择文件后只在浏览器内存中读取；
- 没有上传接口、没有第三方请求、没有统计脚本；
- 关闭/清空页面后，生成的 Blob URL 会被回收；
- 浏览器刷新后不会保留 PDF 或导出结果。

## 技术栈

- [PDF.js](https://mozilla.github.io/pdf.js/) `6.4.299`（Apache-2.0）
- [fflate](https://github.com/101arrowz/fflate) `0.8.2`（MIT）
- [Esc UI](https://github.com/Escape2snap/e5c4p3Template) `1.0`（MIT）
- 字体：Roboto、JetBrains Mono（OFL-1.1）
