# 安全策略

## 报告漏洞

请通过 GitHub 仓库 `TY-China/ReOverChat` 的 Security Advisories（私密报告）提交安全问题，不要在公开 Issue 中披露可利用细节。

报告请包含：受影响版本/镜像 tag、复现步骤、影响评估与可能的修复建议。

## 处理范围

- 本仓库源码与构建出的 `ghcr.io/ty-china/reoverchat` 镜像；
- 宝塔服务器上的部署配置（compose、nginx 反代、环境变量）。

不在范围内：上游 Fluxer 托管服务、第三方依赖自身问题（请反馈给对应上游项目）。

## 部署侧要求

- 密钥（GHCR Token、数据库/队列密码、JWT、SMTP 等）只保存在 GitHub Secrets 或服务器 `.env`/数据卷，不入库；
- 反代必须覆盖 `X-Forwarded-For` 为真实来源地址（`$remote_addr`），不得透传客户端自带值；
- 容器端口只绑定 `127.0.0.1`，由 nginx 终止 TLS；
- 升级或改动后检查 `nginx -t`、`docker-compose config` 与服务健康状态。
