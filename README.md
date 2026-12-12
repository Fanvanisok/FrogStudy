# Firsti · 蛙在学习（Frog Study）

一款以“认真记录真实学习时光”为核心的学习计时、记录、统计与日程管理工具。支持 Windows 独立安装、浏览器 PWA、本地离线数据和 Supabase 云端模式。

![蛙在学习 Logo](./public/brand/frog-study-logo.png)

## 直接下载安装

无需安装 Node.js，适合普通 Windows 用户：

**[下载 Windows 全新安装包 V1.0](./downloads/蛙在学习_全新安装包_V1.0.zip)**

1. 下载并完整解压压缩包。
2. 双击 `安装并启动蛙在学习.cmd`。
3. 安装程序会自动建立桌面快捷方式并打开应用。
4. 以后直接双击桌面的“蛙在学习”即可。

安装包不会包含开发者电脑上的课程、学习记录、日程、账户或浏览器数据。每台电脑首次安装都是一套全新的空白数据。

## 它能做什么

### 专注计时

- 选择课程后开始、暂停、继续或结束学习。
- 使用真实时间戳计算时长，刷新、切后台和电脑休眠后仍能恢复。
- 支持重置并删除误操作产生的本次实际记录。
- 3D 青蛙会根据待机、专注、暂停、完成四种状态切换表情。

### 真实学习记录

- 显示完整开始日期、开始时间、结束时间和精确持续时长。
- 保存每一段有效计时区间。
- 支持学习备注编辑和二次确认删除。
- 首页实时汇总今天的真实学习时长、次数和各课程投入。

### 学习统计

- 支持日、周、月统计。
- 显示总学习时长、学习次数和最专注课程。
- 提供周趋势图、课程占比图和最近12周学习热力图。
- 跨午夜学习区间按设备本地自然日拆分。

### 学习与生活日历

- 月历查看每天学习的科目和时长。
- 日程类型支持学习、工作、考试、生活和其他。
- 可设置日期、开始时间、结束时间、备注及颜色标签。
- 首页同步显示今日待办和明日待办。

### 课程管理

- 新增、改名、归档和恢复课程。
- 归档不会删除历史数据。
- 支持永久删除归档课程；确认后会同步删除该课程的学习记录和计时区间。

### 外观与可读性

- 电脑端左侧导航，手机端底部导航。
- 适配较大字号与中文阅读。
- 中文使用猫啃珠圆体，英文和数字使用 Cute Aurora。
- 提供透明3D青蛙桌面图标和可安装 PWA 图标。

## 数据与隐私

### Windows 独立安装包

- 数据保存在当前电脑的 `%LOCALAPPDATA%\FrogStudy\UserData`。
- 不同电脑、不同 Windows 用户之间的数据相互独立。
- 安装包内没有预置个人数据。
- 删除该目录会永久清除该电脑上的全部本地数据。

### 本地开发模式

未配置 Supabase 时，数据保存在浏览器本地存储中，适合个人使用和功能预览。

### Supabase 云端模式

配置 Supabase 后，可使用邮箱认证、RLS 用户隔离、云端记录、数据库 RPC、离线队列和 Realtime 更新。

## 开发运行

要求：Node.js 24 或兼容的现代 LTS 版本。

```bash
npm install
copy .env.example .env.local
npm run dev
```

生产构建与完整检查：

```bash
npm run check
```

该命令依次执行 TypeScript/Vue 构建、自动测试和依赖安全审计。

## Supabase 配置

在 `.env.local` 中填写：

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

然后在 Supabase SQL Editor 中按文件名顺序执行：

1. `202612110001_initial_schema.sql`
2. `202612110002_offline_sync.sql`
3. `202612110003_delete_session.sql`
4. `202612110004_calendar_plans.sql`
5. `202612110005_calendar_categories.sql`
6. `202612110006_permanent_course_delete.sql`

迁移文件位于 [`supabase/migrations`](./supabase/migrations)。请勿把 Service Role Key 放入前端或任何 `VITE_` 环境变量。

## 技术栈

- Vue 3、TypeScript、Vite、Vue Router、Pinia
- Supabase Auth、PostgreSQL、RLS、Realtime
- IndexedDB、Service Worker、Vite PWA / Workbox
- Vitest
- Windows 独立启动器（无需 Node.js）

## 项目结构

```text
downloads              Windows 全新安装包
docs                   产品文档、测试报告与原始设计资料
public/brand            Logo
public/fonts            中英文字体
public/icons            桌面与 PWA 图标
public/mascot/3d        四种 3D 青蛙状态图
scripts                 Windows 桌面启动与快捷方式脚本
src                     Vue 应用源码
supabase/migrations     数据库结构、RLS 与 RPC
tests                   自动测试
```

## 部署

### Vercel

- Build Command：`npm run build`
- Output Directory：`dist`
- 配置 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY`

### Netlify

- Build Command：`npm run build`
- Publish Directory：`dist`
- 配置相同环境变量

## 当前说明

- 仓库不包含任何真实用户数据或环境密钥。
- Windows EXE 为本地构建版本，未使用商业代码签名，系统可能显示“未知发布者”。
- 字体和品牌素材请遵循其各自的授权范围使用。

