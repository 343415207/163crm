# 163CRM MVP 技术设计

## 1. 需求基础信息

- 需求编号：163CRM-MVP
- 涉及代码工程：163crm 单体 Web 应用
- 需求文档地址：[prd.md](prd.md)
- 涉及领域模块：认证与用户、客户、线索与跟进、商品与图片、工作台
- 技术设计基线：2026-12-12

## 2. 项目背景和目标

面向梦幻西游账号商，建立轻量业务台账。设计优先保证快速录入、可检索、跟进不遗漏、图片资料易查看，并允许后续扩展商品类型。

首版采用单体应用和同源 API，降低本地部署和维护成本。拟定实现栈为 Next.js + TypeScript、Prisma ORM、MySQL 8、Docker Compose。商品图片使用腾讯云 COS 对象存储（预签名直传方案与 car 项目一致，Node 侧 SDK 用法参考 erp 项目）：服务端签发预签名 URL，前端直传 COS，数据库仅保存对象元数据。

## 3. 总的业务流程

```mermaid
flowchart TD
  A[客户咨询] --> B{购买或售卖}
  B -->|售卖| C[建立售卖线索]
  C --> D[录入商品基础信息和图片]
  D --> E[跟进并更新状态]
  E --> F[商品出售中或线索结束]
  B -->|购买| G[建立购买线索并填写意向文本]
  G --> H[关联推荐商品]
  H --> I[记录反馈和跟进]
  I --> J[成交或关闭线索]
  K[工作台] --> L[查看到期跟进]
  L --> E
  L --> I
```

## 4. 领域模型设计

### 4.1 领域模型设计

- `User`：系统使用人员，角色为 `ADMIN` 或 `OPERATOR`，状态为启用/停用。
- `Customer`：外部买家或卖家联系人，不固定业务身份。
- `Lead`：一次购买或售卖业务机会；购买意向只存普通文本。
- `LeadFollowUp`：不可覆盖式追加的沟通记录，属于一条线索。
- `Product`：通用商品实体，MVP 的 `type` 固定支持 `GAME_ACCOUNT`。
- `ProductImage`：商品图片元数据，文件存储于本地 volume。
- `LeadProduct`：购买线索与推荐商品的关联，保存推荐状态和反馈。

关系：Customer 1:N Lead；Lead 1:N LeadFollowUp；售卖 Lead 0..1:1 Product（通过 `sourceLeadId`）；购买 Lead N:M Product（通过 LeadProduct）；Product 1:N ProductImage。Lead、Product、FollowUp 均记录用户审计字段。

### 4.2 数据库表设计

数据库使用 MySQL 8，InnoDB 引擎、utf8mb4 字符集。主键使用 UUID（`char(36)`，Prisma 应用侧生成），时间统一存储为 `datetime(3)`（统一写入 UTC），服务端和 API 统一使用 UTC，前端按浏览器时区展示。无原生数组的字段（如客户标签）使用 JSON 列保存。

#### `users`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| username | varchar(64) | NOT NULL, UNIQUE |
| password_hash | varchar(255) | NOT NULL，Argon2id 哈希 |
| display_name | varchar(100) | NOT NULL |
| role | varchar(20) | ADMIN / OPERATOR |
| status | varchar(20) | ACTIVE / DISABLED |
| created_at, updated_at | datetime(3) | NOT NULL |

#### `customers`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| name | varchar(120) | NOT NULL |
| phone | varchar(40) | 可空 |
| wechat | varchar(120) | 可空 |
| source | varchar(80) | 可空 |
| tags | json | 字符串数组，默认空数组 |
| remark | text | 可空 |
| created_by, updated_by | uuid | FK users |
| created_at, updated_at | datetime(3) | NOT NULL |

索引：`name`、`phone`、`wechat`。

