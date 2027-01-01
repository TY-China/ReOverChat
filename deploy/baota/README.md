# deploy/baota — 宝塔服务器部署模板

本目录是 `/www/wwwroot/reoverchat` 的仓库侧模板：

| 文件 | 部署位置 | 说明 |
| --- | --- | --- |
| `compose.yaml` | `/www/wwwroot/reoverchat/compose.yaml` | 单容器 compose，镜像 tag 取自 `.env` 的 `REOVERCHAT_TAG` |
| `reoverchat.env.example` | 参考；实机为 `reoverchat.env` | 运行配置与品牌兜底变量 |
| `nginx-reoverchat.conf` | 宝塔站点 `chat.leatiny.icu` 配置参考 | TLS 终止 + 反代到 `127.0.0.1:18100` + `/branding/` 静态资源 |

完整说明、发布/回滚与运维约束见 [docs/deployment.md](../../docs/deployment.md)。

快速校验：

```sh
cd /www/wwwroot/reoverchat
docker-compose -f compose.yaml config >/dev/null && echo COMPOSE_OK
nginx -t
```
