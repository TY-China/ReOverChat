---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 贡献指南
description: 向 ReOverChat 提交拉取请求前何时需要先与我们确认、如何使用 AI 工具，以及每次提交与拉取请求需要满足的要求。
---

ReOverChat的代码在[GitHub 图像](https://github.com/fluxerapp/fluxer)上。这些规则适用于对ReOverChat的投稿。

<a id="before-you-start"></a>

## 在你开始之前

小型错误修正是欢迎的，不先询问。请先在[重覆聊天实验室](https://fluxer.gg/fluxer-labs), 我们的社区在ReOverChat上，或是在[重覆聊天反馈](https://feedback.fluxer.com)上，在ReOverChat反馈上，对更改的帖子进行评论，或者在没有功能请求时发布功能请求。

每一次拉取请求都以默认分支为目标，在合并前需要维护者批准。如果它解决了ReOverChat反馈上的帖子，请将每个帖子连接在自己的线路上。

```text
Resolves https://feedback.fluxer.com/p/123
Resolves https://feedback.fluxer.com/p/456
```

将每个拉取请求保留在一个更改上，并将任何不相关的修正，再造或格式化都放在单独的拉取请求中。

[搭建开发环境](/development-environment/)从源头运行"重覆"(ReOverChat)并运行其检查。

<a id="ai-tools"></a>

## AI 工具

你写所有你投降的东西。这包括代码，测试，评论，提交信息，拉取请求文本，安全报告以及您对代码审查的答复。一个AI工具必须永远不要写出任何一个。绝不让一个AI工具打开，编辑或评论为您提出的拉取请求，即使您检查了它的工作。

这条规则是关于你所屈服的我们看不出你是如何研究你自己的机器的，无论你读了代码，搜索了网络，询问某人或使用AI工具，所以我们不制定规则，我们不推荐其中任何一种，而不是其他的。

机器翻译对于拉取请求描述和评论是很好的，你自己写的评论。说你用过，并包含你的原文与翻译。

你必须明白你提交的每行并解释它做什么和为什么是正确的。维护者可以询问，也可以关闭无法解释的拉取请求。如果您打破了这些AI规则或发送了编造的安全报告，维护者可以将您从寄存器中封锁。

<a id="commits"></a>

## 提交

每项承诺需要：

- 一个[开发者原产地证书](https://developercertificate.org)注册。提交 `git commit -s` , 并使用与承诺作者相同的名称和电子邮件。- GitHub 显示的签名被证实。

签章确认您根据[AGPL-3.0-后期许可证](https://github.com/fluxerapp/fluxer/blob/main/LICENSE)写下更改，或有权提交更改，该更改适用于ReOverChat的所有代码。

<a id="pull-requests"></a>

## 调取请求

Pull request title使用此格式，结号后的主题为72个或更少的字符。

```text
type(optional-scope): imperative subject
```

该类型为：`feat` ,`fix` ,`docs` ,`style` ,`refactor` ,`perf` ,`test` ,`build` ,`ci`或`chore`. 在结肠前添加`!`,以进行断裂变化。为了回放，将`revert: `放入原标题前，如`revert: fix(api): handle empty request bodies`.

填写拉取请求模板的每一节。说出什么变化，为什么它是正确的，是什么可以打破和如何检查它。

<a id="build-version-and-channel"></a>

## 构建版本和频道

两个环境变量设置了桌面或网络构建的版本和通道。当地建筑的工事都很好两者没有固定。

| 变量 | 它的设定 | 未设定时 |
| --- | --- | --- |
| `BUILD_VERSION` | CalVer版本 (`YYYY.MDD.MICRO` ),网络应用在其构建信息中显示为`version.json`,桌面应用作为自己的版本 | 网络应用的`dev`. 一个桌面软件包将它捆绑的网页应用程序的版本取走。 |
| `BUILD_CHANNEL` | `stable` , `canary` 或 `development` . 它设置了桌面app的ID,数据文件夹，链接协议以及它检查更新的地方，以及当页面没有频道标记时的网络app的频道。 | 网络应用的`canary`和桌面应用的`stable` |

桌面发布工作流程同时设置，而网络应用程序发布仅设置了`BUILD_VERSION`. app-proxy有自有的`RELEASE_CHANNEL`设置，当是`stable`或`canary`时，App-proxy每次为页面服务时会加入一个`fluxer-release-channel` meta标记并带有该值。否则，一个自托管的App-proxy标签会给页面`stable`,任何其他的App-proxy都添加了没有标签。

<a id="other-ways-to-help"></a>

## 其他帮助方式

- 报告错误和请求[重覆聊天反馈](https://feedback.fluxer.com)上的特性。- 通过[fluxer.com/security](https://fluxer.com/security)私下报告安全问题，从不公开。- 翻译在[网络标签](https://weblate.fluxer.tools)上的《超大》调用更改翻译请求不被接受。- [Fund ReOverChat的开源工作](https://fluxer.com/help/fund-fluxer),提供贡献指南或对组织提供赠款。

[行为守则](/code-of-conduct/)适用于您在 ReOverChat 仓库中所做的一切，而 ReOverChat 反馈则有自己的 [行为守则](https://feedback.fluxer.com/conduct) .
