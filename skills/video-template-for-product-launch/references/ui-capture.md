# 从运行中的产品采集 UI

已提供可靠截图或录屏时可以直接使用。代码库可运行时，先按产品自身的启动方式开一个本地演示实例，固定浏览器窗口、主题和样例数据。特别快的加载态可以在演示环境使用稳定的 fixture，最终确认态应与实际产品一致。

生成工程里的 `tools/capture-ui.mjs` 可以按顺序操作一个浏览器会话，输出本地 PNG。它从工程中加载 Playwright，或从环境变量 `LAUNCH_PLAYWRIGHT_ROOT` 指定的已装 Playwright 的项目加载。全新项目可执行 `npm install --no-save playwright` 和 `npx playwright install chromium`。已有 Chromium 可通过 `LAUNCH_CHROMIUM` 指向可执行文件。

在工程根部建立 `capture.json`，下面用虚构工单产品举例。替换 URL、控件原文和状态断言后运行 `node tools/capture-ui.mjs capture.json`。

```json
{
  "url": "http://localhost:3000",
  "viewport": {"width": 1600, "height": 900},
  "states": [
    {"file": "assets/ui/before.png", "actions": [{"type":"wait", "role":"button", "name":"Assign to me"}]},
    {"file": "assets/ui/after.png", "actions": [
      {"type":"click", "role":"button", "name":"Assign to me"},
      {"type":"wait", "text":"Assigned to you"}
    ]}
  ]
}
```

控件按 `role` 与 `name`、`label`、`text` 或 `selector` 定位。`fill` 与 `select` 接受 `value`。只想截取面板时，在该状态添加 `"crop":{"selector":".ticket-panel"}`。截图需要共用坐标系才能衔接同一光标；裁切方式发生变化时重新标定点击位置。捕获真实操作只产生画面，配音与音效在主时间线上编排。
