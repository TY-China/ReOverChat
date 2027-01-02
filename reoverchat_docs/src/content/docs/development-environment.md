---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 搭建开发环境
description: 打开 ReOverChat 的开发容器、从源码运行整套服务、运行 CI 执行的检查，并熟悉仓库结构。
---

[仓库](https://github.com/fluxerapp/fluxer)有一个dev容器，里面有您从源头运行ReOverChat所需的工具和服务。在开始更改前读取[贡献指南](/contributing/).

<a id="before-you-start"></a>

## 在你开始之前

-Docker Engine还是Docker Desktop - 一个支持dev容器的编辑器，例如Visual Studio代码。- 容器至少4个CPU核、8个GB内存和32个GB磁盘。- 1.27,如果您在 `fluxer_native` 或 `fluxer_rexctl` 上工作，或者想要运行 Docs 链接检查。Dev容器不包括去。

<a id="open-the-dev-container"></a>

## 打开 Dev 容器

1. 克隆仓库

   ```sh
   git clone https://github.com/fluxerapp/fluxer.git
   ```

2. 国家打开编辑器中的文件夹。在Visual Studio代码中，安装了Dev容器扩展并运行从命令面板"Dev Contacters:再打开容器".

该容器有Node.js 26, pnpm, Rust, Erlang, Gleam 和媒体代理需要的图书馆。旁边是Docker Compose(Docker Compose),开始PostgreSQL,Valkey,NATS,LiveKit,Meilisearch和Mailpit. 第一个构建从源头编译出FFmpeg和libheif,需要一段时间。

当容器被创建时，它运行`cargo run -p fluxer-dev -- bootstrap`. 此处写入 `.envrc` 如果缺失，安装 JavaScript 依赖性，下载拼写检查词典，写入网关的开发配置，等待服务并启动 SeaweedFS 以进行文件存储。运行 `pnpm dev:bootstrap` 来再次完成它，例如第一次启动失败后。

`.devcontainer/Dockerfile`在主机上更换后，用"Dev Containers:再建 Container"来重建容器。一个容器保存它从建造到重建的图像，而Rust建筑则会随着`fluxer_media_proxy`的C出错而失败，因为它需要的库缺失或太老。

从编辑器打开并重建容器。编译项目称为`fluxer-dev` ,而`node_modules`,货物和数据库卷属于该项目。如果您用 `docker compose up` 手动启动堆栈，您的编辑器无法采用命令创建的容器。

<a id="run-reoverchat"></a>

## 运行重覆聊天

从容器内的寄存器根开始堆栈的每个部分。

```sh
pnpm dev
```

任务从一个接一个开始，第一个开始需要一段时间，因为它会编译Rust服务。然后打开[http://localhost:8088](http://localhost:8088), 一个端口，一切都通过。

| 路径 | 它打开的东西 |
| --- | --- |
| `/` | 网络应用 |
| `/api` | API 时速 |
| `/gateway` | 网关 |
| `/media` | 媒体代理 |
| `/admin` | 行政小组 |
| `/devmail` | Mailpit, 它捕捉到堆栈发送的每一封邮件，如注册验证 |

默认为`pnpm dev`运行`proxy` ,`services` ,`media` ,`push` ,`admin` ,`api` ,`gateway-single` ,`worker` ,`app` 和 `app-proxy` 任务。只执行其中一些任务，请在命令后给出名字。

```sh
pnpm dev proxy api worker gateway-single app app-proxy
```

`gateway`任务运行一个本地网关集群，`gateway-single`运行一个网关。选择其中之一，因为`pnpm dev`不会同时开始。

开发设置在 `config/env/development.env` 中，您自己的覆盖在 `config/env/local.env` 或 `.env.local` 中，Git 忽略了这些设置。

容器将这些设置装入你的外壳中。您的 `.envrc` 持有一行，`source_env config/env/envrc` , 因此对 `config/env/envrc` 的更改应用时没有新的 `.envrc`。Git忽略了`.envrc` ,所以可以将自己的行添加到其中。在您编辑后运行 `direnv allow`。

这些命令管理着在容器旁边运行的Docker·康普斯服务。

| 命令 | 它会做什么 |
| --- | --- |
| `pnpm dev:infra:status` | 列出服务及其状况 |
| `pnpm dev:infra:stop` | 拦住他们 |
| `pnpm dev:infra:start` | 再来一次 |
| `pnpm dev:infra:restart` | 停止并启动 |

如果上传失败是因为文件存储量下降，`cargo run -p fluxer-dev -- media-proxy doctor --repair`再次启动SeaweedFS. 其日志为`.fluxer/dev/logs/seaweedfs.log`.

<a id="run-the-checks"></a>

## 运行检查

拉取请求以CI等操作这些检查。从寄存器根部在容器里运行。在你改变任何情况之前，先在主机的一次未变的检出中运行它们，看看哪些故障已经存在。

| 检查 | 命令 |
| --- | --- |
| 类型脚本的格式和插件 | `pnpm lint` |
| 类型检查 | `pnpm typecheck` |
| 类型脚本测试 | `pnpm test` |
| 未使用的文件、导出和依赖 | `pnpm knip` |
| 粗体格式化 | `cargo fmt --all -- --check` |
| 红花花 | `cargo clippy --all-targets --all-features --locked -- -D warnings` |
| 粗口测试 | `cargo test --all-features --locked` |
| 网关格式化、油漆、构建和测试 | `tools/ci/run.sh gateway --step all_checks` |

`pnpm typecheck`和`pnpm test`运行它们首先需要的代码生成器。`pnpm test`运行每个工作空间包的测试，再运行API测试，这需要NATS. 在他们使用`nats://nats:4222`的容器内，你可以用`FLUXER_NATS_URL`指向其他地方。要运行一个包的测试，在它上过滤，如`pnpm --filter fluxer_api test`中为API包。

如果您更改了要翻译的文本，运行 `pnpm i18n:compile` 并输入目录文件，它会更改。CI 过时时失败。

对于这些docs的修改，`pnpm docs:dev`开始一个预览，并`pnpm docs:build`像CI那样构建站点。CI还从`fluxer_rexctl`文件夹检查了每个与`go run ./internal/lint/doclinks ..`的docs链接。

<a id="repository-layout"></a>

## 仓库布局

| 文件夹 | 里面有什么东西 |
| --- | --- |
| `fluxer_api` | 以 TypeScript 为单位的 API 及其背景工作者 |
| `fluxer_app` | 桌面应用程序也使用的网络应用程序 |
| `fluxer_desktop` | Electron 桌面应用程序及其本地模块 |
| `fluxer_gateway` | 实时网关，位于Erlang VM上的Gleam,有 Rust 本地代码 |
| `fluxer_media_proxy` | 在Rust和C服务并处理图像和视频 |
| `fluxer_admin` | 管理面板，在Rust |
| `fluxer_app_proxy` | 服务于网络应用程序的页面 |
| `fluxer_push` | 推动通知交付 |
| `fluxer_users` ,  `fluxer_messages` ,  `fluxer_snowflakes` ,  `fluxer_unfurl` ,  `fluxer_gifs` | 用户的 Rust 服务、信件、ID、链接预览和 GIF 搜索 |
| `fluxer_server` | 一个管理 Rust 服务的二进制 |
| `fluxer_native` | `fluxerd`,Go主管一个自托管实例运行 |
| `fluxer_rexctl` | ,用于安装和运行实例的 Go 命令 |
| `fluxer_static` | 静态文件，如 emoji、vatars 和电子邮件资产 |
| `fluxer_docs` | 这个网站 |
| `fluxer_common` | 共享代码：`fluxer_common/rs`中的 Rust 箱子和 `fluxer_common/js`中的 TypeScript 包 |
| `tools` | 用于本地开发的`fluxer-dev`,用于CI的`fluxer-ci`和发行的构建脚本 |
| `deploy` ,  `packaging` | Docker 编译文件、Helm 图表、容器图像和系统化服务 |
| `config/env` | 开发设置 |
| `.devcontainer` | Dev 容器 |

[建筑](/operator/how-it-works/)显示这些部件在实例上如何运行，[从源头建楼](/operator/build-from-source/)显示如何构建释放出焦油球或图像。
