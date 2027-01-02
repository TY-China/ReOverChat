<p align="center">
  <img alt="ReOverChat" src="ReOverChat_ICON.png" width="140">
</p>

<h3 align="center">ReOverChat — 自托管即时通讯平台</h3>

<p align="center">基于 <a href="https://github.com/fluxerapp/fluxer">Fluxer</a> 二次开发，AGPL-3.0-or-later 许可证。</p>

ReOverChat 是自托管的即时通讯平台，包含 Web 客户端、API、网关、媒体代理与管理后台，以单个容器（`fluxerd` 托管全部组件）部署。项目由 ReOverChat 独立维护，上游 Fluxer 仅作只读参考源。

## 上游基线

| 项目 | 值 |
| --- | --- |
| 上游仓库 | https://github.com/fluxerapp/fluxer（只读参考，不回推） |
| 基线 tag | `fluxer-release@2026.1231.64307` |
| 基线 commit | `6c7fd85eb6b8405c9842bcd83af89ddbc72af665` |
| 引入方式 | 浅克隆该 tag 后按受控文件导入本仓库，形成独立初始提交；不保留上游 git 历史 |
| 许可证 | AGPL-3.0-or-later，`LICENSE` 与上游一致；修改说明见 `NOTICE` |

品牌约定：产品名固定为 ReOverChat。Fluxer 字样只允许出现在版权头、许可证、`NOTICE`、出处说明及内部标识（`FLUXER_*` 环境变量、目录/包名、字体名等）中，详见 [docs/BRANDING.md](docs/BRANDING.md)。

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `fluxer_app` | Web 前端（React + Vite） |
| `fluxer_api` | API 服务（Node/TypeScript） |
| `fluxer_server` | 核心服务与内部 API（Rust，含 `fluxer_admin` 管理后台） |
| `fluxer_gateway` | 实时网关（Gleam/Erlang） |
| `fluxer_media_proxy`、`fluxer_voice` | 媒体代理、语音服务（Rust） |
| `fluxer_native` | `fluxerd` 运行时监督程序（Go） |
| `fluxer_static`、`fluxer_common` | 静态资源、共享库与配置加载 |
| `fluxer_rexctl` | 自托管运维 CLI（Go） |
| `config/env` | 开发环境变量 |
| `packaging/monolith/Dockerfile` | 单体镜像构建 |
| `tools/dist/build.sh` | 分区件构建脚本（`--only` 增量） |
| `.github/workflows/reoverchat-image.yml` | 本项目镜像构建工作流 |
| `deploy/baota/` | 宝塔部署模板（compose、env、nginx） |
| `docs/` | 项目文档（品牌、部署、上游说明、品牌审计清单） |
| `reoverchat_docs/` | 文档站（Starlight 静态构建，en + zh-cn，基于 Fluxer 文档修改） |
| `docs-site/` | 文档站术语表与中文化进度 |
| `.github/workflows/reoverchat-docs.yml` | 文档站构建工作流（静态产物 + `ghcr.io/ty-china/reoverchat-docs` 镜像） |

文档站：<https://chat.leatiny.icu/docs/>（中文：`/docs/zh-cn/`），由宝塔 nginx 静态托管 `/www/wwwroot/reoverchat-docs/`，**不在服务器上构建**。
上游专用 CI 工作流已移除，上游文档站已恢复为 `reoverchat_docs/` 并重做，说明见 [docs/upstream-notes.md](docs/upstream-notes.md)。

## 本地开发

开发环境使用仓库自带 `.devcontainer/`，需要 Docker Engine/Desktop，建议 4 CPU / 8GB RAM / 32GB 磁盘；容器内提供 Node.js、pnpm、Rust、Erlang/Gleam、Go 工具链。

```sh
# 在 VS Code 中以 Dev Containers 打开仓库（首次自动执行 bootstrap）
pnpm dev    # 启动完整栈，Web http://localhost:8088，管理后台 http://localhost:8088/admin
```

本地只做源码与 Git 管理；不要在宝塔服务器上克隆源码、编译 Rust/Erlang 或执行完整 Docker 构建。

## 镜像构建（GitHub Actions）

工作流 `.github/workflows/reoverchat-image.yml`，推送至 `ghcr.io/ty-china/reoverchat`。

- 增量构建：以 `ghcr.io/fluxerapp/fluxer:2026.1231.64307` 为 `BASE`，构建 `packaging/monolith/Dockerfile` 的 `patched` 目标，`ONLY=server,app,gateway,api`（可在手动触发时覆盖）；`fluxerd`、valkey、thirdparty、share 复用基础镜像。
- 上游 `make image BASE=...` 自带 `git merge-base --is-ancestor` 校验；本仓库为独立基线，不含上游提交历史，故工作流用等价的 `docker build --target patched --build-arg BASE=... --build-arg ONLY=...` 实现同一增量逻辑。
- 缓存：`cache-from=ghcr.io/fluxerapp/fluxer-native:buildcache-amd64` 复用上游 toolchain/native 构建缓存。
- 步骤：释放 runner 磁盘 → 计算 tag（`<UTC CalVer>-<short sha>`、`sha-<short sha>`、`latest`）→ Buildx 登录 GHCR → 构建推送 → 可选镜像同步 → 输出 digest。
- 参数：`base_version`、`only`、`mirror`（需 `vars.MIRROR_REGISTRY`、`vars.MIRROR_NAMESPACE` 与 `secrets.MIRROR_USERNAME`、`secrets.MIRROR_PASSWORD`）。

