# pot-MD

> 支持Markdown输出的pot

基于 [pot-app/pot-desktop](https://github.com/pot-app/pot-desktop) (v3.0.7) 的二次开发版本，在原版基础上增加了翻译结果 Markdown 渲染、LaTeX 公式显示、服务级自动翻译开关等功能。

> **版本号命名方式**：自 `1.0.0` 起，本项目使用**与上游脱钩的独立语义化版本线**
> （`主版本.次版本.修订号`，如 `1.0.1`、`1.1.0`），不再沿用上游 `3.0.7` 前缀，
> 也不再使用 `-MD.x` 后缀。历史版本 `3.0.7-MD.4` ~ `3.0.7-MD.8` 保持原样可下载。

## 鸣谢

本项目基于 [pot](https://github.com/pot-app/pot-desktop)（派了个萌的翻译器）二次开发，感谢原作者 [pot-app](https://github.com/pot-app) 及所有贡献者的出色工作。

原项目采用 GPL-3.0 许可证，本项目继承同一许可证。

## 修改内容

较原版 pot 3.0.7 的修改如下：

| 序号 | 修改内容 |
|:---:|---|
| 1 | 翻译结果 Markdown 渲染（核心功能）。翻译结果以 Markdown 格式渲染，支持标题、列表、代码块、表格等；数学公式通过 KaTeX 渲染，行内公式 `$...$`，块级公式 `$$...$$`。提供全局开关、启发式自动检测、单卡片手动切换三层控制。 |
| 2 | 为适配 Markdown 渲染功能，将默认提示词替换，要求对于专业术语后用括号标注原文、输出结果用 Markdown 格式。涉及 OpenAI、Ollama、Gemini、ChatGLM 共 6 处默认 system prompt。 |
| 3 | 新增服务级「自动翻译」开关。在服务设置列表中，每个翻译服务实例旁新增一个开关（琥珀色电源图标），控制该服务是否在翻译窗口弹出时自动调用翻译。关闭后服务卡片仍显示，需手动点击「点击翻译」按钮触发。原有的显示开关保持不变。 |
| 4 | 修改应用名为 pot-MD 和版本号（1.5.1），使与原版区分。 |
| 5 | **划词弹窗（Selection Popup）**：选中文本后弹出小巧翻译卡片。首次启动自动写入默认快捷键（划词翻译 Alt+A / 输入翻译 Alt+D / 文字识别 Alt+Q / 截图 Alt+S）；弹窗采用 CSS 大圆角 + 磨砂模糊 + 白色描边卡片形态（无黑边）；鼠标离弹窗越近越清晰、越远离越透明，超出阈值自动隐藏；弹窗「翻译」按钮模拟用户绑定快捷键，与手动按快捷键完全等价。 |
| 6 | **关于页与更新指向本仓库**：GitHub / 问题反馈分别指向 pot-MD 仓库与其 Issues 页面，不再指向上游；官网按钮改名为「pot 原版官网」（链接不变）；移除社区交流入口。检查更新（含启动自动检查）改为读取 pot-MD 仓库的最新发布版本。 |
| 7 | **划词弹窗名单支持应用选择**：黑白名单可直接从应用列表挑选，或用「浏览 exe 文件」打开文件管理器选择可执行文件（支持多选）；手动输入与「添加当前应用」保留。 |
| 8 | **AI 问答**：新增独立问答窗口（默认 `Alt+W`）。输入问题回车即发，回答默认按 Markdown 渲染并可一键复制。核心思路是**复用翻译服务、但不带翻译提示词**——沿用已配置服务的接口地址、模型、密钥与请求参数，只把那层「翻译成某语言」的系统提示词去掉，问题原样交给模型；因此无需单独配置一套 API。仅支持对话类服务（OpenAI / Ollama / ChatGLM / GeminiPro），词典类服务会从列表中排除。可在「设置 → AI 问答」指定用哪个实例回答，留空则自动取列表首个对话类服务。**每次打开建立新的对话页**，旧对话进入历史记录，可从顶栏「历史对话」随时切回；窗口位置也会记住。 |

## 更新日志
| 版本号 | 更新内容 |
|---|---|
| 1.5.1 | **侧边栏三段式重排与场景分组**：按「核心功能 / 交互与触发 / 服务与数据」分组，顶部搜索与底部「常规设置 / 关于应用 / 检查更新」固定常驻，选中项高对比底块高亮。**全弹窗 4px 间距网格与亲密性精修**：统一主界面、翻译、AI 问答、文字识别、更新与划词弹窗的可见边缘留白与层级。**Windows 托盘浮窗控制中心化重设计**：彻底修复透明透字问题，改用实心分组卡片与 2×2 快捷磁贴布局 |
| 1.5.0 | **Apple HIG（Liquid Glass）全界面视觉升级**：主设置界面、翻译、AI 问答、文字识别、划词弹窗、检查更新与 Windows 托盘菜单全面统一为 Apple HIG 风格（双层 Liquid Glass + 纯实心分组卡片）。**四款应用图标实时随意切换**：默认切换为「浅色瓷感」，支持在常规设置中一键热切换「浅色瓷感 / 液态玻璃 / 通透分层 / 经典原版」（同步更新系统托盘、任务栏与全部窗口）。**交互与布局精修**：侧边栏新增设置搜索框，外观模式升级为分段控制器，服务列表改用「⚡ 自动 / 手动」语义胶囊并修复卡片高度溢出与划词弹窗偏移项折行问题 |
| 1.4.0 | **Google Material Design 3 全面重构**：翻译、AI 问答、文字识别、划词浮窗、设置主界面、更新弹窗与 Windows 自定义托盘菜单全面升级为 M3 设计体系。**Material You 主题色切换**：支持 6 套 M3 预设与自定义颜色实时派生亮/暗色板。**无级字号滑块（10–28px）**全界面同步缩放。**M3 托盘浮窗**新增 AI 问答、夜间模式、划词弹窗开关与自动复制分段胶囊。**历史记录同条翻译折叠**并纳入文字识别与截图翻译；**备份恢复全量设置即时同步**；**检查更新新增 `releases.atom` 防 403 限流双通道** |
| 1.3.1 | **「问 AI」选区优先**：翻译与文字识别弹窗选中文本后点「问 AI」优先带入选区内容，未选中则保留原逻辑带入原文。**AI 问答暂停生成**：输出中支持一键停止生成并中止底层流式请求。**AI 问答记忆位置与大小**：退出前同步保存窗口坐标与尺寸，下次打开精准还原。**文字识别窗口 UI 重置并加入「问 AI」按钮**；**全面调大弹窗字号**提升阅读体验 |
| 1.3.0 | **翻译弹窗一键「问 AI」**：翻译窗口顶栏新增「问 AI」按钮，点击直接调出 AI 问答弹窗，并自动预填当前原文至输入框方便追问。**弹窗页面全面美化与样式统一**：升级亮/暗色主题色板，统一翻译与 AI 问答弹窗的顶栏、卡片、输入区、工具栏与滚动条规范；AI 问答新增空状态引导并优化历史浮层与消息气泡；划词小弹窗同步适配深色主题 |
| 1.2.0 | **多会话与历史记录**：每次打开问答窗口新建一个对话页，旧对话自动进入历史；顶栏「历史对话」可查看并随时切回最近 30 个会话，支持单条删除，「新对话」可不关窗口另起一页；每个会话独立保留上下文。**默认 Markdown 渲染**：回答不再依赖内容检测，一律按 Markdown 渲染，顶栏按钮可临时切纯文本。旧版单会话数据自动迁移 |
| 1.1.0 | 新增 **AI 问答窗口**（默认 `Alt+W`）：复用翻译服务实例但**不发送翻译提示词**，问题直接交给模型；回答以 Markdown 渲染、支持复制；仅支持 OpenAI / Ollama / ChatGLM / GeminiPro 等对话类服务；**弹窗左上角可直接点击切换模型**（显示实例名与模型名，无需进设置）；也可在设置中指定回答所用实例，留空自动取首个对话类服务；**会话保留**（最近 10 轮作为上下文，关闭后重开继续追问）；**记住窗口位置**（拖到哪下次就在哪，显示器移除时自动回中） |
| 1.0.0 | 版本号重置为 1.0.0，不再沿用上游 3.0.7 前缀。新增划词弹窗黑白名单的**应用选择器**（读取当前拥有可见窗口的应用，按进程名去重并附带窗口标题，支持搜索与刷新；另有「浏览 exe 文件」按钮可直接打开文件管理器选择可执行文件，支持多选，手动输入仍保留）；关于页 GitHub / 问题反馈指向 pot-MD 仓库与 Issues（移除议题/邮件二级选项），官网改名「pot 原版官网」，删除社区交流；检查更新改为读取 pot-MD 仓库最新发布版本（展示当前/最新版本与更新说明，提供下载入口），停用依赖上游签名清单的内置更新器 |
| 3.0.7-MD.8 | 划词弹窗体验优化：按下要求光标为文本 I-beam 才判定划词，拖动文件（QQ 发文件）、截图选框、拖窗口不再被误拦截；弹窗支持基础不透明度（100% 时完全实底）、水平/垂直位置偏移、鼠标离开消失距离（像素）设置；松开鼠标弹窗立即出现 |
| 3.0.7-MD.7 | 文字识别（Recognize）输出页支持 Markdown 渲染：识别结果含 Markdown 语法时自动渲染为 Markdown（公式/代码块/表格/标题），底部工具栏可手动切换渲染/原文视图，识别页设置新增「渲染 Markdown 格式」开关 |
| 3.0.7-MD.6 | 公式格式兼容：AI 翻译结果中的 `\(...\)`（行内）与 `\[...\]`（块级）LaTeX 定界符自动标准化为 `$...$` / `$$...$$`，修复部分模型输出 `\(x^2\)` 时公式以字面文本显示的问题；代码块内容不误转换 |
| 3.0.7-MD.5 | 新增划词弹窗（Selection Popup）：选中文本后弹出小巧翻译卡片，支持翻译/复制；首次启动自动写入默认快捷键（划词翻译 Alt+A / 输入翻译 Alt+D / 文字识别 Alt+Q / 截图 Alt+S）；鼠标离弹窗越近越清晰、越远离越透明，超出阈值自动隐藏；弹窗采用 CSS 大圆角 + 磨砂模糊 + 白色描边卡片形态（无黑边，背景更实）；弹窗「翻译」按钮模拟用户绑定快捷键，与手动按快捷键完全等价；更新 README 下载区与 CHANGELOG |


## 下载安装

### 最新版本（1.5.1）

> 全面精修侧边栏场景分组与顶部/底部固定布局（含底部显眼检查更新入口），全界面与所有弹窗统一落实 4px 间距网格与亲密性原则；Windows 托盘浮窗重设计为 Apple 控制中心风格纯实心卡片 + 2×2 快捷磁贴，彻底消除透明透字问题。

- Windows 安装包: [`pot-MD_1.5.1_x64-setup.exe`](https://github.com/WalterMitty2005/pot-MD/releases/download/v1.5.1/pot-MD_1.5.1_x64-setup.exe)（NSIS 安装包）
- Windows MSI: [`pot-MD_1.5.1_x64_en-US.msi`](https://github.com/WalterMitty2005/pot-MD/releases/download/v1.5.1/pot-MD_1.5.1_x64_en-US.msi)（MSI 安装包）
- 绿色版: [`pot-MD_1.5.1_x64.exe`](https://github.com/WalterMitty2005/pot-MD/releases/download/v1.5.1/pot-MD_1.5.1_x64.exe)（免安装，直接运行）

### 历史版本（1.5.0 / 1.4.0 / 1.3.1 / 1.3.0 / 1.2.0 / 1.1.0 / 1.0.0 / 3.0.7-MD.8 ~ 3.0.7-MD.4）

- 前往 [GitHub Releases](https://github.com/WalterMitty2005/pot-MD/releases) 页面下载 1.5.0、1.4.0、1.3.1、1.3.0、1.2.0、1.1.0、1.0.0 以及 MD.8 / MD.7 / MD.6 / MD.5 / MD.4 版本（保持原有包不变）。

> 完整变更记录见 [CHANGELOG](./CHANGELOG)。

## 配套插件：AI 通用识别

[pot-app-recognize-plugin-ai-ocr](https://github.com/WalterMitty2005/pot-app-recognize-plugin-ai-ocr)
—— 配套的文字识别插件，基于 OpenAI 兼容协议调用任意视觉模型完成识别，识别结果可由本项目的 Markdown / 公式渲染直接展示。

- 支持 **文字识别 / 公式识别 / 图文混合** 三种模式；公式模式默认要求模型输出 LaTeX（行内 `$...$`、独立 `$$...$$`），正是本项目 Markdown 渲染所支持的格式。
- 可自由配置 API 端点、API Key、模型与自定义 Prompt，兼容 OpenAI、通义千问 VL、智谱 GLM-4V、DeepSeek-VL、硅基流动 SiliconFlow，以及 Ollama / LM Studio 等本地无鉴权服务。
- 安装：pot-MD 设置 → 插件 → 识别 → 安装插件，选择其 Releases 中的 `plugin.com.walternit.ai_ocr.potext`。

## 技术细节

### Markdown 渲染

- 新增 `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` + `rehype-highlight` 依赖
- 新增 `Markdown.jsx` 组件与 `Markdown.css` 样式（支持暗色主题）
- `looksLikeMarkdown()` 启发式函数自动检测翻译结果是否包含 Markdown 语法
- 复制 / TTS / 回译 / 历史记录均保留原始 Markdown 源文本

### 自动翻译开关

- 存储键: `service_auto_translate@<实例key>`，默认开启
- 开关位于 `ServiceItem` 行组件（每行独立挂载，避免 React Hook 闭包陷阱）
- 关闭后翻译窗口的 `TargetArea` 跳过自动 `translate()` 调用，显示「点击翻译」按钮

### 默认提示词

```
Perform translation on the input text. Generate natural, fluent sentences and avoid stiff robotic writing.
Follow all mandatory rules strictly:
Present the full translated content in Markdown format, retain original layout including paragraphs and lists.
Keep all mathematical symbols and special notations unchanged. Format all mathematical expressions with Markdown LaTeX: use $...$ for inline formulas and $$...$$ for display formulas. Never convert formulas into plain text.
Accurately translate professional terms. Attach the original source term in parentheses right after each translated professional term. Do not omit this requirement.
Do not add extra explanations, do not distort original meaning, and do not omit any content.
Self-check your output thoroughly. If any rule is violated, regenerate the result until all requirements are satisfied.
```
这里给出另一个参考提示词，可根据自身需要修改
```
Translate the input text and produce natural translation free of stiff robotic sentences.
You must comply with every rule below without exception:
1. The entire translated output MUST be valid Markdown. Do not output plain text. Retain original structure: paragraphs, item lists and hierarchical layout.
2. Preserve all mathematical symbols, operators and special notations. All mathematical expressions must use Markdown LaTeX format: inline formulas wrapped with $...$, independent display formulas wrapped with $$...$$. Never turn formulas into ordinary plain‑text fragments.
3. Strict prohibition: Do NOT use \( \) inline math syntax. Do NOT wrap raw LaTeX code inside ordinary round parentheses `( )`. All LaTeX commands (e.g. \bar, \omega, \neq, \overline) must reside inside $...$ or $$...$$ and cannot leak outside math delimiters. Use double dollar signs ($$) for display math instead of double backslashes (\\).
4. Translate specialized terms precisely.
    Definition of specialized terms: technical nouns, mathematical concepts, equation names, domain‑specific proper nouns, named theorems and operators.
    Mandatory operation: Place the original source‑language term in parentheses immediately after each translated professional term. DO NOT skip this step. Do not put source terms at the end of paragraph or document; attach right after the translated term within the same sentence.
5. Do not add redundant explanations, do not alter the original meaning, and do not delete any information.
6. Carefully self‑audit the final result. Check three key points: Markdown validity, LaTeX formula compliance, every specialized term has its original source term in‑line in parentheses. If any requirement fails, regenerate the whole translation completely until all specifications are met.
```
## 许可证

[GPL-3.0](./LICENSE)

## 原项目说明

原版 pot（pot-app/pot-desktop）：<https://github.com/pot-app/pot-desktop>
