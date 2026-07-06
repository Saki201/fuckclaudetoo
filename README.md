# fuckclaudetoo

一个基于 Tauri + React + Rust 的 Windows 桌面环境诊断助手，用于扫描本机环境中的时区、语言、区域、浏览器、设备、WebView、UA、Emoji 和字体线索，并给出影响等级、原因、证据和建议。

项目定位是本机环境一致性诊断和用户可审计的系统设置辅助。当前版本只读取和展示信息，不静默修改系统、浏览器或字体。

## 当前能力

### 一键环境扫描

- 扫描 Windows 系统时区和 UTC 偏移。
- 扫描 Windows 语言、区域格式和地理区域信息。
- 扫描默认浏览器关联。
- 扫描设备厂商、型号、主板和 BIOS 信息。
- 扫描 WebView 内部 UA、语言列表、Intl locale、Intl 时区。
- 通过 Canvas 探测 Emoji 渲染差异。
- 扫描 Windows 字体注册表和用户字体目录。

### 结果展示

- 按 `总览 / 系统 / WebView / 字体` 分页展示结果。
- 对每个检测项展示影响等级：`高影响 / 中影响 / 低影响 / 提示`。
- 展示当前值、命中原因、建议操作和证据。
- 总览页优先展示高影响和中影响项目。
- 支持重新检测。

### 字体清单

- 自动扫描系统字体和用户字体。
- 标记命中的区域字体、厂商字体。
- 展示字体路径和可能来源。
- 支持打开字体文件位置。
- 支持复制字体清单。
- 不自动删除或禁用字体。

### 设置页入口

支持打开以下 Windows 设置页：

- 时区设置。
- 语言设置。
- 区域格式设置。
- 默认应用设置。
- 关于页面。
- 字体设置。

### UA 预设测试

`UA 预设测试` 只用于本应用内部诊断展示。它的作用是帮助对照不同 UA 字符串下的检测结果，不会修改真实浏览器、系统 WebView 配置或真实网络请求头。

当前内置预设：

- 实际 WebView UA。
- Chrome Windows US。
- Edge Windows US。
- Safari macOS US。

## 安全边界

当前版本明确不做：

- 不做代理配置。
- 不注入 Chrome、Edge、Firefox 或其他浏览器。
- 不修改真实浏览器 UA。
- 不静默修改浏览器 profile。
- 不自动删除字体。
- 不自动禁用字体。
- 不自动修改系统时区、语言或区域。
- 不做规避平台风控或封禁判定。

## 技术栈

- 桌面框架：Tauri 2。
- 前端：React 19 + Vite + TypeScript。
- 系统层：Rust + Tauri commands。
- Windows 信息读取：`winreg`。
- 测试：Vitest、Testing Library、Cargo test。
- 包管理器：pnpm。
- 目标平台：Windows 11。

## 开发环境

需要安装：

- Node.js。
- pnpm。
- Rust stable toolchain。
- Tauri 2 所需的 Windows 构建依赖。

安装依赖：

```powershell
pnpm install
```

启动前端开发服务器：

```powershell
pnpm dev
```

启动 Tauri 开发模式：

```powershell
pnpm tauri:dev
```

## 测试与构建

运行前端测试：

```powershell
pnpm test -- --run
```

运行前端构建：

```powershell
pnpm build
```

运行 Rust 测试：

```powershell
cd src-tauri
cargo test
```

打包桌面应用：

```powershell
pnpm tauri:build
```

构建产物位置：

- `src-tauri\target\release\fuckclaudetoo.exe`
- `src-tauri\target\release\bundle\msi\`
- `src-tauri\target\release\bundle\nsis\`

如果打包时报错无法覆盖 `fuckclaudetoo.exe`，通常是旧版程序仍在运行。关闭正在运行的应用后重新执行 `pnpm tauri:build`。

## 项目结构

```text
.
├── docs
│   └── DESIGN.md
├── src
│   ├── features
│   │   ├── environment
│   │   │   ├── EnvironmentDashboard.tsx
│   │   │   ├── types.ts
│   │   │   └── webEnvironment.ts
│   │   └── fonts
│   │       ├── FontInventoryPage.tsx
│   │       ├── fontListText.ts
│   │       └── types.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
└── src-tauri
    ├── src
    │   ├── font_inventory.rs
    │   ├── font_rules.rs
    │   ├── lib.rs
    │   ├── path_actions.rs
    │   └── system_environment.rs
    ├── Cargo.toml
    └── tauri.conf.json
```

## 主要模块

### `src/features/environment`

前端环境扫描和仪表盘：

- `EnvironmentDashboard.tsx`：主界面、分页、扫描动作、设置页入口。
- `webEnvironment.ts`：WebView 侧 UA、语言、Intl、Emoji 探针。
- `types.ts`：前端环境扫描类型。

### `src/features/fonts`

字体清单 UI 和文本导出：

- `FontInventoryPage.tsx`：字体扫描结果、筛选、打开位置、复制清单。
- `fontListText.ts`：生成可复制的字体清单文本。
- `types.ts`：字体扫描类型。

### `src-tauri/src`

Rust 系统层：

- `system_environment.rs`：系统环境读取、影响等级归类、设置页白名单。
- `font_inventory.rs`：字体注册表和用户字体目录枚举。
- `font_rules.rs`：字体命中规则和来源推断。
- `path_actions.rs`：打开字体文件位置。
- `lib.rs`：Tauri command 注册。

## 影响等级模型

当前版本使用本项目自定义的四档模型：

- `高影响`：强区域或语言信号，例如明确的中文语言、区域或中国时区。
- `中影响`：中等强度环境线索，例如 UTC+8 偏移、区域设备厂商等。
- `低影响`：弱线索，例如默认浏览器、UA、Emoji 渲染差异。
- `提示`：未命中规则但仍可作为参考的信息。

该模型用于帮助用户理解环境一致性，不代表任何第三方平台的判定逻辑。

## 后续计划

- 报告导出：导出 JSON 或 HTML 检测报告。
- 浏览器语言设置说明页。
- 用户显式确认后的系统设置修改。
- 修改前快照保存。
- 快照还原。
- 更细粒度的规则版本管理。
- 多浏览器 profile 只读检测。

## 开发约束

- 检测规则为 clean-room 实现。
- 不复制、不导入、不调用其他项目源码、配置、资源或构建产物。
- 不引入浏览器注入、代理配置或静默系统修改能力。

## License

当前未声明开源许可证。公开发布前请根据项目目标补充 LICENSE 文件。