密钥只保存在 GitHub Secrets 或服务器 `.env`，不入库。

## 宝塔部署拓扑

服务器现状：Ubuntu 22.04，4 核 / 8GB 内存（无可用 Swap，容器限制 `mem_limit: 4g`），磁盘约 29GB，Docker 26.1.4 + 独立版 `docker-compose` v2.27.1（不使用 `docker compose` 插件命令），80/443 由宝塔 nginx 占用。

```
浏览器 ──HTTPS──▶ Cloudflare / 宝塔 nginx（TLS 终止，server_name chat.leatiny.icu）
                       │  proxy_pass http://127.0.0.1:18100
                       ▼
        reoverchat 容器（ghcr.io/ty-china/reoverchat:<tag>，FLUXER_EDGE_MODE=proxy）
        容器内 8080；数据卷 reoverchat-data → /var/lib/fluxer
```

- 部署目录 `/www/wwwroot/reoverchat`：`compose.yaml`、`reoverchat.env`、`.env`（`REOVERCHAT_TAG`）、`assets/`（品牌图片）、`nginx-reoverchat.conf`（模板）。
- 反代要求：`FLUXER_EDGE_MODE=proxy`、`FLUXER_EDGE_TRUSTED_PROXIES=127.0.0.1`；nginx 设置 `X-Forwarded-For $remote_addr`、WebSocket 升级、`proxy_buffering off`、`client_max_body_size 512m`。
- 日志：compose 级 `json-file`，`max-size=10m`、`max-file=3`。
- 操作约定：仅拉取指定 tag 镜像、更新 compose、启动/重启、健康检查、查看日志；删除类操作先出清单再执行。详见 [deploy/baota/README.md](deploy/baota/README.md)。

### 回滚

镜像 tag 不可变。修改 `/www/wwwroot/reoverchat/.env` 中的 `REOVERCHAT_TAG` 为上一可用 tag 后执行：

```sh
cd /www/wwwroot/reoverchat && docker-compose -f compose.yaml up -d
```

数据卷 `reoverchat-data` 与镜像无关；回滚前先备份。

## 配置与环境变量

配置优先级：管理后台（`/admin` 实例配置，写入数据库）> 环境变量 `FLUXER_APP_*` > 代码默认值（已设为 ReOverChat）。内部 key 仍沿用 `FLUXER_` 前缀以保持与上游代码兼容。

| 变量 | 说明 | 当前值 / 示例 |
| --- | --- | --- |
| `FLUXER_DOMAIN` | 对外域名 | `chat.leatiny.icu` |
| `FLUXER_EDGE_MODE` | 边缘模式 | `proxy`（由 nginx/CF 终止 TLS） |
| `FLUXER_EDGE_TRUSTED_PROXIES` | 信任的反代地址 | `127.0.0.1` |
| `FLUXER_PUBLIC_PORT` | 对外端口 | `443` |
| `FLUXER_LIVEKIT_ENABLED` | 语音开关 | `false`（4 核高负载，未开语音） |
| `FLUXER_BACKUP_SCHEDULE/KEEP/HOUR` | 备份策略 | `daily` / `7` / `3`，`FLUXER_BACKUP_SKIP=uploads` |
| `FLUXER_APP_PRODUCT_NAME` | 产品名（品牌兜底） | `ReOverChat` |
| `FLUXER_APP_LOGO_URL`、`FLUXER_APP_ICON_URL` | Logo/Icon 地址 | `https://chat.leatiny.icu/branding/reoverchat-icon.png` |
| `FLUXER_APP_FAVICON_URL` | Favicon 地址 | `https://chat.leatiny.icu/branding/reoverchat-favicon.png` |
| `FLUXER_APP_THEME_COLOR` | 主题色 | `#0B1230` |

数据库、签名密钥、setup token 等在容器首次启动时由 `fluxerd` 生成并保存在数据卷 `/var/lib/fluxer` 中。

## 品牌与中文本地化

- 品牌色 `#0B1230`（取自 `ReOverChat_ICON.png` 底色）；默认 favicon/PWA 图标、邮件 Logo、前端 Logo 与 wordmark 均由该图标生成。
- 运行态：`/admin` 品牌设置（优先级最高）与 `FLUXER_APP_*` 环境变量；源码默认值 `product_name`、passkey `rp_name`、OAuth `client_name` 已改为 ReOverChat。
- 文案：全部语言包（`fluxer_app/src/features/i18n/locales/*/messages.po`，含 `zh-CN`）中面向用户的 Fluxer 产品名已替换为 ReOverChat；中文界面可直接使用。
- 保留项：版权/许可证头、上游 URL、`FLUXER_*` 变量名、API 路径、cookie、数据库/表、包名、目录名、字体族名（Fluxer Sans 等）。审计清单见 `docs/branding/`。

## 文档

- [docs/BRANDING.md](docs/BRANDING.md)：品牌规则、替换/保留清单、中文本地化
- [docs/upstream-notes.md](docs/upstream-notes.md)：上游来源、改动与移除项
- [docs/deployment.md](docs/deployment.md)：宝塔部署与运维
- [CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md)、[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

## 许可证与来源

AGPL-3.0-or-later，见 `LICENSE`；来源归属与修改说明见 `NOTICE`。
