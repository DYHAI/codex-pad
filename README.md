# Codex Pad

Codex Pad 是一个面向 iPad 和 iPhone 的远程 Codex 客户端。设备负责显示界面和接收输入，真正的模型请求、文件读写、命令执行和会话历史都发生在用户连接的主机上。

> 本仓库不包含任何 API Key、访问 Token、真实服务器地址或个人工作区路径。首次使用时需要自行配置主机。

## 功能

- iPad / iPhone 原生 SwiftUI + `WKWebView` 外壳
- Safari PWA 模式
- 多主机同时连接，会话与连接状态按主机隔离
- 流式回复、会话历史、图片上传和会话审批
- 左滑归档、删除、置顶
- 长按会话重命名
- Markdown 表格、本地图片和视频
- 浅色、米色和深色主题
- 全局字体大小滑杆，统一调整聊天、设置和各面板文字
- 后台会话预加载
- 执行过程汇总为默认收起的可展开卡片，不展示内部推理或终端原始输出
- 主界面实时显示主机 CPU、GPU 使用率和可用功耗传感器数据
- 文献库支持论文链接与 PDF 归档、元数据解析、标签、阅读笔记和签名阅读链接
- 外部论文链接可在 Safari 中打开，并可一键返回 Codex Pad
- macOS `launchd` 与 Linux `systemd` 后台服务

## 架构

```text
iPad / iPhone
  PWA 或 SwiftUI + WKWebView
           │
           │ HTTPS / WebSocket / Access Token
           ▼
Codex Pad bridge
           │
           │ Codex app-server 协议
           ▼
Codex CLI / app-server
           │
           ├─ 模型 API
           ├─ 工作区文件
           ├─ Shell 命令
           └─ 会话历史
```

## 运行截图

### iPad 主界面

![iPad 主界面](docs/screenshots/ipad-home.png)

### 连接主机

![连接主机](docs/screenshots/ipad-connect.png)

### iPhone 连接页

![iPhone 连接页](docs/screenshots/iphone-connect.png)

## 环境要求

- Node.js 20 或更高版本
- 已安装并登录的 Codex CLI
- iPadOS / iOS 16 或更高版本
- 构建原生 App 需要完整 Xcode

## 快速开始

```bash
npm install
npm start -- --host 0.0.0.0 --port 8787 --cwd ~/projects
```

启动后终端会显示包含 Token 的配对链接。将链接填写到 App，或用同一 Wi-Fi 下的设备打开。

不要把包含 Token 的链接提交到 Git、截图或公开聊天中。

## 文献库

文献库数据默认保存在主机的 `~/.ipad-codex/library/`：

- `library.json` 保存元数据、标签和笔记
- `files/` 保存归档的 PDF

也可以从主机终端直接添加文献：

```bash
npm run library -- add-url "https://arxiv.org/abs/2401.00001" --title "论文标题"
npm run library -- add-pdf ./paper.pdf
npm run library -- note ITEM_ID "阅读笔记"
```

## 后台服务

### macOS

```bash
./scripts/install.sh --service --cwd ~/projects --port 8787
node scripts/install-service.mjs status
```

### Linux

```bash
./scripts/install.sh --service --cwd ~/projects --port 8787
systemctl --user status codex-pad.service
```

## 远程访问

推荐使用 Tailscale、Cloudflare Tunnel 或 SSH 隧道，并为公网入口配置有效 HTTPS。

```bash
npm start -- --host 127.0.0.1 --port 8787 --cwd ~/projects
```

不要让 bridge 直接监听公网地址，也不要把无 Token 保护的端口暴露到公网。公网入口请用
Cloudflare Tunnel、Tailscale 或 SSH 隧道反向代理到 `127.0.0.1:8787`。配对链接形如
`https://你的域名/#t=<token>`。

### Cloudflare 命名隧道（macOS 常驻）

```bash
# 1. 一次性创建隧道和 DNS 记录
cloudflared tunnel create codexpad
cloudflared tunnel route dns codexpad codexpad.example.com

# 2. 写 ~/.cloudflared/codexpad.yml
#    tunnel: <UUID>
#    credentials-file: /Users/<you>/.cloudflared/<UUID>.json
#    ingress:
#      - hostname: codexpad.example.com
#        service: http://127.0.0.1:8787
#      - service: http_status:404

# 3. 同时安装 bridge 和隧道两个 LaunchAgent
node scripts/install-service.mjs install \
  --host 127.0.0.1 --port 8787 --cwd ~/projects \
  --public-url https://codexpad.example.com \
  --tunnel-config ~/.cloudflared/codexpad.yml --tunnel-id <UUID>
```

安装后可用 `node scripts/install-service.mjs status` 查看两个服务，日志在
`~/.ipad-codex/bridge.log` 与 `~/.ipad-codex/tunnel.log`。

> macOS 若把 `~/Desktop`、`~/Documents` 下的项目作为工作区，需要在“系统设置 → 隐私与安全性
> → 完全磁盘访问权限”中给运行服务的 `node` 可执行文件授权；否则 launchd 后台进程可能无法
> 读取这些目录中的文件（表现为 `Operation not permitted` 或 `EAGAIN`）。

## 原生 App

工程位于 [`ios/CodexPad.xcodeproj`](ios/CodexPad.xcodeproj)。

```bash
cd ios
xcodebuild -project CodexPad.xcodeproj -scheme CodexPad \
  -configuration Debug -sdk iphonesimulator \
  -destination 'platform=iOS Simulator,name=iPad mini (A17 Pro)' \
  CODE_SIGNING_ALLOWED=NO build
```

在 Xcode 中打开工程后：

1. 在 Signing & Capabilities 中选择自己的 Team。
2. 修改为自己的唯一 Bundle Identifier。
3. 连接已开启开发者模式的 iPhone 或 iPad。
4. 编译并安装。

## 安全说明

- 首次 WebSocket 帧必须通过访问 Token 认证。
- Token 文件权限为 `0600`。
- 主机 API 配置接口需要 `x-codexpad-token`。
- 媒体接口只允许图片和视频扩展名，并要求 Token。
- iPad 上的主机档案保存在本地存储中，Token 不应写入仓库。
- 建议使用只读或 `workspace-write` 沙箱，谨慎使用 `danger-full-access`。

## 测试

```bash
npm test
```

测试覆盖桥接鉴权、配置备份保护、主机资源接口、文献库归档与阅读链接、媒体读取、Markdown 安全渲染、表格和本地媒体。

## 项目结构

```text
server/       Node.js bridge
web/          PWA 前端
ios/          SwiftUI 原生壳
scripts/      安装、配对、隧道和协议测试脚本
tests/        Node.js 测试
docs/         README 截图
```

## 许可证

请根据实际发布计划补充许可证。未经明确授权，不应将本项目用于重新分发第三方私有服务或凭据。

