---
name: video-template-for-product-launch
description: "Produce a finished product launch video or a 1–4 minute intro/promo film in one request from a product repo, current UI, product brief, deck or sample. Covers art direction, real UI capture or rebuilt UI, cursor-led motion, expressive narration, beat-locked music, rendering and delivery of an MP4 with editable source. 适用于一键制作产品宣传片、英文功能演示片、内部工作区/平台介绍片或基于参考片改剪。"
---

# Video Template for Product Launch

一次委托默认交付可播放的 MP4 和可复现的工程 ZIP。把取材、分镜、配色、动画、旁白、混音和导出当作同一项制作。用户明确只要其中一环时按该范围交付。沿用已经给过的产品资料、参考片和偏好。

## 先补齐需求

开工前按[需求表](assets/brief-template.md)核对请求：A1–A8（目的、受众、语言/时长/画幅、对象与资料、痛点、重点、主秀、CTA）齐了就开工，缺的必填项一次问完；其他项用默认值并在交付时注明。需要发给同事填写时，提供 Word 版 `assets/brief-template.docx`（英文，灰字为示例）。

## 从产品取材

先读[已验证的 57 秒 Forecasting 案例](references/forecasting-case.md)。它是本 skill 的主要制作参照，决定如何让真实操作、提问、界面反馈和英文旁白连成一条动线。新产品有自己的流程和视觉语言。

1. 找到最新产品文档、痛点、真实入口和目标受众。从用户给出的操作顺序出发，在可用的本地或演示环境走一次。记录按钮原文、点击前后状态和关键数值。多个 repo 并存时，分开识别 UI 实现与实验数据。选择能在画面上证实的主张。
2. 有代码时优先运行产品，截取带相同数据的前态、加载态和完成态。可用现有浏览器工具，或使用[可选的 UI 采集器](references/ui-capture.md)。用户提供的截图、录屏和设计文件也可作为画面来源。需要连续变形的曲线、滑块和表格可以用真实数据重建；演示值保持前后一致。演示产品动作优先使用可逆的样例环境。
3. 用户提供样片时优先按它定视觉方向。没有风格参考时，主动打开 [Awesome Claude Video Skills 的 Explainer 目录](https://github.com/zhuyansen/awesome-claude-video-skills#type-explainer)，按[找参考的方法](references/style-discovery.md)查看与产品和受众相近的已发布样片。选择一处开场、一处有动机的转场或一处结果停留，记下链接和借用的手法，再继续制作。按[配色与分镜方法](references/story-direction.md)确定画布、正文、原始状态与变化结果的颜色。
4. 寻找视觉参考只需查看上游说明、预览图或视频。若另外需要下载或安装第三方 skill，只允许选择目录当前明确标记为 **SAFE**、来源和待取版本均可核验的条目。按参考指南核对内容，遇到不符就继续用内置工具出片。

## 1–4 分钟的介绍片

观众是同事或管理层、要讲清“为什么用、由什么组成、我们怎么用、轮到你”时，按[长片介绍片方法](references/long-form-intro.md)制作，镜头拆解见[工作区介绍片案例](references/workspace-intro-case.md)。要点：

- 先读完被介绍对象的真实配置与数量，客户名默认中性化；先交文字稿和分镜给用户审，再出片。
- 痛点开场，痛点句后静音一拍，品牌落在下一个强拍；中段用问句引出 drop；结尾让鼠标创造新对象，冻结后出 logo。
- 几十秒的模板当镜头词汇，用同一个对象做接缝；用 `launch.mjs init <dir> --long-form` 起步，一个 `paint(t)` 驱动全部场景。
- 先用 `tools/make-voice.py` 生成并实测神经网络配音，再排时间线；用 `tools/make-score.py` 按场景表生成踩点配乐。
- 用 `hyperframes snapshot --at …` 抽 20–30 帧质检接缝、溢出、遮挡。

## 用一条操作动线贯穿

- 给终点写一句观众能回答的问题，再从结果倒推必要的输入。按“点什么 → 变什么 → 为什么继续”编排。重复的过场可用同一对象跨镜接力，例如让清洗后的日线直接长成预测图，再把它缩回关键词界面的基线。把真正值得占满画面的重点放大。
- 用同一时钟安排鼠标、界面、镜头和声音。指针到达可见控件再点，点击后有反馈，结果读得清才移镜。上一步图表能带到下一步时保留它的位置与形状；独立动作可切镜。结尾有参数编辑时，回到更新后的完整结果与原始基线，再收品牌和 CTA。
- 把旁白写成能随操作听懂的短句，给变化留出空隙。音乐让位于人声，音效对准真正发生的点击。用户没有偏好时，默认英文旁白、轻配乐、16:9；时长以完整演示核心动作所需为准。在交付时点明影响成片的默认选择。

## 制作与导出

1. 用户已有或指定 Remotion、HyperFrames 工程时，沿用其渲染和素材方式。新工程使用随包的 HyperFrames 起始工程。在可写项目里运行 `node "<skill目录>/scripts/launch.mjs" init "<新工程目录>"`，再到新工程执行 `npm install`。先读生成的 `film.json` 和 [制作说明](references/production.md)。
2. 将样例品牌、UI、文案、动作、时间与音轨替换为本次素材。按需要改 `film.js` 和 `film.css`，让曲线、表格和点击反馈确实发生。对有语音偏好的项目优先使用提供的录音；没有录音时优先用 `tools/make-voice.py` 生成 edge-tts 神经网络配音（有语调），系统 TTS 只作离线兜底。
3. 在工程内运行 `node tools/launch.mjs render .` 完成混音、渲染和打包。项目使用其他渲染器时同样提供 MP4 与独立可编辑源码。仅在用户要求交付方案或确实缺少决定性素材时结束于其他阶段。
4. 检查实际导出的文件。静音看首次点击、最难转场和最后一次操作；开声核对旁白、点击与结果停留。核对画幅、时长、音视频轨，以及源码包里的 UI、字体和配音来源是否能离线读取。发现样例画面残留、按钮点击错位或结尾结果消失时，修正时间线后重新渲染。
5. 在回复中给出可播放成片和源码 ZIP。说明语言、时长、素材或数据上的关键假设，以及实际验证到哪一步。