#### `leads`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| customer_id | uuid | FK customers, NOT NULL |
| type | varchar(20) | PURCHASE / SALE |
| title | varchar(200) | NOT NULL |
| purchase_intention | text | 购买线索自由文本，售卖可空 |
| status | varchar(30) | 按类型校验状态枚举 |
| owner_id | uuid | FK users, 可空 |
| next_follow_up_at | datetime(3) | 可空，冗余保存最近一次计划时间 |
| remark | text | 可空 |
| created_by, updated_by | uuid | FK users |
| created_at, updated_at | datetime(3) | NOT NULL |

索引：`(type, status, owner_id)`、`next_follow_up_at`、`customer_id`、`updated_at`。

#### `lead_follow_ups`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| lead_id | uuid | FK leads, NOT NULL |
| contact_type | varchar(20) | WECHAT / PHONE / PLATFORM / OFFLINE / OTHER |
| content | text | NOT NULL |
| customer_feedback | text | 可空 |
| next_follow_up_at | datetime(3) | 可空 |
| created_by | uuid | FK users, NOT NULL |
| created_at | datetime(3) | NOT NULL |

索引：`(lead_id, created_at DESC)`。

#### `products`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| type | varchar(30) | GAME_ACCOUNT |
| name | varchar(200) | NOT NULL |
| game | varchar(80) | MVP 默认梦幻西游 |
| server | varchar(120) | 可空 |
| school | varchar(80) | 可空 |
| level | integer | 可空，限制为正整数 |
| character_name | varchar(120) | 可空 |
| account_no | varchar(120) | 可空 |
| status | varchar(30) | PENDING / FOR_SALE / RESERVED / SOLD / OFF_SHELF |
| seller_customer_id | uuid | FK customers, 可空 |
| source_lead_id | uuid | FK leads, UNIQUE, 可空 |
| selling_price | decimal(12,2) | 可空，非负 |
| deal_price | decimal(12,2) | 可空，非负 |
| remark | text | 可空 |
| created_by, updated_by | uuid | FK users |
| created_at, updated_at | datetime(3) | NOT NULL |

索引：`(type, status)`、`server`、`school`、`level`、`character_name`、`account_no`。字段面向未来商品扩展，MVP 暂不建类型扩展表。

#### `product_images`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| product_id | uuid | FK products, ON DELETE CASCADE |
| object_key | varchar(500) | NOT NULL，COS 对象键 |
| original_name | varchar(255) | 原始文件名 |
| mime_type | varchar(100) | 仅允许 JPEG/PNG/WebP |
| size_bytes | int | 正数且不超过上传限制（10 MiB 上限下 int 充裕） |
| sort_order | integer | NOT NULL |
| is_cover | boolean | NOT NULL DEFAULT false |
| created_at | datetime(3) | NOT NULL |

索引：`(product_id, sort_order)`。同商品封面唯一由事务内更新保证。

#### `lead_status_logs`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| lead_id | uuid | FK leads, NOT NULL |
| from_status | varchar(30) | 可空（空表示线索创建） |
| to_status | varchar(30) | NOT NULL |
| created_by | uuid | FK users |
| created_at | datetime(3) | NOT NULL |

索引：`(lead_id, created_at DESC)`。线索创建与每次状态流转在事务内写入；线索详情「日志」将状态变更与跟进记录按时间合并展示。

#### `lead_products`

| 字段 | 类型 | 约束/说明 |
|---|---|---|
| id | uuid | PK |
| lead_id | uuid | FK leads, NOT NULL |
| product_id | uuid | FK products, NOT NULL |
| status | varchar(30) | RECOMMENDED / INTERESTED / NOT_INTERESTED / NEGOTIATING / DEALT |
| feedback | text | 可空 |
| created_by | uuid | FK users |
| created_at, updated_at | datetime(3) | NOT NULL |

唯一约束：`(lead_id, product_id)`。索引：`(lead_id, status)`、`product_id`。

删除策略：业务对象使用软删除字段 `deleted_at`，防止误删造成业务历史断链；商品图片删除时先删 COS 对象再删元数据，删除失败时保留记录并允许重试。用户通过停用保留审计关联。

### 4.3 状态机设计

