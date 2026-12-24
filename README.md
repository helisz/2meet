# TwoMeet — 内部会议时间协调工具

轻量、克制的内部会议时间协调工具（React + TypeScript + HeroUI + TailwindCSS + i18next + Supabase）。采用暖色调极简设计，免邮箱注册，支持简体中文、繁体中文、英文三语切换，并可一键同步 Outlook 邀约。

## 核心特性

- **轻量鉴权（纯 PostgreSQL RPC，免部署 Edge Functions）**：用户名 + 4 位数字 PIN，`bcrypt` 哈希存储，连续输错 5 次锁定 1 分钟，会话有效期 7 天。
- **暖色调视觉体系**：参考 Claude 官网的暖羊皮纸底色与陶土橙强调色，头像色板提供同色系暖调与低饱和冷调组合，并支持自定义 Hex。
- **三语国际化（i18n）**：自动跟随浏览器语言并本地记忆，完整本地化日期、星期、`Past`、`No votes` 及所有表单校验提示。
- **低开销实时同步（Supabase 免费版友好）**：公开会议开启 `postgres_changes` 实时增量更新；私有会议采用手动刷新按钮 + 提醒横幅，零自动轮询消耗。
- **主持人管理 & 时间建议**：追加时段（禁选过去日期与重复时段）、单日/单时段/整场删除二次确认、建议留言与「采纳并添加为候选时段」。
- **GitHub Pages 就绪**：使用 `HashRouter` + 相对路径 `base: './'` + `.github/workflows/deploy.yml`。

## 快速部署步骤

### 1. 初始化 Supabase 数据库
1. 登录你的 Supabase Dashboard，打开 **SQL Editor**。
2. 新建查询，完整粘贴并执行 [`supabase/migrations/001_twomeet_schema.sql`](./supabase/migrations/001_twomeet_schema.sql)。
   - 该脚本会自动创建所有带 `twomeet_` 前缀的表（`twomeet_user`、`twomeet_session`、`twomeet_meeting`、`twomeet_slot`、`twomeet_vote`、`twomeet_suggestion`）、RLS 策略与全部 `SECURITY DEFINER` RPC。
   - 前端**无法直接读取** `twomeet_user` 的 `pin_hash` 或未授权的私有会议内容。

### 2. 本地运行
```bash
cp .env.example .env.local
# 编辑 .env.local，填入你的 VITE_SUPABASE_URL 与 VITE_SUPABASE_ANON_KEY

npm install
npm run dev
```

### 3. 部署到 GitHub Pages
1. 在 GitHub 仓库进入 **Settings → Secrets and variables → Actions**，添加以下 Repository Secrets：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. 进入 **Settings → Pages**，将 **Source** 设为 **GitHub Actions**。
3. 推送代码到 `main` 分支后，工作流 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 会自动构建并发布。
