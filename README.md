<p align="center">
  <img alt="ReOverChat" src="ReOverChat_ICON.png" width="160">
</p>

<h3 align="center">ReOverChat — 自托管即时通讯平台</h3>

<p align="center">基于 <a href="https://github.com/fluxerapp/fluxer">Fluxer</a> 二次开发，采用 AGPL-3.0-or-later 许可证。</p>

## 上游基线

| 项目 | 值 |
| --- | --- |
| 上游仓库 | https://github.com/fluxerapp/fluxer |
| 基线 release tag | `fluxer-release@2026.1231.64307` |
| 基线 commit | `6c7fd85eb6b8405c9842bcd83af89ddbc72af665` |
| 引入方式 | 以浅克隆将 tag 对应源码完整导入本仓库，作为独立基线提交（未保留上游 git 历史，上游仅作只读参考） |
| 许可证 | AGPL-3.0-or-later（根目录 `LICENSE` 与上游逐字节一致；修改说明见 `NOTICE`） |

上游代码仅作只读参考源，不向 `fluxerapp/fluxer` 回推。源码文件中的 Fluxer 版权头与 SPDX 许可证标识一律保留；Fluxer 一词只允许出现在版权/许可证/出处说明（`NOTICE`、本 README）中。

## 目录结构（沿用上游 monorepo）

| 目录 | 说明 |
| --- | --- |
| `fluxer_app` | Web 前端（React/Vite） |
| `fluxer_api` | API 服务（Node/TypeScript） |
| `fluxer_server` | 核心服务与内部 API（Rust，含 `fluxer_admin` 管理后台） |
| `fluxer_gateway` | 网关（Gleam/Erlang） |
| `fluxer_media_proxy` | 媒体代理（Rust） |
| `fluxer_native`、`fluxer_common` 等 | 其他服务与共享库 |
| `fluxer_static` | 静态资源（图标、邮件模板等） |
| `config/env` | 开发环境变量 |
| `deploy/baota` | 本项目新增：宝塔部署配置模板（compose / env / nginx） |
| `packaging/monolith/Dockerfile` | 单体镜像构建（`fluxerd` 统一托管全部组件） |
| `tools/dist/build.sh` | 构建脚本，支持 `--only <part>` 增量重建 |
| `.github/workflows/reoverchat-image.yml` | 本项目新增：镜像构建与推送 |

## 本地开发环境

官方开发环境依赖 dev container（`.devcontainer/`），要求 Docker Engine/Desktop，以及 4 CPU / 8GB RAM / 32GB 磁盘；容器内预置 Node.js、pnpm、Rust、Erlang/Gleam、Go 等工具链。

```sh
# 在 VS Code 中通过 Dev Containers 打开仓库（容器内首次会自动执行 bootstrap）
# 容器内启动完整栈（web app / api / gateway / media proxy / admin panel）
pnpm dev          # 访问 http://localhost:8088，管理后台 http://localhost:8088/admin
```

本地仅做源码与 Git 管理；不要在宝塔服务器上执行全量克隆、Rust/Erlang 编译或完整 Docker 构建。

## 镜像构建（GitHub Actions）

工作流：`.github/workflows/reoverchat-image.yml`，产物推送至 `ghcr.io/ty-china/reoverchat`。

构建方式沿用上游官方增量路径：以预构建的单体基础镜像 `ghcr.io/fluxerapp/fluxer:2026.1231.64307` 为 `BASE`，只重建改动涉及的 part（`ONLY=...`，默认 `server,app,gateway,api`）；`fluxerd`、valkey、thirdparty、share 直接复用基础镜像内容，避免全量重编译。

注：上游 `make image BASE=...` 的 Makefile 会校验 `git merge-base --is-ancestor`（要求当前仓库历史包含基础镜像的 revision）；本仓库为独立基线，不含上游提交历史，因此工作流直接以等价的 `docker build --target patched --build-arg BASE=... --build-arg ONLY=...` 实现同一增量逻辑，基础版本固定写在 `env.DEFAULT_BASE_VERSION`，与上表基线一致。

