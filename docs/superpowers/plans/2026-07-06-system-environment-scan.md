# System Environment Scan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在独立 Tauri 桌面助手中加入一键环境扫描，展示时区、语言、区域、浏览器、设备、WebView UA 和 Emoji 相关结果，并提供影响等级、原因、建议和设置页入口。

**Architecture:** Rust 侧只读取本机公开系统信息和注册表，不修改系统设置；React 侧读取 WebView 内部浏览器环境并与 Rust 扫描结果合并展示。字体扫描继续使用现有模块，统一“重新检测”会同时触发系统环境、WebView 环境和字体扫描。

**Tech Stack:** Tauri 2、React 19、TypeScript、Rust、winreg、Vitest、Cargo test。

---

### Task 1: Rust 系统环境检测

**Files:**
- Create: `src-tauri/src/system_environment.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] 写 Rust 单元测试覆盖时区、语言、区域、浏览器、设备规则的影响等级。
- [ ] 添加 `scan_system_environment` Tauri command，读取 Windows 时区、区域/语言、默认浏览器和设备注册表信息。
- [ ] 添加 `open_system_settings_page` Tauri command，只允许打开白名单 `ms-settings:` 页面。
- [ ] 在 `lib.rs` 注册新 command。
- [ ] 运行 `cargo test`。

### Task 2: WebView 环境检测

**Files:**
- Create: `src/features/environment/types.ts`
- Create: `src/features/environment/webEnvironment.ts`
- Create: `src/features/environment/webEnvironment.test.ts`

- [ ] 写 Vitest 单元测试覆盖 UA、语言、时区、Emoji 渲染探针的归类输出。
- [ ] 实现 `scanWebEnvironment()`，读取 `navigator.userAgent`、`navigator.language`、`navigator.languages`、`Intl.DateTimeFormat().resolvedOptions()`、`Date#getTimezoneOffset()` 和 canvas emoji 宽度。
- [ ] 暴露 `buildWebEnvironmentItems()`，返回统一环境项结构。
- [ ] 运行 `pnpm test -- --run src/features/environment/webEnvironment.test.ts`。

### Task 3: 统一仪表盘 UI

**Files:**
- Create: `src/features/environment/EnvironmentDashboard.tsx`
- Modify: `src/features/fonts/FontInventoryPage.tsx`
- Modify: `src/App.tsx`
- Modify: `src/styles.css`

- [ ] 写组件测试验证初始页展示一键检测入口和系统环境分组。
- [ ] 将字体页改为受控组件，允许外部传入扫描结果、加载状态和动作。
- [ ] 新增仪表盘组件，一键触发 Rust 系统扫描、WebView 扫描和字体扫描。
- [ ] 对每项展示状态、影响等级、原因、建议、证据和可打开的设置页。
- [ ] 为内部 UA 模拟测试提供只影响应用内部展示的预设 UA 输入，不修改真实浏览器。
- [ ] 运行 `pnpm test -- --run`。

### Task 4: 验证和文档

**Files:**
- Modify: `docs/DESIGN.md`

- [ ] 更新设计文档，记录第二批已覆盖能力和仍未自动修改系统设置的边界。
- [ ] 运行 `pnpm build`。
- [ ] 运行 `cargo test`。
- [ ] 运行 `pnpm tauri:build`。