购买线索：NEW → DISCUSSING → RECOMMENDING → NEGOTIATING → WON；未成交可转 PAUSED 或 LOST。售卖线索：NEW → COLLECTING_INFO → DISCUSSING → ACQUIRED；可转 PAUSED 或 LOST。关闭状态可重新打开为对应业务阶段。

商品：PENDING → FOR_SALE → RESERVED → SOLD；FOR_SALE 或 RESERVED 可转 OFF_SHELF；OFF_SHELF 可重新上架。成交后关联购买线索商品状态为 DEALT。状态变更通过服务层集中校验并写 `updated_at`。

## 5. 系统交互设计

架构采用 Next.js App Router 单体服务。页面通过同源 REST API 调用服务端模块。Prisma 负责 MySQL 访问。商品图片存储于腾讯云 COS 私有桶：服务端签发预签名上传 URL，前端直传 COS 后提交对象键保存元数据；读取时由服务端按需生成带过期时间的预签名访问 URL（参考 car 项目的 COS 实现）。认证使用服务端会话 Cookie（HttpOnly、Secure on HTTPS、SameSite=Lax），密码使用 Argon2id。

界面基于 Ant Design 5，整体主题为梦幻西游国风视觉：通过 ConfigProvider 主题 token 定制国风配色（朱红、鎏金、宣纸米色一类基调）、圆角与字体，登录页和工作台做重点视觉定制，可直接使用梦幻西游相关图片素材（内部小规模使用）；导航与业务名词采用「客户/线索/商品」等直述命名，不做游戏化命名。MVP 不做组件级深度换肤，避免维护成本失控。

### 功能点 1：认证和系统用户

- 涉及领域模块：认证与用户
- 原有接口改造概述：无
- 新增接口概述：登录、登出、当前用户、用户列表/创建/修改/停用
- 核心实现逻辑：登录校验哈希密码并创建服务端会话；所有写操作校验 ACTIVE 用户。ADMIN 管理用户；OPERATOR 访问用户列表仅可读取自身简要资料，不能创建、修改和停用用户。业务数据对两个角色开放。

### 功能点 2：客户

- 涉及领域模块：客户
- 原有接口改造概述：无
- 新增接口概述：客户分页查询、详情、创建、更新、软删除
- 核心实现逻辑：列表支持姓名、手机号、微信号关键词；详情展示关联线索摘要。统一校验手机号等输入长度。

### 功能点 3：线索与跟进

- 涉及领域模块：线索与跟进
- 原有接口改造概述：无
- 新增接口概述：线索分页查询、详情、创建、更新、状态变更、追加跟进记录
- 核心实现逻辑：创建购买线索要求可选的购买意向文本；售卖线索忽略该字段。新增跟进与更新线索 `next_follow_up_at` 在同一事务提交。列表支持类型、状态、负责人、到期状态和客户关键词过滤。

### 功能点 4：商品与图片

- 涉及领域模块：商品与图片
- 原有接口改造概述：无
- 新增接口概述：商品查询、详情、创建、更新、状态变更、图片上传预签名/保存元数据/排序/设封面/删除
- 核心实现逻辑：商品基础信息和图片元数据分开保存。上传流程：服务端校验文件名扩展名（仅 JPEG/PNG/WebP）后签发预签名 PUT URL（绑定 Content-Type，有效期 30 分钟）；前端直传 COS 后提交对象键；服务端 HEAD 对象核对存在性、实际大小（不超过 `MAX_UPLOAD_BYTES`）和类型，通过后写入元数据。图片访问 URL 由服务端按需生成预签名 GET URL（默认 1 小时有效），签名过期后前端重新拉取。删除图片先删 COS 对象再删元数据，保证数据库与对象存储最终一致。

### 功能点 5：线索商品关联

- 涉及领域模块：线索、商品
- 原有接口改造概述：无
- 新增接口概述：售卖线索设置来源商品；购买线索添加/移除推荐商品、更新推荐状态和反馈
- 核心实现逻辑：售卖来源采用 Product.sourceLeadId 唯一关联；购买推荐通过 LeadProduct，校验线索类型、商品未删除并防止重复关联。

