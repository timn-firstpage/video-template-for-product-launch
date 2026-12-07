# Video Template for Product Launch

一个能交付成片的 Codex skill。给它产品仓库、文档和一条操作动线，它会读取最新 UI，决定配色和镜头，制作英文旁白、配乐与点击声，最后交付 **MP4 + 可编辑工程 ZIP**。默认使用随包的 HyperFrames 工程，也可以沿用你指定的 Remotion 项目。

[查看实际渲染的 24 秒英文示例](examples/relay-launch.mp4) · [查看主案例的 57 秒镜头拆解](skills/video-template-for-product-launch/references/forecasting-case.md)

[![Relay 示例。鼠标触发检查，结果回写到发布队列。](examples/relay-preview.jpg)](examples/relay-launch.mp4)

## 在 Codex 里一次调用

已安装的机器，在新对话里输入：

> 用 $video-template-for-product-launch 给我的产品做一支英文 launch video。代码在 [repo 路径]，最新版产品文档在 [文档路径]，主要面向 [受众]。请实际走一遍 [操作顺序]，用最新 UI 做画面，配英文旁白和音乐，最后给我 MP4 和可编辑工程。没有指定样片时，你来找参考。

给得最少也可以：提供能访问的产品 repo 或可识别的 UI 素材，以及想推广的功能。目标时长、语言、画幅、品牌字体、参考片、有无现成配音都可以补充。默认使用英文、16:9；片长按完整操作需要决定。

在另一台能访问此私有仓库的 Codex 上，可以这样安装：

> 用 $skill-installer 从 timn-firstpage/video-template-for-product-launch 安装 skills/video-template-for-product-launch。

也可以把仓库里的 `skills/video-template-for-product-launch` 文件夹复制到 `~/.codex/skills/`，或 `CODEX_HOME` 下的 `skills/`。安装后开新对话，用上面的调用名。

## 1–4 分钟的介绍片 / 内部推广片

除了几十秒的 launch 片，这个 skill 也能做给同事或管理层看的 3 分钟介绍片：痛点开场、品牌在静音后的重拍登场、重建产品 UI 讲核心概念、用接力动画演示团队协作、最后号召行动。[方法与钩子](skills/video-template-for-product-launch/references/long-form-intro.md) · [3 分钟案例拆解](skills/video-template-for-product-launch/references/workspace-intro-case.md)

```sh
node skills/video-template-for-product-launch/scripts/launch.mjs init my-intro --long-form
cd my-intro
python -I tools/make-voice.py   # edge-tts 神经网络配音，逐句实测时长
python -I tools/make-score.py   # 按场景表生成踩点配乐（无版权）
npm install && npm run render
```

## 需求表

给同事用的英文需求表：[Word 版](skills/video-template-for-product-launch/assets/brief-template.docx) · [文字版](skills/video-template-for-product-launch/assets/brief-template.md)。快速版只要回答 8 题（目的、受众、格式、对象与资料、痛点、重点、主秀、CTA），其余有默认值。

## 默认沿用什么风格

**第一参照是已经完成的 Forecasting 发布片。** 从真实首页进入 GA4 导入，清洗后的曲线延伸成预测图，转入目标关键词后让观众看见 Auto Fill 填表，调完情景再回到更新后的完整图表。每次镜头移动都有操作或可见变化支撑。换产品时沿用这种讲法，从新产品 UI 重新提取用色、控件和数据。[主案例镜头拆解](skills/video-template-for-product-launch/references/forecasting-case.md)

有用户样片时，优先采用指定样片的视觉方向。没有样片时，skill 会主动浏览 [Awesome Claude Video Skills · Explainer](https://github.com/zhuyansen/awesome-claude-video-skills#type-explainer)，去候选项目查看原始样片，挑选适合当前产品的一两个手法再继续。只做风格参考通常只需看预览。若确实需要下载外部 skill，必须先核对当前 **SAFE** 评级、原仓库、具体路径和受审版本，并检查其脚本及权限。评级不明、版本对不上或标为 CAUTION 时跳过。内置制作流程可以独立运行。[参考选择与下载规则](skills/video-template-for-product-launch/references/style-discovery.md)

## 得到什么

| 交付物 | 内容 |
| --- | --- |
| `exports/product-launch.mp4` | 内置工程导出 1600 × 900、24 fps 的 H.264 视频，带立体声 AAC。 |
| `exports/product-launch-source.zip` | 可编辑画面、时间线、UI 素材、混音、旁白／配乐／点击分轨，以及重新渲染需要的脚本。 |
| 分镜和参考依据 | 每次点击对应的状态变化、镜头如何接下去、旁白为什么接在这里。可结合项目需求记录在工程里。[分镜工作表](skills/video-template-for-product-launch/assets/storyboard.md) |

## 自己跑一遍

准备 **Node.js 22+、npm、FFmpeg 和 ffprobe**。旁白优先用 `tools/make-voice.py`（edge-tts 神经网络语音）；离线时使用 Windows SAPI、macOS 系统语音或 Linux espeak；有录音时可直接使用。长片的配乐生成需要 Python 3 + numpy + scipy。首次安装依赖和 Chromium 可能需要联网。以下命令在本仓库根目录执行。

```sh
node skills/video-template-for-product-launch/scripts/launch.mjs init my-launch
cd my-launch
npm install
npm run render
```

这会渲染仓库内原创的 **Relay** 示例：打开一个待审核变更，运行三项检查，把它加入发布并回到更新的队列。制作自己的影片时，把真实素材放入 `assets/`，修改 `film.json` 里的品牌、各镜头、鼠标、点击时刻和台词，按需要编辑 `film.js` 与 `film.css`。纯命令行渲染使用已经编排好的工程；上面的 Codex 调用负责读产品、选镜头和改写工程。

| 要做的事 | 命令或入口 |
| --- | --- |
| 预览时间线 | 先运行 `npm run prepare-film`，再运行 `npm run preview` |
| 沿用已交付的声音重渲染 | 解压源码 ZIP，运行 `npm install` 和 `npm run render -- --reuse-mix` |
| 用实际网页代替示例 UI | [Playwright 采集说明](skills/video-template-for-product-launch/references/ui-capture.md) |
| 调整镜头、时间、配音或音乐 | [制作与交付说明](skills/video-template-for-product-launch/references/production.md) |
| 查看 Codex 执行的完整流程 | [SKILL.md](skills/video-template-for-product-launch/SKILL.md) |
