# Codex Pad 原生壳

`CodexPad.xcodeproj` 是 iPhone + iPad 通用工程，最低支持 iOS 16。

原生壳负责：

- 保存主机地址
- 将访问 Token 存入 iOS 钥匙串
- 使用 `WKWebView` 打开 Codex Pad
- 支持重新连接和更换主机

## 构建

```bash
xcodebuild -project CodexPad.xcodeproj -scheme CodexPad \
  -configuration Debug -sdk iphonesimulator \
  -destination 'platform=iOS Simulator,name=iPad mini (A17 Pro)' \
  CODE_SIGNING_ALLOWED=NO build
```

真机安装前需要在 Xcode 中登录 Apple ID、选择签名 Team，并在设备上开启开发者模式。

## 配对

支持三种方式：

1. 分别填写主机地址和 Token。
2. 粘贴完整配对链接。
3. 使用 `codexpad://pair?url=...&token=...` 深链。

> 配对链接只保存在本地，不应提交到仓库。

## 网络

局域网 `HTTP` 可在开发时使用；跨网络访问应配置 HTTPS。

## 目录

```text
CodexPad/
├─ CodexPadApp.swift
├─ RootView.swift
├─ HostStore.swift
├─ CodexWebView.swift
├─ Info.plist
└─ Assets.xcassets
```
