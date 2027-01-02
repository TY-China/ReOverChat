---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 部署可用性
description: 自托管实例仅在付费功能或计费开启时才提供的接口，以及决定这些接口的标志。
---

自托管实例仅服务于以下线路，其付费模式为`mirror`. 计费线路也需要花条。当实例不服务一个时，API返回了404个`NOT_FOUND`,与未知路径相同。

<a id="flags"></a>

## 标志

未经认证的[实例发现文档](/http-api/instance/#get-instance-discovery)的[实例特征对象](/http-api/instance/#instance-features-object)有三个标志帜，决定这些路线中哪条路能成为实例。对它们进行更改而不重启，两条Stripe也需要`premium_enabled`.

| 标志 | 为真的条件 |
| --- | --- |
| `premium_enabled` | 例为 [付费模式](/admin-api/instance/#premium-modes) 为 `mirror` |
| `stripe_enabled` | 开出账单设置了Stripe密钥至少一种货币有月价和年价 |
| `stripe_serviceable` | 设置了Stripe密钥 |

收账关闭后，`stripe_serviceable`仍属真实，人们仍然可以管理他们现有的订阅。

<a id="conditional-routes"></a>

## 有条件的路线

<a id="served-in-the-mirror-premium-mode"></a>

### 使用镜像付费模式

这些路线需要`premium_enabled`.

| 方法 | 路线 | 运行 |
| --- | --- | --- |
| GET | /v1/gifts/{code} | [拿到礼物](/http-api/gifts/#get-gift) |
| POST | /v1/gifts/{code}/redeem | [重礼](/http-api/gifts/#redeem-gift) |
| GET | /v1/users/@me/gifts | [列出当前用户赠送](/http-api/users/gifts/#list-current-user-gifts) |

<a id="served-while-billing-is-active"></a>

### 计费时已服务

这些路线需要`stripe_enabled`.

| 方法 | 路线 | 运行 |
| --- | --- | --- |
| POST | /v1/stripe/checkout/subscription | [创建订阅取出](/http-api/billing/#create-subscription-checkout) |
| POST | /v1/stripe/checkout/gift | [创建礼品检出](/http-api/billing/#create-gift-checkout) |
| GET | /v1/premium/price-ids | [获取价格标识](/http-api/premium/#get-price-ids) |

<a id="served-while-stripe-is-serviceable"></a>

### 在花脸可用时服务

这些路线需要`stripe_serviceable`. [接收花纹网签](/http-api/billing/#receive-stripe-webhook) 还需要一个花纹网游秘诀。

| 方法 | 路线 | 运行 |
| --- | --- | --- |
| POST | /v1/stripe/webhook | [接收花纹网签](/http-api/billing/#receive-stripe-webhook) |
| GET | /v1/premium/current-subscription-price | [获得当前订阅价格](/http-api/premium/#get-current-subscription-price) |
| POST | /v1/premium/customer-portal | [创建客户端门户](/http-api/premium/#create-customer-portal) |
| POST | /v1/premium/grace/end | [保险费宽限期结束](/http-api/premium/#end-premium-grace-period) |
| POST | /v1/premium/cancel-subscription | [取消订阅](/http-api/premium/#cancel-subscription) |
| POST | /v1/premium/reactivate-subscription | [恢复订阅](/http-api/premium/#reactivate-subscription) |
| POST | /v1/premium/change-subscription | [更改订阅收费周期](/http-api/premium/#change-subscription-billing-cycle) |
| POST | /v1/premium/cancel-pending-subscription-change | [取消待定的订阅更改](/http-api/premium/#cancel-pending-subscription-change) |

<a id="routes-every-instance-serves"></a>

## 每一个实例的路线

每个实例都服务于[获取溢价状态](/http-api/premium/#get-premium-state)和[设置已禁用的溢价](/http-api/premium/#set-premium-perks-disabled). 在`everyone`付费模式下，自托管实例上的每个账户都有溢价，而`is_premium`即使`premium_perks_disabled`是真实的，也依然真实。

其它的标志，例如`voice_enabled` ,`emails_enabled` 和`discovery_enabled` 等发现，不要去除路线。
