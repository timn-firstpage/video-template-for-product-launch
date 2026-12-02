# 制作和交付

内置工程使用 HyperFrames 0.8.185、GSAP 3.13.0 和 FFmpeg。安装 Node.js 22 或以上、npm、FFmpeg 和 ffprobe。HyperFrames 首次运行需要可用的 Chromium；首次安装工具和浏览器可能需要联网。工程里的画面、音频和动画可以本地读取。

## 工程命令

从仓库根目录执行下列命令。已安装到 Codex 时，用安装位置下的 `scripts/launch.mjs` 执行相同的初始化。

```sh
node skills/video-template-for-product-launch/scripts/launch.mjs init my-launch
cd my-launch
npm install
npm run render
```

编辑时运行 `npm run prepare-film` 和 `npm run preview`。完整混音会写到 `assets/mix.wav`，旁白、配乐和点击分轨位于 `audio-work/`。输出是 `exports/product-launch.mp4` 与 `exports/product-launch-source.zip`。换机器后，解压源码、安装依赖，运行 `npm run render -- --reuse-mix` 可沿用交付时的声音；台词改动后运行普通 `npm run render` 生成新音轨。

## 把素材接入时间线

- `film.json` 的时间单位是秒。`duration` 是全片时长；`beats` 以 0 起始，各项包含 `at`、`headline`、可选 `detail`。`brand` 控制片头片尾的字标和主要色值。同步替换 `index.html` 的文档标题；用实际产品设计调整 `film.css`。
- `states` 按时间递增，第一项从 0 开始，适合先后展示输入、加载、完成几个真实 UI 状态。每项包含 `at`、本地图片 `src` 和可选 `alt`。也可以按镜头设置 `beats[].screen`。有任一真实画面时，渲染器使用这些素材；缺省渲染仓库中为 Relay 编写的交互示例。截图使用同一尺寸，保持 UI 部位可追踪。
- `screenFrame` 用 `x/y/width/height` 设定画面窗口。`camera` 用 `at/x/y/scale` 改变窗口位置和缩放。坐标基于 1600 × 900；`pointer` 的 `x/y` 是**最终画布**中的指针尖端坐标。推近后以变换后的按钮位置标定落点。`clicks` 是指针反馈和音效共同使用的秒数列表。
- 连续图表、步进数字与滑块需要状态之间的真实变化。把示例的 `paintQueue` 替换成该产品的 DOM 或 SVG 状态函数，在 `paint(time)` 里按时间采样。时间线能前后拖动，所有读数和曲线应能由同一时间重现。
- `narration` 每项包含 `at`、`end`、`text`。已有录音可填 `file`，使用项目内的相对路径。没有录音时按 `language` 使用本机语音：Windows SAPI、macOS 系统语音或 Linux espeak/espeak-ng。可设置 `voice.name` 选取已安装的声音；`voice.rate` 为倍率。声音太长时缩短台词或延后下一拍，保留句尾。
- `audio.music` 默认开启，可设为 false，或用 `audio.musicFile` 指向自己的音乐。文件应放在独立的影片工程中。`endCard.at` 晚于最后一条 beat，并给最终效果留出可读时间。
- 若需将额外引用的脚本或数据加入源码 ZIP，把它们放入 `assets/` 或加入 `sourceFiles`。让模型、UI 与声音实际用到的素材进入工程，便于交接与复做。

### 一段真实 UI 配置

下面的字段可合入工程中现有的 `film.json`；时间和坐标按实际界面调整。第一张图是用户点击之前，第二张图是产品反馈之后。

```json
{
  "states": [
    {"at": 0, "src":"assets/ui/before.png", "alt":"Ticket awaiting assignment"},
    {"at": 4.4, "src":"assets/ui/after.png", "alt":"Ticket assigned"}
  ],
  "screenFrame": {"x":600,"y":180,"width":920,"height":518},
  "pointer": [{"at":0,"x":1390,"y":690},{"at":3.9,"x":1320,"y":570},{"at":4.6,"x":1320,"y":570}],
  "clicks": [4.2]
}
```

## 验收

渲染器核对视频编码、画布、帧率、时长和立体声音轨。再对解码后的成片取开场、操作前后、参数调整、完整结果和结束帧。观察鼠标有没有偏离目标、旁白关键词是否匹配可见变化、正文在目标播放尺寸能否读清。最终归档从源码 ZIP 解压验证。内置工程输出 1600 × 900、24 fps 的 H.264 / AAC MP4。用户要求不同画幅时，同时更新画布、机位、指针坐标、渲染规格和导出校验。
