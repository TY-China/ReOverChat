# 宝塔部署与运维

## 拓扑

```
浏览器 ──HTTPS──▶ Cloudflare（可选代理）──▶ 宝塔 nginx :443（TLS 终止，chat.leatiny.icu）
                                                   │ proxy_pass http://127.0.0.1:18100
                                                   ▼
                             reoverchat 容器（ghcr.io/ty-china/reoverchat:<tag>）
                             容器内 8080（FLUXER_EDGE_MODE=proxy），数据卷 reoverchat-data
```

- 服务器：4 核 / 8GB 内存 / 根分区 29GB / Ubuntu 22.04 / Docker 26.1.4 + 独立版 `docker-compose` v2.27.1（**统一用 `docker-compose`，不要用 `docker compose` 插件命令**）。
- 宿主机无可用 Swap（`swapon` 受限），compose 设置 `mem_limit: 4g` 保护同机站点。
- 80/443 由宝塔 nginx 占用；8080/18080 亦被其他服务占用，ReOverChat 选用 `127.0.0.1:18100`。
- 容器开启 `FLUXER_LIVEKIT_ENABLED=false`（服务器 4 核长期 66–70% 负载，暂不开放语音）。

## 部署目录 `/www/wwwroot/reoverchat`

| 文件 | 说明 |
| --- | --- |
| `compose.yaml` | 服务定义：镜像 `${REOVERCHAT_TAG}`、`127.0.0.1:18100:8080`、`mem_limit: 4g`、`json-file` 日志 10m×3、命名卷 `reoverchat-data` |
| `.env` | 仅 `REOVERCHAT_TAG=<tag>`，用于 compose 变量替换 |
| `reoverchat.env` | 运行配置：域名、边界代理、备份、品牌兜底变量（不含密钥） |
| `reoverchat.env.example` | 配置模板（仓库 `deploy/baota/` 同源） |
| `assets/` | `/branding/` 静态品牌资源（icon/favicon） |
| `nginx-reoverchat.conf` | nginx 反代配置模板（实际生效文件由宝塔面板管理） |

运行配置（`reoverchat.env` 关键项）：

```
FLUXER_DOMAIN=chat.leatiny.icu
FLUXER_EDGE_MODE=proxy
FLUXER_EDGE_TRUSTED_PROXIES=127.0.0.1
FLUXER_PUBLIC_PORT=443
FLUXER_LIVEKIT_ENABLED=false
FLUXER_BACKUP_SCHEDULE=daily
FLUXER_BACKUP_KEEP=7
FLUXER_BACKUP_HOUR=3
FLUXER_BACKUP_SKIP=uploads
FLUXER_APP_PRODUCT_NAME=ReOverChat
FLUXER_APP_LOGO_URL=https://chat.leatiny.icu/branding/reoverchat-icon.png
FLUXER_APP_ICON_URL=https://chat.leatiny.icu/branding/reoverchat-icon.png
FLUXER_APP_FAVICON_URL=https://chat.leatiny.icu/branding/reoverchat-favicon.png
FLUXER_APP_THEME_COLOR=#0B1230
```

数据库、签名密钥、setup token 在首次启动时由 `fluxerd` 生成并保存在数据卷内，不写入仓库或 `.env`。

## nginx 站点

宝塔面板 → 网站 → 反向代理站点 `chat.leatiny.icu`，生效配置位于 `/www/server/panel/vhost/nginx/chat.leatiny.icu.conf`，要点：

- `listen 80` 与 `listen 443 ssl http2`，`server_name chat.leatiny.icu`；
- 证书：`*.leatiny.icu` 的 Cloudflare Origin CA 证书（源站证书，CF 代理模式下使用；如需脱离 CF 代理需另行申请 Let's Encrypt）；
- 反代：`proxy_pass http://127.0.0.1:18100`，`proxy_http_version 1.1`，`Upgrade/Connection` 支持 WebSocket；
- `X-Forwarded-For $remote_addr`（覆盖而非追加，防伪造来源 IP）；
- `proxy_buffering off`、`proxy_request_buffering off`、`proxy_read_timeout 3600s`、`proxy_send_timeout 3600s`、`client_max_body_size 512m`；
- `location ^~ /branding/` → `alias /www/wwwroot/reoverchat/assets/`。

改动后校验并重载：

```sh
nginx -t && nginx -s reload
```

## 发布与回滚

发布（GitHub Actions 产出新 tag 后）：

```sh
cd /www/wwwroot/reoverchat
sed -i 's/^REOVERCHAT_TAG=.*/REOVERCHAT_TAG=<new-tag>/' .env
set -a; . ./.env; set +a
docker pull ghcr.io/ty-china/reoverchat:${REOVERCHAT_TAG}
docker-compose -f compose.yaml up -d
docker-compose -f compose.yaml ps
docker-compose logs --tail=100 reoverchat
```

回滚：把 `.env` 的 `REOVERCHAT_TAG` 改回上一可用 tag，重新 `docker-compose -f compose.yaml up -d`。镜像 tag 不可变（`<CalVer>-<sha>` / `sha-<sha>`），数据卷不随镜像变化。

首次安装后获取初始化 token：

```sh
docker-compose -f compose.yaml exec reoverchat fluxerd setup-token
```

## 运维约束

- 服务器只做：拉取指定 tag 镜像、更新 compose、启动/重启、健康检查、查看日志、列出可清理项；不执行全量克隆、编译或完整构建。
- 任何删除/清理先输出清单与预计释放空间，确认后执行；不得触碰 `reoverchat` 的镜像、容器、数据卷与 `.env`。
- `qq.leatiny.icu` 站点依赖 `waylay` 容器（主机网络 `127.0.0.1:3001/3022`），不可将其作为清理对象。
- Docker 日志默认限制：compose 级已设 `max-size=10m`、`max-file=3`。
- 磁盘监控：当前镜像约 3.65GB；重新拉取大版本前确认可用空间 ≥ 6GB，必要时先清理旧 tag 镜像。
