# 没有样片时怎么找参照

沿用 Forecasting 案例的叙事方法，为本次产品寻找视觉方向。用户给了样片时从样片取材；没有样片时，打开当前的 [Awesome Claude Video Skills · Explainer](https://github.com/zhuyansen/awesome-claude-video-skills#type-explainer)。需要找真实 SaaS 操作或品牌收尾时，也在同一目录内查找 “product demo” 或 “launch”。

1. 根据受众、UI 密度和当前需要解决的镜头问题挑两三个候选。数据产品可看如何让图表接续，工作流产品可看怎样呈现等待与完成，移动产品则看窄屏下的点击和文字尺寸。
2. 打开候选的原仓库和实际可访问的样片、GIF 或关键帧，选一个最能解决这处问题的参考。记录原始链接、看到的画面或时间点、要借用的手法、自己的产品在哪一步用它。只有方法说明时注明依据为文档。目录或预览无法访问时使用随包的主案例与实际产品 UI，说明依据，继续制作。
3. 在工程的制作笔记里留下一句可执行的决定。例如“用户点击 Auto Fill 后，画面在表格上停到首批数值出现；旁白念到 search volumes 时，第一行刚好可读”。据此排镜或做短预览，无需把选择模板变成单独一轮审批。

以下是目录中可用于查找方法的起点。每次找风格都以实际可见的案例为准。

- 脚本、分镜、讲解音轨和逐步显现的图表可以放在同一条制作流程里。[iart-ai / explainer-video-skills](https://github.com/iart-ai/explainer-video-skills)
- 让画面最重要的变化落在旁白关键词附近，特别适合「自动填充」或「保存完成」这类一次性操作。[syydaniel / kazi](https://github.com/syydaniel/kazi)
- 连续、可编辑的代码动画适合作为跨镜保持同一元素的参考。[vibe-motion / remotion-code-motion-explainer](https://github.com/vibe-motion/remotion-code-motion-explainer)

## 第三方 skill 的下载边界

看风格通常只需要浏览公开说明和预览。确有执行需求时，先在目录和对应审查链接核对当前 SAFE 标记、上游 owner/repo、具体 skill 路径以及待获取的版本。优先取审查可对应的固定 commit。再查看入口、安装脚本、所需权限和外部传输是否符合本次制作。只有全部相符才下载或安装。CAUTION、未评级、来源对不上、无法核实审查覆盖的版本、或脚本与说明不符的条目均跳过，使用内置制作流程继续。SAFE 是第三方对特定版本的评级，README 中举出的项目需要在实际下载当时重新核对。
