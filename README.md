# cfsm-theme-next

为 **[CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor/)** 打造的第三方现代监控主题，视觉设计与交互体验移植自 **[tonyliuzj/komari-next](https://github.com/tonyliuzj/komari-next)**（MIT License），数据层基于 React 19 + TypeScript + Vite 6 面向 CF-Server-Monitor 公开接口重新构建。

## 特性亮点

- **交互式全球节点地图**：基于 `d3-geo` + `topojson-client`（`world-countries-50m.json`），按国家/地区展示全在线 / 部分在线 / 全部离线状态，支持悬停预览与点击筛选节点。
- **高自由度主题定制**：6 套 OKLCH 配色方案（Default / Ocean / Sunset / Forest / Midnight / Rose）、5 种卡片布局（Classic / Modern / Minimal / Detailed / Compact）、4 种资源图样式（Circle / Progress / Bar / Minimal）、仪表盘实时网速计、背景图与磨砂玻璃透明度调节，支持一键保存至服务端 `POST /api/theme_options`。
- **卡片 / 表格双视图 & 双排质量柱**：卡片内双排 20 格延迟 + 丢包柱状图严格消费 `/api/servers` 返回的 2 小时窗口样本，绝不逐台请求历史。
- **剩余价值计算器**：内置多币种（CNY / USD / EUR / GBP）折算与筛选，按需拉取 Frankfurter 每日参考汇率。
- **严格保护 D1 额度**：
  - 仅使用 `/api/config`、`/api/servers`、`/api/server`、`/api/history/all`、`/api/ws`、`/api/theme_options`；
  - 零 `setInterval` REST 轮询，首页 WS 样本 1 秒节流合并更新，`batchUpdate` 增量合并不覆盖已有字段；
  - 监听 `document.visibilitychange` 后台断连、恢复可见时补一次 REST 再重连；遵守 `frontend_ws_timeout_minutes`；
  - 完整适配「公开/私有 × Turnstile 开/关」四种组合，管理入口统一跳转 `/admin#/admin`。

## 安装到 CF-Server-Monitor

### 方式一：后台自定义主题 URL（同源部署）

1. 将本仓库推送到你的 GitHub（仓库已内置 `.github/workflows/build.yml`，推送到 `main` / `master` 会自动构建并追加提交到 `dist` 分支，保留原 commit 说明）。
2. 在 GitHub 仓库的 **Settings → Actions → General → Workflow permissions** 开启 **Read and write permissions**（`contents: write`）。
3. 在 CF-Server-Monitor 管理后台 `/admin#/admin` → **外观设置 → 自定义主题 URL** 填入：
   ```text
   https://github.com/Sa3ura/cfsm-theme-next/tree/dist
   ```

### 方式二：GitHub Pages 纯静态跨域部署

1. 在 GitHub 仓库 **Settings → Pages** 中将托管分支设为 **`dist`**。
2. 在仓库 **Settings → Secrets and variables → Actions** 中配置 Secrets：
   - `API_BASE`：你的 Worker 地址（只填 origin，多站点用英文逗号分隔，如 `https://status.example.com`）
   - `TITLE`（选填）：静态站点标题
   - `BACKGROUND_IMAGE`（选填）：背景图 URL
   - `CSP_API` / `CSP_STATIC`（选填）：CSP 白名单
3. **重要**：在每个源站 Cloudflare Worker 的环境变量中添加 `CORS_ALLOWED_ORIGINS`（纯 origin、逗号分隔，不含尾部 `/`）：
   ```text
   https://localhost:5173,https://Sa3ura.github.io
   ```

## 本地开发与验证

```bash
npm install
npm run dev          # 本地开发（默认将 /api、/flags、/os-icons 代理至 https://localhost:8787）
npm run typecheck    # TypeScript 类型检查
npm test             # 合规与协议单元测试
npm run build        # 生产构建（产物仅含 dist/index.html 与 dist/assets/）
npm run validate:dist
```

## 开源致谢

- 后端平台：[huilang-me/CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor/)
- 原主题视觉与地图设计：[tonyliuzj/komari-next](https://github.com/tonyliuzj/komari-next)（MIT License）
