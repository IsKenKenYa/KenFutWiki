# 更新日志 / Changelog

## v0.0.2 (2026-12-16)

### 中文说明

`v0.0.2` 是 KenFutWiki 首个正式版本，涵盖自定义 HTML 页面、文章与文档多风格展示、外部与微信文章导入、32 工具 MCP Server、多语言国际化、内容运营协作组件以及多项安全与性能加固。

#### 新增功能

- **自定义 HTML 页面（`raw_html`）**
  - 新增 `raw_html` 内容类型，支持在文章与文档中直接嵌入完整 HTML/CSS 页面，自动提取纯文本参与站内检索与 AI 问答索引。
  - 公开站采用沙箱 `iframe` 隔离渲染：默认禁止脚本执行（管理员可在站点设置按需开启）、使用离线 Shadow DOM 测量高度消除二层滚动条，支持按篇配置隐藏外层标题头、通栏全宽与上下边距（`compact` / `none` / `normal`）。
  - 管理端新增 CodeMirror 6 分屏代码编辑器与桌面/移动端实时预览，编辑区新增撤销与重做按钮，支持从正文多图中直接指定封面图。
- **文章与文档多风格展示**
  - 管理端新增独立「文章管理」页面，统一侧边栏四字导航文案，重构编辑页内容属性弹窗为清晰分组并提供分类下拉选择。
  - 公开站支持 4 种博客列表风格（图文卡片、杂志精选、紧凑列表、双列大图）、5 种博客正文风格（单栏极简、正文与目录大纲、宽幅封面头图、杂志双栏、窄栏阅读，支持单篇覆盖）、2 种文档阅读风格（经典 Wiki、现代文档）与 3 档内容区分度（强区分、均衡、融合统一），设置页提供线框示意图与实时预览。
  - 增强正文响应式视频渲染，编辑器支持直接上传并插入视频。
- **外部与微信文章导入**
  - 支持输入外部链接、微信公众号文章链接或 HTML 片段，并发转存防盗链图片至本地静态存储，清理冗余样式与干扰元素，支持输出 `markdown`、`html`、`raw_html` 三种格式。
- **MCP Server（32 个工具）**
  - 内置无状态流式 HTTP MCP Server（`/mcp`），覆盖知识库浏览与搜索、文档及 `raw_html` 读写、内容元数据局部更新（如 `raw_html_padding`、`channel`、`slug`、`tags`、`ctas`）、文章列表、目录创建、外部文章导入、非敏感站点视觉风格读写、回收站查看与草稿恢复、发布、评论审核、贡献审核与统计查询。
  - 按 API Token 权限分级控制，敏感安全开关（如 `allow_raw_html_scripts`）不向 MCP 开放；`update_site_style` 仅限 `full_control`，`list_trash` 需要写权限。
- **多语言与国际化（i18n）**
  - 支持内容语言字段、译本路由、语言切换与 AI 翻译，补全管理端与公开站中英双语界面。
- **内容运营与协作能力**
  - 新增文档回收站（支持恢复与彻底清除）、文档模板、版本发布内容对比、页面级「有帮助吗」投票、文档反馈（含截图上传与 IP 归属地）、Webhooks 事件推送与博客频道 RSS 2.0 订阅（`/rss.xml`）。
  - 公开站新增正文图片点击放大、全站 `Cmd/Ctrl+K` 快捷搜索与预计阅读时长显示。
- **模型配置与体验优化**
  - 重构模型配置体验，支持本地模型目录、凭证复用与自定义供应商。
  - 全站字体统一为 HarmonyOS Sans SC，支持对象存储分片按需加载，API 响应开启 gzip 压缩，收紧公开站页脚高度并统一视觉规范。

#### 安全与缺陷修复

- 合入上游 `v3.87.7` 上传安全加固与静态文件响应头修复；修复匿名上传伪装图片后缀的存储型 XSS。
- 问答流引用严格按 `visitable` 权限过滤，过滤异常时中止回答流；文件夹支持权限配置与批量设置。
- 外部文章导入对抓取与内联 HTML 统一施加 5MB 上限并防 SSRF；MCP 端点设置 `6M` 请求体上限，对 `import_article` 审计日志中的请求、响应与错误信息自动脱敏。
- MCP 内容元数据局部更新在单事务行锁内完成读取、合并与写入，站点风格采用 JSONB 原子局部更新，避免并发写覆盖；回收站恢复为草稿时同步移出最新公开清单并触发 `node.restored` webhook。
- 修复博客分类、标签与文章路由中中文编码参数的解码问题，以及 `raw_html` 无脚本测高容器内联样式覆盖作者行高导致的底部裁切问题。

#### 升级注意

- 升级到 `v0.0.2` 后，服务启动会自动执行新增数据库迁移（主迁移 `000039`–`000042` 与扩展迁移 `000005`–`000009`），升级前建议备份 PostgreSQL 数据。
- 本版本容器镜像将同时发布 `v0.0.2` 与 `latest` 标签。

---

### English Release Notes

`v0.0.2` is the first stable release of KenFutWiki, introducing custom HTML pages (`raw_html`), multi-style article and documentation layouts, external and WeChat article importing, a 32-tool MCP Server, full internationalization, content operations tooling, and security hardening.

#### Highlights & New Features

- **Custom HTML Pages (`raw_html`)**
  - Added the `raw_html` content type for embedding complete HTML/CSS pages inside articles and docs, with automatic plain-text extraction for site search and AI Q&A indexing.
  - Public rendering uses a sandboxed `iframe` (scripts disabled by default, optionally enabled per site by admins), offscreen closed Shadow DOM height measurement without nested scrollbars, and per-page toggles for outer header visibility, full-width layout, and vertical spacing (`compact` / `none` / `normal`).
  - Admin console includes a CodeMirror 6 split-screen HTML editor with desktop/mobile live preview, editor undo/redo toolbar buttons, and cover image selection directly from body images.