工作流步骤：

1. 释放 runner 磁盘空间（移除预装 SDK、清理 Docker 镜像与 swap）；
2. 计算 tag：`<UTC CalVer>-<short sha>`、`sha-<short sha>`、`latest`；
3. Buildx（docker.io 走 `mirror.gcr.io` 镜像）登录 `ghcr.io`，构建 `target: patched` 并推送 `ghcr.io/ty-china/reoverchat`；
4. 可选：手动触发且勾选 `mirror` 时，用 `docker buildx imagetools create` 同步到国内镜像仓库；
5. 输出镜像摘要到 Actions Summary。

触发与参数（`workflow_dispatch`）：

- `base_version`：覆盖基础镜像版本（默认 `2026.1231.64307`）；
- `only`：覆盖重建的 part 列表；
- `mirror`：是否同步国内镜像仓库（需配置 `vars.MIRROR_REGISTRY`、`vars.MIRROR_NAMESPACE` 与 `secrets.MIRROR_USERNAME`、`secrets.MIRROR_PASSWORD`）。

密钥只放 GitHub Secrets 或服务器 `.env`，不入库。

## 宝塔部署拓扑

服务器：4 核 / 8GB（约 7.8GB 可用）/ 28.9GB 磁盘（可用约 10.6GB）/ Ubuntu 22.04 / Docker 26.1.4 + `docker-compose` v2.27.1（独立版，无 `docker compose` 插件），80/443 由宝塔 nginx 占用。

```
浏览器 ──HTTPS──▶ 宝塔 nginx（80/443，TLS 终止）
                       │  proxy_pass http://127.0.0.1:18100
                       ▼
        reoverchat 容器（ghcr.io/ty-china/reoverchat:<tag>）
        fluxerd 托管：api / gateway / web / admin / postgres / valkey / meilisearch
        数据卷 reoverchat-data → /var/lib/fluxer
```

- 部署目录：`/www/wwwroot/reoverchat`（`compose.yaml`、`reoverchat.env`、`.env`、`nginx-reoverchat.conf` 模板）；模板源文件在仓库 `deploy/baota/`。
- 容器以 `FLUXER_EDGE_MODE=proxy` 运行，容器内监听 8080，仅绑定宿主机 `127.0.0.1:18100`；`FLUXER_LIVEKIT_ENABLED=false`（4 核已高负载，先不开语音）。
- 日志：compose 层 `json-file`，`max-size=10m`，`max-file=3`。
- 内存：宿主机执行 `swapon` 被内核能力限制（无 `CAP_SYS_ADMIN`），无法在系统内创建 Swap；改为容器 `mem_limit: 4g` 保护同机其他站点，Swap 需在宿主机/服务商层面开启（或改用 zram/外置数据盘）。
- 首次准备（仅建目录、写配置，不启动）：

```sh
cd /www/wwwroot/reoverchat
# 1) 在 .env 中把 REOVERCHAT_TAG 改为 Actions 产出的 tag
# 2) 拉取镜像（GHCR 包为公开时无需登录；私有则先 docker login ghcr.io）
set -a; . ./.env; set +a
docker pull ghcr.io/ty-china/reoverchat:${REOVERCHAT_TAG}
# 3) 确认无误后再启动
docker-compose -f compose.yaml up -d
docker-compose exec reoverchat fluxerd setup-token
```

### 回滚

镜像 tag 不可变（`<CalVer>-<sha>` 与 `sha-<sha>`）。回滚只需把 `/www/wwwroot/reoverchat/.env` 里的 `REOVERCHAT_TAG` 改为上一个可用 tag，然后：

```sh
docker-compose -f compose.yaml up -d
```

数据卷 `reoverchat-data` 不随镜像变化，回滚前请先备份。

## 许可证

AGPL-3.0-or-later，见 `LICENSE`。修改来源与修改说明见 `NOTICE`。
