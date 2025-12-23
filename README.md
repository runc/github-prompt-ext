# GitHub Prompt 快捷选择

一个用于 GitHub 的原生浏览器扩展（Manifest V3）：快速选择并应用预设 Prompt，辅助生成内容（如 Issue/PR/评论草稿等）。

## 目录结构

- `extension/manifest.json`：扩展清单（MV3）
- `extension/background.js`：Service Worker（初始化默认配置）
- `extension/content.js`：内容脚本（页面悬浮入口等）
- `extension/popup/`：工具栏弹窗（开关功能 + 打开设置）
- `extension/options/`：设置页（扩展相关配置）

## 本地加载（Chrome / Edge）

1. 打开 `chrome://extensions`
2. 开启「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本项目的 `extension/` 目录

## 打包成 zip

运行：

```sh
./scripts/build-zip.sh
```

输出：`dist/extension.zip`

## 权限说明

- `storage`：保存开关与样式配置
- `host_permissions` + `content_scripts`：对 `http(s)` 页面注入内容脚本（按需收窄匹配范围）
