# 今天穿什么 · AI 天气穿搭平台

按《AI 天气穿搭平台实验操作文档》四个阶段实现的可运行版本：天气接口（wttr.in，免密钥）→ 一套 `modelConfigMap` 适配四家模型（OpenAI 兼容网关）→ SSE 流式输出 → Supabase 存历史。

## 快速开始

```bash
npm install
cp .env.example .env      # 不填也能跑：没密钥进示例模式，没 Supabase 就存内存
npm run dev               # http://localhost:3000
```

打开页面，城市填 `Zhengzhou`，点“生成穿搭”即可看到天气卡片与三套配案流式输出。

## 目录结构

```
index.html         落地页：hero、三步流程、为什么不用温度对照表、示例输出、FAQ
app.html           工具页：城市、场合/风格/体感、模型下拉框、流式结果区、历史
server.js          本地开发服务器，模拟 vercel dev 把 /api/* 转给 handler
vercel.json        cleanUrls + /app → /app.html 重写
api/weather.js     GET  /api/weather?city=Zhengzhou
api/outfit.js      POST /api/outfit  （SSE：weather → delta… → done）
api/history.js     GET  /api/history?limit=8
api/config.js      GET  /api/config   前端据此标注哪些模型已有密钥
lib/weather.js     wttr.in 请求 + 字段裁剪 + 中文天气描述映射
lib/llm.js         modelConfigMap + 统一流式调用 + 提示词组装
lib/store.js       Supabase 写入/读取，未配置时降级为内存
lib/demo.js        示例模式：无密钥时用本地规则生成样板（界面明确标注）
supabase.sql       建表 + 索引 + 调试期 RLS 策略
```

页面关系：`/` 是落地页，按钮跳到 `/app`（工具页）；两个页面共用同一套 `/api/*`。

## 四家模型配置

| 模型 | baseURL | 环境变量 |
|---|---|---|
| 豆包（火山方舟） | https://ark.cn-beijing.volces.com/api/v1 | `DOUBAO_API_KEY`、`DOUBAO_MODEL` |
| DeepSeek | https://api.deepseek.com/v1 | `DEEPSEEK_API_KEY`、`DEEPSEEK_MODEL` |
| 通义千问 | https://dashscope.aliyuncs.com/compatible-mode/v1 | `QWEN_API_KEY`、`QWEN_MODEL` |
| Kimi | https://api.moonshot.cn/v1 | `KIMI_API_KEY`、`KIMI_MODEL` |

`DOUBAO_MODEL` 要换成你自己在方舟控制台创建的推理接入点 ID 或模型 ID，其余三家用 `deepseek-chat`、`qwen-plus`、`moonshot-v1-8k` 即可。

## Supabase

1. 新建项目，进入 SQL 编辑器，粘贴 `supabase.sql` 执行。
2. `.env` 填 `SUPABASE_URL`、`SUPABASE_ANON_KEY`（Project Settings → API）。
3. 刷新页面，生成一次搭配，历史记录会出现在下方。

正式上线要收紧权限：上面的 `demo read / demo write` 是调试用的全放开策略，生产环境应改为按用户鉴权（接 Supabase Auth 后用 `auth.uid()` 限定行），或改成服务端用 service_role key 写、前端只读自己的记录。

## 部署到 Vercel

```bash
npm i -g vercel
vercel login          # 浏览器确认一次
vercel --prod         # 首部署会创建项目，产出 *.vercel.app 域名
```

在 Vercel 项目的 Settings → Environment Variables 填入与 `.env` 相同的键（`DOUBAO_API_KEY` 等），再 Deploy 一次使变量生效。`api/` 下的文件会自动成为 Serverless Function，`index.html` / `app.html` 作为静态页。

也可以用 GitHub 导入：把仓库推到 GitHub（`.env` 已被 `.gitignore` 排除），Vercel 里 Import 该仓库即可；之后每次 push 自动部署。

注意：Vercel 的部署 API `api.vercel.com` 在部分网络环境下会被拦（返回 503），部署需要在能正常访问它的机器上执行；这也是本机部署而不是云主机部署的原因。

## 已知边界

- wttr.in 对中文城市名不稳定，用拼音；仍失败就展开页面上的“手动填温度”，功能继续可测。
- wttr.in 的 `lang=zh` 在部分气象站仍返回英文描述，`lib/weather.js` 里做了一张常见天气现象映射表。
- 没有模型密钥时输出的是本地规则样板，界面会标“示例模式”，不要当成模型结果写进报告。
