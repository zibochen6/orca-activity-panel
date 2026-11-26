# Codex Activity Panel

可装进正式 Orca 的侧栏插件。面板把本机 Codex Chat 最新一轮的工具调用按类型上色，显示运行、完成和失败状态，并提供可展开的分类计数。

## 安装与更新

需要 macOS 和 Orca 1.4.278 或更新版本。在 **设置 → 插件 → 添加插件 → 通过 Git URL** 填入：

```text
https://github.com/zibochen6/orca-activity-panel.git
```

审核权限后安装，在 Orca 的侧栏面板中打开 **Codex 活动**，选择会话。创建了新会话时，点面板的「刷新」。之后可在插件设置中检查 Git 来源的更新。

## 数据与权限

插件有一个本地 Node worker，调用 Orca 自带的 `agent list` 和 `agent read`。因此 Orca 会显示「完全访问」并请求授权。插件自身只读取本机 Codex 会话，用于识别最新一轮和显示工具名与状态。面板不会展示消息正文、命令参数或输出，也不会上传会话内容。

耗时是面板看到运行和终止状态之间的间隔。打开面板之前完成或在两次读取之间完成的调用通常没有耗时。计时记录保存在 worker 内存中。工具范围取 Orca CLI 返回的最新 100 条会话记录，主要包括读取、搜索和命令。CLI 未返回的工具调用无法展示。

## 开发

无需构建。修改代码后运行 `node --test activity.test.mjs` 和 `orca plugin validate . --json`，更新清单版本，提交并推送，再打 `vX.Y.Z` 标签。