### 功能点 6：工作台

- 涉及领域模块：工作台、线索、商品
- 原有接口改造概述：无
- 新增接口概述：工作台汇总接口
- 核心实现逻辑：返回当前时区今日及逾期待跟进线索、近期更新线索、按状态统计的商品数量。暂不实现复杂图表和财务指标。

## 6. 本次需求对外接口汇总

统一前缀 `/api/v1`。列表分页使用 `page`（从 1 开始）与 `pageSize`（默认 20，最大 100）；成功返回 `{ "code": 0, "message": "success", "data": ... }`；错误包含稳定业务错误码，不返回堆栈。

### 1.1 登录

**接口路径**：`POST /api/v1/auth/login`  
**接口说明**：使用用户名和密码建立会话。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| username | string | 是 | 登录名 |
| password | string | 是 | 明文仅经 HTTPS/本机回环访问传输，不持久化 |

**返回值**：
```json
{"code":0,"message":"success","data":{"user":{"id":"uuid","username":"operator","displayName":"运营","role":"OPERATOR"}}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data.user | object | 当前登录用户摘要；会话通过 HttpOnly Cookie 设置 |

### 1.2 客户列表

**接口路径**：`GET /api/v1/customers`  
**接口说明**：分页搜索客户。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| q | string | 否 | 姓名、手机号、微信号关键词 |
| page | integer | 否 | 页码 |
| pageSize | integer | 否 | 每页数量，最大 100 |

**返回值**：
```json
{"code":0,"message":"success","data":{"items":[{"id":"uuid","name":"客户A","phone":null,"wechat":"wxid","leadCount":2}],"page":1,"pageSize":20,"total":1}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data.items | array | 客户摘要 |
| data.total | integer | 总数 |

### 1.3 创建线索

**接口路径**：`POST /api/v1/leads`  
**接口说明**：为客户建立购买或售卖线索。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| customerId | uuid | 是 | 客户 ID |
| type | string | 是 | PURCHASE 或 SALE |
| title | string | 是 | 线索标题 |
| purchaseIntention | string | 否 | 购买需求自由文本 |
| status | string | 是 | 对应类型允许的初始状态 |
| ownerId | uuid | 否 | 负责人 |

**返回值**：
```json
{"code":0,"message":"success","data":{"id":"uuid","customerId":"uuid","type":"PURCHASE","title":"购买175级化生寺","status":"NEW"}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data | object | 新建线索摘要 |

### 1.4 追加跟进

**接口路径**：`POST /api/v1/leads/{leadId}/follow-ups`  
**接口说明**：在线索下追加一次沟通，并更新下次跟进时间。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| contactType | string | 是 | WECHAT/PHONE/PLATFORM/OFFLINE/OTHER |
| content | string | 是 | 沟通内容 |
| customerFeedback | string | 否 | 客户反馈 |
| nextFollowUpAt | datetime | 否 | 下次跟进时间，可清空 |

**返回值**：
```json
{"code":0,"message":"success","data":{"id":"uuid","leadId":"uuid","createdAt":"2026-12-12T08:00:00Z"}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data | object | 跟进记录摘要 |

### 1.5 商品列表

**接口路径**：`GET /api/v1/products`  
**接口说明**：筛选和分页查询商品。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| q | string | 否 | 商品名、角色名、账号编号 |
| server | string | 否 | 服务器 |
| school | string | 否 | 门派 |
| status | string | 否 | 商品状态 |
| page, pageSize | integer | 否 | 分页参数 |

**返回值**：
```json
{"code":0,"message":"success","data":{"items":[{"id":"uuid","name":"175级化生寺","type":"GAME_ACCOUNT","server":"紫禁城","school":"化生寺","level":175,"coverImageUrl":"https://mengu-1251481375.cos.ap-beijing.myqcloud.com/163crm/xxx.jpg?sign=..."}],"page":1,"pageSize":20,"total":1}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data.items | array | 商品摘要及封面（封面为预签名 URL，1 小时有效） |

### 1.6 签发商品图片上传 URL

**接口路径**：`POST /api/v1/products/{productId}/images/upload-url`  
**接口说明**：为一张商品图片签发腾讯云 COS 预签名上传 URL，前端使用返回的 `uploadUrl` 以 PUT 直传 COS，文件不经过应用服务器。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| fileName | string | 是 | 原始文件名，用于校验扩展名和生成对象键 |
| contentType | string | 是 | image/jpeg、image/png 或 image/webp，须与直传请求的 Content-Type 一致 |

**返回值**：
```json
{"code":0,"message":"success","data":{"objectKey":"163crm/1760000000_123456.jpg","uploadUrl":"https://mengu-1251481375.cos.ap-beijing.myqcloud.com/163crm/xxx.jpg?sign=...","expireAt":"2026-12-12T08:30:00Z"}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data.objectKey | string | 服务端生成的对象键（前缀 + 时间戳 + 随机数 + 扩展名） |
| data.uploadUrl | string | 预签名 PUT URL，有效期 30 分钟 |

### 1.7 保存商品图片

**接口路径**：`POST /api/v1/products/{productId}/images`  
**接口说明**：直传成功后保存图片元数据并关联商品。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| objectKey | string | 是 | 直传使用的对象键 |
| sortOrder | integer | 否 | 默认追加到末尾 |

**返回值**：
```json
{"code":0,"message":"success","data":{"id":"uuid","productId":"uuid","url":"https://mengu-1251481375.cos.ap-beijing.myqcloud.com/163crm/xxx.jpg?sign=...","sortOrder":0,"isCover":true}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data | object | 图片元数据；首张图片自动设为封面；`url` 为预签名 GET URL，1 小时有效 |

### 1.8 工作台汇总

**接口路径**：`GET /api/v1/dashboard`  
**接口说明**：获取待跟进、近期线索和商品状态统计。

**请求参数**：
| 参数名 | 类型 | 必填 | 说明 |
|---|---|---|---|
| date | date | 否 | 查询日期，默认用户本地今天 |

**返回值**：
```json
{"code":0,"message":"success","data":{"followUps":{"overdue":0,"today":0},"recentLeads":[],"productCounts":{"FOR_SALE":0,"RESERVED":0,"SOLD":0}}}
```

**返回值说明**：
| 字段 | 类型 | 说明 |
|---|---|---|
| data.followUps | object | 到期和逾期跟进数量 |
| data.recentLeads | array | 最近更新线索摘要 |
| data.productCounts | object | 商品状态计数 |

其余客户、线索、商品、用户、图片操作采用对应资源的 REST CRUD、状态子资源和排序/封面子资源，字段校验和返回 envelope 遵循以上约定。

## 7. 依赖外部接口汇总

依赖腾讯云 COS 对象存储（存储桶与 erp/car 项目共用 `mengu-1251481375`，对象键以 `COS_BASE_PATH` 前缀隔离）：预签名上传（PUT）、预签名访问（GET）、HEAD 对象核对、删除对象。凭证使用腾讯云子账号密钥，仅存于服务端环境变量，不下发前端。浏览器直传要求存储桶配置 CORS 规则（允许应用来源的 PUT/GET 与 Content-Type 头）；本地开发可通过 Vite 代理转发 COS 域名（参考 vue-car-amin 的 `VITE_PROXY` 方案）。容器运行时依赖 MySQL 服务。

## 8. 对外消息设计

无异步消息。本地 MVP 由请求内事务完成业务更新。

## 9. ETCD 配置设计

不使用 ETCD。配置由环境变量和 `.env` 提供。

| 配置项 | 默认值 | 说明 |
|---|---|---|
| DATABASE_URL | Compose 内部 MySQL URL | 数据库连接（mysql://） |
| SESSION_SECRET | 部署时生成 | 会话签名密钥，禁止提交 |
| COS_SECRET_ID | 无默认值 | 腾讯云子账号 SecretId，必须设置 |
| COS_SECRET_KEY | 无默认值 | 腾讯云子账号 SecretKey，必须设置、禁止提交 |
| COS_REGION | ap-beijing | 存储桶地域 |
| COS_BUCKET_NAME | mengu-1251481375 | 存储桶名称，与 erp/car 项目共用 |
| COS_BUCKET_URL | https://mengu-1251481375.cos.ap-beijing.myqcloud.com | 存储桶访问域名 |
| COS_BASE_PATH | 163crm/ | 对象键统一前缀，共用桶内与其他项目隔离 |
| MAX_UPLOAD_BYTES | 10485760 | 单图最大 10 MiB |
| INITIAL_ADMIN_USERNAME | admin | 首次启动管理员用户名 |
| INITIAL_ADMIN_PASSWORD | 无默认值 | 首次启动必须显式设置，初始化后不再重置 |

## 10. 期初方案

无历史业务数据迁移。首次启动数据库迁移并创建管理员。初始密码经 Argon2id 哈希写入，初始化完成后不保留明文。数据库使用命名 volume，商品图片持久化由腾讯云 COS 保障，不再使用本地图片卷。启动时校验 COS 配置完整性，缺失时图片相关接口返回明确配置错误。应用重启和容器重建不清理数据。

## 11. 数据监控

本地单机版提供健康检查端点、结构化应用日志和 Docker 容器状态，不集成外部告警平台。监控数据库连接、COS 上传失败率和 5xx 请求。

| 监控项 | 指标 | 处理阈值 |
|---|---|---|
| 应用健康 | `/api/health` | 连续 3 次失败判定不可用 |
| 数据库 | readiness 查询 | 连接失败时健康检查失败 |
| 图片存储 | COS 上传/删除失败率 | 失败时记录对象键和错误详情 |
| API 错误 | 5xx 计数 | 记录请求 ID 和错误详情 |

## 12. 灰度方案

仅本地 Docker 部署，不做线上流量灰度。升级前备份 MySQL 数据卷；商品图片持久性由腾讯云 COS 保障，不做本地图片备份。应用镜像通过固定 tag 更新；数据库迁移采用向前兼容的增量迁移。回滚应用镜像时保留数据卷；不可逆 schema 变更需先提供备份恢复步骤。

## 13. 任务拆分

开发任务按依赖顺序整理于[任务清单](task-list.md)，覆盖项目骨架、数据模型、认证权限、客户、线索跟进、商品图片、工作台、容器部署和验收。

## 14. 设计确认状态

【待确认】

## 15. 变更记录

| 版本 | 变更日期 | 修改人 | 变更内容 |
|---|---|---|---|
| V1.0 | 2026-12-12 | Codex | 根据已确认 MVP 范围形成初始技术设计 |
| V1.1 | 2026-12-12 | Claude | 数据库由 PostgreSQL 调整为 MySQL 8；商品图片存储由本地卷调整为腾讯云 COS 预签名直传（方案参考 car 项目） |
| V1.2 | 2026-12-12 | Claude | 确认图片方案：预签名直传；存储桶与 erp/car 共用 mengu-1251481375，以 COS_BASE_PATH=163crm/ 前缀隔离，落实配置默认值 |
| V1.3 | 2026-12-13 | Claude | 新增 lead_status_logs 状态流转日志表；线索详情改版为展示/功能隔离四段式（信息/相关商品/跟进记录/日志）；线索创建支持携带 next_follow_up_at |
| V1.4 | 2026-12-13 | Claude | 多空间（团队）架构：主库（users/spaces/space_members，全局账号+成员关系）+ 每空间独立业务库 space_<slug>（7 张业务表不加租户字段）；会话 Cookie 携带空间，业务守卫按空间解析连接与成员资格；COS 对象键按空间前缀隔离；/spaces 选择与切换、空间与成员管理页；建空间=建库+内嵌建表 SQL（幂等）。**破坏性变更：升级需重建数据卷** |