- **Multi-Style Blog & Documentation Layouts**
  - Added a dedicated Articles management view, streamlined sidebar navigation labels, and reorganized content metadata settings with category autocomplete.
  - Added 4 blog list styles (`cards`, `editorial`, `list`, `masonry`), 5 blog detail styles (`clean`, `with_toc`, `hero`, `magazine`, `narrow`, with per-article overrides), 2 documentation reading styles (`classic`, `modern`), and 3 content distinction levels (`strong`, `balanced`, `unified`), complete with wireframe illustrations and live previews.
  - Enhanced responsive video rendering and added direct video upload/insertion in the editor.
- **External & WeChat Article Importer**
  - Import articles from external URLs, WeChat public account URLs, or pasted HTML snippets with concurrent remote image rehosting, style cleanup, and `markdown` / `html` / `raw_html` output formats.
- **MCP Server (32 Tools)**
  - Built-in stateless streamable HTTP MCP Server (`/mcp`) covering knowledge base browsing/search, document and `raw_html` authoring, partial content metadata updates (`raw_html_padding`, `channel`, `slug`, `tags`, `ctas`, etc.), article listing, folder creation, external article importing, non-sensitive site visual style configuration, recycle bin listing and draft restoration, publishing, comment/contribution moderation, and statistics.
  - Enforces role-based scopes (`update_site_style` requires `full_control`; `list_trash` requires write scope) and keeps security switches such as `allow_raw_html_scripts` outside MCP.
- **Internationalization (i18n)**
  - Added content language fields, translated routes, language switching, AI translation, and complete Chinese/English UI coverage across both admin and public sites.
- **Operations & Collaboration**
  - Added document recycle bin (restore/purge), document templates, release diff comparison, page helpfulness voting, document feedback with screenshot uploads and IP geolocation, Webhooks event delivery, and RSS 2.0 feed (`/rss.xml`).
  - Added image lightbox zoom, `Cmd/Ctrl+K` quick search, and estimated reading time on public pages.
- **Model Configuration & Performance**
  - Rebuilt model configuration with a local model catalog, credential reuse, and custom providers.
  - Switched site typography to HarmonyOS Sans SC with on-demand object-storage font subsetting, enabled gzip API compression, and tightened the public footer layout.

#### Security & Bug Fixes

- Merged upstream `v3.87.7` upload hardening and static response header fixes; fixed stored XSS via disguised image extensions in anonymous uploads.
- Enforced `visitable` permission filtering on AI Q&A citations (aborting the stream on filter error) and added folder-level permission configuration.
- Enforced a 5MB HTML limit and SSRF validation on external article imports, a `6M` body limit on `/mcp`, and full audit log redaction (request, response, and error messages) for `import_article`.
- Made MCP content metadata patching transactional under a row lock and site style updates atomic via PostgreSQL JSONB patching; `restore_from_trash` atomically restores drafts with `RETURNING id`, removes restored items from the latest published manifest until explicitly published, and dispatches `node.restored` webhooks.
- Fixed URL-encoded CJK category/tag/article route parameters and fixed bottom clipping caused by inline styles overriding author line-height inside the scriptless `raw_html` height-measurement container.

#### Upgrade Notes

- Starting `v0.0.2` automatically applies new database migrations (`000039`–`000042` and KenFut extensions `000005`–`000009`). Back up PostgreSQL before upgrading.
- Container images for this release are published with both `v0.0.2` and `latest` tags.

---

## 2026-11-04

这一版集中处理内容运营口径、默认品牌与多实例部署的可用性问题。

### 新增

- 内容漏斗区分文章浏览与文档浏览。文章漏斗只统计文章页面，文档浏览单独返回并单独展示，运营可以同时看到两类内容的浏览与访客数据。
- CTA 点击继承所属页面的表面类型，文档内的 CTA 不再计入文章点击与文章归因。
- 支持局域网独立部署：独立 Compose project、独立数据卷与网络，对象存储使用外部 S3，raglite 使用独立实例，可与同域名下的上游实例并存。

### 修复

- 文档详情页此前也会上报 `article_view`，导致文档流量稀释文章转化率；新增 `surface` 字段并在迁移中回填历史数据，文章漏斗不再混入文档流量。
- 公开站默认页脚、默认站点配置、默认图标与按钮、挂件版权、AI 回答声明、企业微信机器人回复不再带上游品牌。
- 新建站示例数据移除了上游教程、演示账号密码与明文 API Key，避免把可直接利用的凭据随新站公开。
- 新建站默认 `settings.title` 不再覆盖全局 SEO/OG fallback，新站标题保持 KenFutWiki。
- 全站 logo 统一替换为 KenFutWiki 正式 logo，包含 favicon、应用图标、后台/应用头图、登录页、页脚、默认站点图标与后端内嵌默认图标。

### 变更

- 会话标识统一为 `kfw` 前缀：`x-kfw-session-id`、`_kfw_auth_session`、`kfw_admin_token`、`kfw-selected-nav-id`。同域名下多站点共存时不再共享登录态。

### 升级注意

- 会话键名变化会使存量登录态失效，升级后需要重新登录一次。
- 需要执行迁移 `000004_event_surface`；历史文档视图按内容发布渠道回填。
- 如果修改过 admin 的请求客户端，请同步更新生成模板，避免会话键名回退。

### 已知限制

- 漏斗后两段（注册、首次生成成功）仍依赖产品侧回传事件，未回传时无法自动归因。
- raglite 仍需要独立实例，不能与上游实例共用同一个向量库。
- PG 集成测试需要提供 `KENFUT_TEST_DSN`，未配置时会跳过而不是失败。
