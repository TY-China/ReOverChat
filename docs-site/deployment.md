# 文档站部署说明（chat.leatiny.icu/docs/）

## 拓扑

| 项目 | 值 |
| --- | --- |
| 公网地址 | <https://chat.leatiny.icu/docs/>（单语言中文站点；旧 `/docs/zh-cn/...` 301 到 `/docs/...`） |
| 静态目录 | `/www/wwwroot/reoverchat-docs/` |
| nginx 配置 | `/www/server/panel/vhost/nginx/chat.leatiny.icu.conf` 内的 `location = /docs` 与 `location ^~ /docs/` |
| 镜像（仅作传输载体） | `ghcr.io/ty-china/reoverchat-docs:<tag>` |
| 构建 | GitHub Actions：`.github/workflows/reoverchat-docs.yml`（不在宝塔服务器上构建） |

服务器磁盘紧张、无 Swap、CPU 高负载，**禁止**在服务器上执行 Node/Rust 构建。
宝塔只做两件事：`docker pull` 拉取已构建好的文档镜像，再 `docker cp` 抽出静态文件给现有 nginx 托管。

## nginx 配置摘要

```nginx
location = /docs { return 301 /docs/; }
location ^~ /docs/ {
    alias /www/wwwroot/reoverchat-docs/;
    index index.html;
    try_files $uri $uri/ =404;
    error_page 404 /docs/404.html;
    add_header Cache-Control "public, max-age=300";
    include /www/wwwroot/reoverchat-docs/_redirects/reoverchat-docs-redirects.conf;
    location ^~ /docs/_astro/ { alias /www/wwwroot/reoverchat-docs/_astro/; ... immutable }
    location ^~ /docs/pagefind/ { alias /www/wwwroot/reoverchat-docs/pagefind/; ... immutable }
}
```

- `^~` 前缀优先于站点里原有的敏感文件正则与 `location ^~ / { proxy_pass 127.0.0.1:18100; }`，主站反代不受影响。
- `_redirects/reoverchat-docs-redirects.conf` 由构建脚本生成，是上游历史 URL 的通配重定向（如 `/docs/api-reference/...` → `/docs/http-api/...`）。
- 配置修改前已备份：`/www/backup/chat.leatiny.icu.conf.bak.<时间戳>`。

## 发布 / 更新步骤

1. 推送 `reoverchat_docs/**` 改动到 `main`，GitHub Actions 的 `reoverchat docs` 工作流自动：
   - `pnpm install --frozen-lockfile --filter "{./reoverchat_docs}"`
   - `pnpm --filter reoverchat_docs build`（astro 静态构建 + Pagefind 索引 + nginx 重写规则）
   - `scripts/CheckDocs.ts dist` 检查产物（单语言 / 裁剪范围 / 品牌残留 / 必需页面）
   - 上传 artifact `reoverchat-docs-site`，推送镜像 `ghcr.io/ty-china/reoverchat-docs:<UTC CalVer>-<short sha>`、`sha-<short>`、`latest`
2. 在宝塔服务器上（只读拉取 + 抽取，不构建）：

```sh
TAG=2027.102.110250-746a7b0   # 取工作流输出的版本 tag
docker pull ghcr.io/ty-china/reoverchat-docs:$TAG
cid=$(docker create ghcr.io/ty-china/reoverchat-docs:$TAG)
rm -rf /www/wwwroot/reoverchat-docs.new && mkdir -p /www/wwwroot/reoverchat-docs.new
docker cp $cid:/usr/share/nginx/html/. /www/wwwroot/reoverchat-docs.new/
docker rm $cid
chown -R www:www /www/wwwroot/reoverchat-docs.new
[ -d /www/wwwroot/reoverchat-docs ] && mv /www/wwwroot/reoverchat-docs /www/wwwroot/reoverchat-docs.old.$(date +%s)
mv /www/wwwroot/reoverchat-docs.new /www/wwwroot/reoverchat-docs
docker rmi ghcr.io/ty-china/reoverchat-docs:$TAG   # 释放约 100MB
```

3. nginx 配置不变（目录路径固定）；确认：`/www/server/nginx/sbin/nginx -t && /www/server/nginx/sbin/nginx -s reload`。
4. 验证：
   - `curl -I https://chat.leatiny.icu/docs/` → 200
   - `curl -I https://chat.leatiny.icu/docs/http-api/gateway/` → 200，标题「网关 | ReOverChat 文档」
   - 旧路径 `https://chat.leatiny.icu/docs/zh-cn/` → 301 `/docs/`；裁剪分区 `/docs/operator/` → 301 `/docs/http-api/`
   - 机器翻译初稿页（带 `mtDraft`）应出现「本页为机器翻译初稿…」提示横幅
   - `curl -I https://chat.leatiny.icu/docs/pagefind/pagefind.js` → 200
   - 主站 `https://chat.leatiny.icu/`、`/admin/login`、`/branding/...` 仍为 200；`https://docs.leatiny.icu/`、`https://qq.leatiny.icu/` 不受影响。

## 首次部署记录（2027-01-02）

- 镜像：`ghcr.io/ty-china/reoverchat-docs:2027.102.110250-746a7b0`（digest `sha256:806a47f6…`，约 97.6MB），服务器抽取后已删除镜像。
- 静态目录：`/www/wwwroot/reoverchat-docs/`（51MB，含 `pagefind/` 搜索索引与 `_redirects/`）。
- 验证：`/docs/` 200、`/docs/zh-cn/` 200、`/docs/http-api/gateway/` 200、`/docs/zh-cn/http-api/gateway/` 200（标题「网关 | ReOverChat 文档」）、`/docs/pagefind/pagefind.js` 200、`/docs/nonexistent-xyz/` 404；主站 `/`、`/admin/login`、`/branding/reoverchat-icon.png` 200。
- 第二次部署（2027-01-02 19:15）：镜像 `ghcr.io/ty-china/reoverchat-docs:2027.102.111342-decf164`（含 `http-api/permissions` 中文页）。
- 第三次部署（2027-01-02 19:20）：镜像 `ghcr.io/ty-china/reoverchat-docs:2027.102.111859-35adf97`（含 `http-api/guild-channels` 中文页）；旧静态目录（两份 51MB）已清理，仅保留最新 `/www/wwwroot/reoverchat-docs/`。
- 第四次部署（2027-01-03 01:00，单语言 + 裁剪范围 + 46 页机器翻译初稿）：镜像 `ghcr.io/ty-china/reoverchat-docs:2027.102.173647-5eea4f4`；静态目录 24MB（不再有 `zh-cn/` 副本）；旧目录保留为 `/www/wwwroot/reoverchat-docs.old1798911500`（51MB，可回滚）。验证：62 个侧边栏页面公网均 200；`/docs/zh-cn/`、`/docs/zh-cn/http-api/gateway/` → 301；`/docs/operator/`、`/docs/downloads/overview/`、`/docs/admin-api/` → 301 `/docs/http-api/`；首页标题「ReOverChat 文档」；消息页标题「消息 | ReOverChat 文档」且带机器翻译初稿提示；顶部导航仅「API」与「chat.leatiny.icu」；无语言切换器；主站 `/`、`/admin/login`、`/branding/reoverchat-icon.png` 与 `docs.leatiny.icu`、`qq.leatiny.icu` 均 200；服务器剩余 12G。
