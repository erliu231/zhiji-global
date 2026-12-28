export type Product = {
  id: string;
  name: string;
  category: string;
  region: string;
  about: string;
  terms: string;
  url: string;
  repo?: string;
  maker?: string;
};
// Region follows the product team. A repository gets its own release feed.
// Products without a feed link to the publisher. Don't generate fake release events.
const lists: Record<string, string> = {
  编程开发: `
海|Cursor|一次修改多个文件，也能把编程任务交给远程助手|编辑器内的多文件开发与云端任务|https://cursor.com/changelog
中|TRAE|写程序时补全代码，也能让助手独立完成任务|项目开发、智能补全与独立任务|https://www.trae.cn/
海|GitHub Copilot|边写代码边给建议，帮你检查改动、在后台写程序|行内建议、代码审查与后台编程|https://github.blog/changelog/label/copilot/
海|Devin|把需求交给助手写成代码，交给团队检查后再合并|从需求到拉取请求的编程助手|https://devin.ai/
海|Windsurf|结合整个项目的内容帮你编辑代码|代码编辑与项目级上下文|https://windsurf.com/changelog
中|通义灵码|帮开发团队补全代码，少写重复内容|企业研发与代码补全|https://lingma.aliyun.com/
中|CodeBuddy|在腾讯的编程软件里让 AI 帮你写代码|腾讯编程助手与 IDE|https://www.codebuddy.cn/
中|文心快码|用百度的 AI 助手协助开发软件|百度智能开发助手|https://comate.baidu.com/
中|Qwen Code|在电脑命令窗口里请千问帮你开发软件|终端中的千问开发助手|QwenLM/qwen-code
中|Kimi Code CLI|输入命令让 Kimi 帮忙写程序和使用工具|命令行开发与工具调用|MoonshotAI/kimi-cli
海|Gemini CLI|在电脑的命令窗口里请 Gemini 处理项目任务|在终端中处理项目任务|google-gemini/gemini-cli
海|OpenCode|可以自行搭建，在电脑应用或命令窗口里写代码|开源终端与桌面编程助手|anomalyco/opencode
海|Cline|在写代码的软件里让助手执行命令、修改文件|在编辑器中执行命令与改写文件|cline/cline
海|Aider|和 AI 一起写程序，用 Git 记录每次修改|与 Git 协作的结对编程助手|Aider-AI/aider
海|OpenHands|让助手修复程序问题、运行开发任务|自动修复问题和运行开发任务|OpenHands/OpenHands
海|Continue|按自己的习惯设置编程助手，帮你检查代码|自定义开发助手和代码审查|continuedev/continue
海|Goose|在自己的电脑上做任务，也能连接更多开发工具|本地任务与开发工具扩展|block/goose
海|SWE-agent|让助手自动处理软件项目里记录的问题|自动处理代码仓库中的问题|SWE-agent/SWE-agent
海|mini-SWE-agent|用精简的编程助手修复代码、测试修改效果|轻量化代码修复与评测|SWE-agent/mini-swe-agent
海|Pi|用文字命令安排编程任务，按需添加新工具|可扩展的命令行编码助手|badlogic/pi-mono
海|Warp|在命令窗口里操作电脑，和团队一起开发软件|终端任务与协作开发|https://www.warp.dev/
海|Replit Agent|说清楚想法，让 AI 帮你制作应用并上线|用自然语言创建并部署应用|https://replit.com/
海|Lovable|根据想法创建和修改网站、应用|生成和编辑网站与应用|https://lovable.dev/
海|v0|通过聊天做出网页界面和应用|通过对话生成界面和应用|https://v0.dev/
海|Bolt|在浏览器里制作应用的页面和背后运行的程序|浏览器中的全栈应用开发|https://bolt.new/
`,
  办公协作: `
海|Manus|跨网站操作，收集并整理资料，交付结果|跨网站操作、资料整理和交付|https://manus.im/
海|Microsoft 365 Copilot|和同事一起改文档、写邮件、整理表格|文档、邮件与表格协作|https://www.microsoft.com/microsoft-365/copilot
海|Notion AI|查找团队空间里的资料，协助起草文章|工作空间搜索与写作|https://www.notion.com/product/ai
中|飞书智能伙伴|查找团队资料，和同事一起处理办公任务|知识与协同办公|https://www.feishu.cn/
中|WPS AI|写中文文档、整理表格、制作演示文稿|中文文档、表格和演示文稿|https://ai.wps.cn/
中|钉钉 AI|协助团队沟通，按公司流程处理日常工作|团队沟通与企业工作流|https://www.dingtalk.com/
海|NotebookLM|用你提供的资料回答问题，整理学习笔记|基于资料的问答与学习笔记|https://notebooklm.google.com/
海|Gamma|把要点整理成文档和演示文稿|文档和演示文稿生成|https://gamma.app/
海|Glean|查找公司资料，让同事协作处理任务|企业知识检索与流程协作|https://www.glean.com/
海|Slack AI|整理会议纪要，总结群聊里的重要内容|会议纪要与频道摘要|https://slack.com/ai
`,
  搜索研究: `
海|Perplexity|上网查资料，给出回答和出处|网络检索与带来源的回答|https://www.perplexity.ai/|perplexity
中|秘塔 AI 搜索|查中文资料，分条梳理答案|中文资料检索和结构化回答|https://metaso.cn/
中|天工 AI|搜索资料，把找到的信息整理成文章|搜索、写作与资料梳理|https://www.tiangong.cn/
海|Elicit|筛选论文，梳理一个研究方向的进展|论文筛选和研究综述|https://elicit.com/
海|Consensus|搜索科研论文，比较不同研究的结论|科研论文检索与结论比较|https://consensus.app/
海|GPT Researcher|可以自行搭建的研究助手，帮你深入查资料|开源深度研究助手|assafelovic/gpt-researcher
海|Perplexica|在自己的设备或服务器上搭建资料搜索工具|自托管资料搜索|ItzCrazyKns/Perplexica
海|Open Deep Research|按需设置研究步骤，让助手逐步查找和整理资料|可配置的多步研究流程|https://github.com/langchain-ai/open_deep_research
`,
  通用模型: `
中|腾讯混元|生成文字和其他形式的内容|文本和多模态生成|https://hunyuan.tencent.com/|tencent
中|文心一言|用百度的 AI 聊天、起草和改写文章|百度文心系列对话与写作|https://yiyan.baidu.com/|baidu
中|讯飞星火|用语音交流，帮你理解和整理文字|语言理解与语音交互|https://xinghuo.xfyun.cn/
中|百川智能|围绕特定行业的问题提供问答帮助|大语言模型及行业助手|https://www.baichuan-ai.com/
中|小米 MiMo|分析问题、看懂多种资料，也能写代码|推理、代码和多模态理解|https://mimo.xiaomi.com/|xiaomi
中|阶跃星辰|用文字、图片等不同形式的内容和 AI 交流|多模态模型与对话|https://www.stepfun.com/|stepfun
中|蚂蚁百灵|分析文字里的问题，借助外部工具办事|语言推理和智能体工具调用|https://www.inclusionai.com/|inclusionai
海|Mistral|用多种语言交流，也能协助写代码|多语种对话与代码能力|https://mistral.ai/|mistralai
海|Meta Llama|提供可下载的模型文件，供开发者按许可使用|开放权重语言模型|https://www.llama.com/|meta-llama
海|Cohere Command|先找企业资料，再用多种语言回答问题|企业检索增强和多语言处理|https://cohere.com/|cohere
海|Amazon Nova|在网上处理文字、图片等不同形式的资料|云端多模态模型|https://aws.amazon.com/ai/generative-ai/nova/|amazon
海|Claude|与 AI 聊天，分步骤分析复杂问题|Anthropic 通用对话与推理模型|https://www.anthropic.com/claude|anthropic
海|NVIDIA Nemotron|帮助开发者制作能分析问题并执行任务的助手|推理与智能体模型|https://www.nvidia.com/en-us/ai-data-science/foundation-models/nemotron/|nvidia
海|Gemma|谷歌提供模型文件，开发者可按许可下载使用|谷歌开放权重模型|https://ai.google.dev/gemma
海|Microsoft Phi|用较小的模型处理文字和图片|小型语言与视觉模型|https://azure.microsoft.com/en-us/products/phi|microsoft
`,
  图像与视频: `
中|即梦 AI|生成和编辑图片、视频|图像、视频和创意编辑|https://jimeng.jianying.com/
中|可灵 AI|用文字描述或图片制作视频|文本与图片生成视频|https://klingai.kuaishou.com/
中|海螺 AI|制作视频，尝试不同的镜头效果|视频生成与镜头创作|https://hailuoai.video/
中|通义万相|根据创作需求生成图片和视频|图像和视频生成|https://wanxiang.aliyun.com/
中|Vidu|参考已有图片制作视频|视频生成与参考图创作|https://www.vidu.cn/
海|Midjourney|创作艺术图片和动态画面|艺术图像与动态创作|https://www.midjourney.com/
海|FLUX|生成图片，修改画面中的内容|图像生成和编辑模型|https://bfl.ai/
海|Sora|已停用，可查看 OpenAI 的公告和历史资料|已停用 · OpenAI 停用公告与历史资料|https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation
海|Veo|用谷歌的 AI 制作视频|谷歌视频生成模型|https://deepmind.google/models/veo/
海|Runway|生成视频，继续做剪辑和后期处理|视频生成与后期处理|https://runwayml.com/
海|ComfyUI|在电脑上把图像生成和处理步骤连接起来|本地视觉生成工作流|Comfy-Org/ComfyUI
`,
  智能体平台: `
中|扣子 Coze Studio|搭建自己的 AI 助手，安排它按步骤使用工具|智能体搭建和工具编排|coze-dev/coze-studio
中|Dify|把资料库和一连串任务做成自己的 AI 助手|工作流、智能体与知识库|langgenius/dify
海|n8n|让多个应用配合，自动完成重复的工作|跨应用自动化与智能体工作流|n8n-io/n8n
海|Flowise|通过拖放和连线搭建 AI 应用|可视化构建大模型应用|FlowiseAI/Flowise
海|LangGraph|让助手记住进度，按步骤继续完成任务|有状态的智能体流程编排|langchain-ai/langgraph
海|LangChain|把 AI 和外部工具连接到自己的应用里|模型、工具与应用集成|langchain-ai/langchain
海|CrewAI|让不同角色的 AI 助手分工合作|多角色智能体分工与协同|crewAIInc/crewAI
海|AutoGen|帮助开发者制作多个助手一起工作的应用|多智能体协作框架|microsoft/autogen
海|Open WebUI|在同一页面和不同模型聊天，还能添加工具|多模型聊天与工具扩展|open-webui/open-webui
海|LlamaIndex|整理资料，让 AI 找到相关内容再回答|知识索引与检索增强|run-llama/llama_index
中|RAGFlow|上传文档，查找内容并提问|基于文档的检索和问答|infiniflow/ragflow
中|FastGPT|用自己的资料回答问题，按设定的步骤办事|知识库问答与工作流|labring/FastGPT
海|Browser Use|让 AI 在浏览器里按步骤操作网页|浏览器自动化操作|browser-use/browser-use
海|Open Interpreter|让助手在你的电脑上执行任务|使用本地环境执行任务|OpenInterpreter/open-interpreter
海|Ollama|把模型装在自己的电脑上运行|本地部署与运行模型|ollama/ollama
海|Google ADK|开发 AI 助手，检查它完成任务的效果|智能体开发与评测|google/adk-python
海|OpenAI Agents SDK|让助手用外部工具，还能把任务交给另一个助手|工具调用和智能体交接|openai/openai-agents-python
中|AgentScope|开发多个助手，让它们互发消息并协作|多智能体开发与消息协作|agentscope-ai/agentscope
中|Cherry Studio|一个电脑应用里可以切换不同的 AI 模型|多模型桌面客户端|CherryHQ/cherry-studio
海|LibreChat|在自己的服务器上搭建支持多个模型的聊天应用|自托管对话与多模型接入|danny-avila/LibreChat
中|MaxKB|用公司的资料搭建能回答问题的助手|知识库和企业智能体|1Panel-dev/MaxKB
海|Hermes Agent|让助手记住长期偏好，自动处理日常任务|长期记忆与个人自动化|NousResearch/hermes-agent
`,
};
export const products: Product[] = Object.entries(lists).flatMap(
  ([category, lines]) =>
    lines
      .trim()
      .split("\n")
      .map((line) => {
        const [home, name, about, terms, source, maker] = line.split("|");
        const repo = source.startsWith("https://") ? undefined : source;
        return {
          id: "extra-" + name,
          category,
          name,
          region: home === "中" ? "国内" : "海外",
          about,
          terms,
          repo,
          maker,
          url: repo ? "https://github.com/" + repo + "/releases" : source,
        };
      }),
);
