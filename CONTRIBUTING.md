# 贡献指南

ReOverChat 由 https://github.com/TY-China/ReOverChat 独立维护，上游 `fluxerapp/fluxer` 仅作只读参考，不接受向本仓库同步上游分支以外的回推。

## 开发流程

1. 基于 `main` 创建分支，保持提交单一职责。
2. 本地开发使用 `.devcontainer`（Docker，4 CPU / 8GB RAM / 32GB 磁盘），容器内执行 `pnpm dev`。
3. 不要在本机或服务器上执行全量镜像构建；镜像统一由 GitHub Actions（`.github/workflows/reoverchat-image.yml`）产出。
4. 合并到 `main` 会自动触发镜像构建；部署与回滚见 [docs/deployment.md](docs/deployment.md)。

## 代码约定

- 保留源文件原有的版权头与 `SPDX-License-Identifier: AGPL-3.0-or-later`，不得删除。
- 新增文件使用 `SPDX-License-Identifier: AGPL-3.0-or-later`；新增品牌图片等原创资产可使用 CC-BY-SA-4.0 并注明 ReOverChat。
- 禁止在面向用户的界面、邮件、系统消息、页面标题中出现 "Fluxer" 产品名，禁止使用 Fluxer 官方 Logo；允许在 `NOTICE`、`LICENSE`、版权头与出处说明中提及。
- 不要重命名内部标识：`FLUXER_*` 环境变量、`fluxer_*` 目录/包名、API 路径、cookie、数据库表、字体族名（Fluxer Sans 等）。品牌相关规则见 [docs/BRANDING.md](docs/BRANDING.md)。
- 不要提交密钥、`.env`、导出的证书或私钥。

## 提交信息

使用类型前缀：`feat:`、`fix:`、`docs:`、`ci:`、`chore:`、`refactor:`。涉及品牌文案的改动请说明影响范围（UI/邮件/语言包/资产）。

## 许可证

贡献即表示同意以 AGPL-3.0-or-later 授权。
