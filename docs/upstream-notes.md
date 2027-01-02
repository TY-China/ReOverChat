# 上游说明与归属

## 上游来源

- 项目：Fluxer（https://github.com/fluxerapp/fluxer）
- 基线：`fluxer-release@2026.1231.64307`
- 提交：`6c7fd85eb6b8405c9842bcd83af89ddbc72af665`
- 许可证：AGPL-3.0-or-later（`LICENSE` 与上游逐字节一致）

本仓库（https://github.com/TY-China/ReOverChat）是独立仓库：以浅克隆导入该基线源码作为初始提交，不保留上游 git 历史，不向 `fluxerapp/fluxer` 推送；上游仅作为只读参考源，以及容器增量构建的基础镜像（`ghcr.io/fluxerapp/fluxer:2026.1231.64307`）。

## 相对上游的改动

1. **品牌替换**：产品名、UI 文案、页面标题、邮件/系统消息、语言包、默认品牌配置、图标/Logo/wordmark 改为 ReOverChat；详见 [BRANDING.md](BRANDING.md)。
2. **镜像构建**：新增 `.github/workflows/reoverchat-image.yml`，基于上游单体镜像 `BASE` + `ONLY=server,app,gateway,api` 增量构建 `ghcr.io/ty-china/reoverchat`，带 runner 磁盘释放、GHCR 推送与可选国内镜像同步。
3. **部署**：新增 `deploy/baota/`（compose、env 模板、nginx 模板与部署说明），服务器使用独立版 `docker-compose`。
4. **文档**：重写根目录文档，新增 `docs/`、`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`。
5. **文档站**：从上游基线（`fluxer_docs/`，commit `6c7fd85`）恢复并改名为 `reoverchat_docs/`，改为静态输出（`output: 'static'`）、品牌化为 ReOverChat、新增 zh-cn 双语路由与核心页中文译文；由 `.github/workflows/reoverchat-docs.yml` 构建并发布 `ghcr.io/ty-china/reoverchat-docs` 镜像，宝塔 nginx 以 `/docs/` 静态托管（见 `docs-site/`、`reoverchat_docs/UPSTREAM.md`）。

## 已移除的上游内容

| 内容 | 移除原因 |
| --- | --- |
| `fluxer_docs/`（上游 Astro 文档站） | 曾随上游运营内容一起移除；后以 `reoverchat_docs/` 名义恢复并重新构建（静态化、品牌化、中文化），见上 |
| `.github/workflows/*`（除 `reoverchat-image.yml`） | 依赖上游组织的 GitHub App（`FLUXER_CI_APP_*`）、签名与发布流程，本仓库无法运行且会产生失败/告警 |
| `.github/actions/`、`CODEOWNERS`、`FUNDING.yml`、`GOVERNANCE.md`、`pull_request_template.md` | 上游组织治理文件，不适用于本项目 |
| `.github/CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md` | 由根目录 ReOverChat 版本替代 |
| `fluxer_desktop/PACKAGING.md`、`deploy/helm/fluxer/README.md` | 上游桌面打包/Helm 部署说明，本项目未使用 |

保留：`LICENSE`、`fluxer_static/LICENSE`、`fluxer_static/THIRD_PARTY_LICENSES.md`、各组件 `NOTICE.md`、全部源文件版权头；`deploy/docker/`、`deploy/helm/`、`packaging/`、`tools/` 等上游构建/部署代码仍保留，作为参考与镜像构建基础。

## 版权与商标

- 源码与文档保留 Fluxer 原始版权与 AGPL-3.0-or-later 声明；修改部分版权归 ReOverChat 贡献者。
- Fluxer 名称与标识归 Fluxer 项目/其权利人所有；ReOverChat 不使用 Fluxer 官方 Logo，仅在归属说明与兼容性标识中提及 Fluxer。
- `fluxer_static/` 中未替换的素材受 CC BY-SA 4.0 约束（见 `fluxer_static/LICENSE`）；ReOverChat 自有品牌资产（`ReOverChat_ICON.png` 及由它生成的图标）为本项目原创。
