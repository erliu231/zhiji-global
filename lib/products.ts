export type Product = {
  id: string;
  name: string;
  category: string;
  region: string;
  about: string;
  url: string;
  repo?: string;
  maker?: string;
};
// Region follows the product team. A repository gets its own release feed.
// Products without a feed link to the publisher. Don't generate fake release events.
const lists: Record<string, string> = {
  编程开发: `
海|Cursor|编辑器内的多文件开发与云端任务|https://cursor.com/changelog
中|TRAE|项目开发、智能补全与独立任务|https://www.trae.cn/
海|GitHub Copilot|行内建议、代码审查与后台编程|https://github.blog/changelog/label/copilot/
海|Devin|从需求到拉取请求的编程助手|https://devin.ai/
海|Windsurf|代码编辑与项目级上下文|https://windsurf.com/changelog
中|通义灵码|企业研发与代码补全|https://lingma.aliyun.com/
中|CodeBuddy|腾讯编程助手与 IDE|https://www.codebuddy.cn/
中|文心快码|百度智能开发助手|https://comate.baidu.com/
中|Qwen Code|终端中的千问开发助手|QwenLM/qwen-code
中|Kimi Code CLI|命令行开发与工具调用|MoonshotAI/kimi-cli
海|Gemini CLI|在终端中处理项目任务|google-gemini/gemini-cli
海|OpenCode|开源终端与桌面编程助手|anomalyco/opencode
海|Cline|在编辑器中执行命令与改写文件|cline/cline
海|Aider|与 Git 协作的结对编程助手|Aider-AI/aider
海|OpenHands|自动修复问题和运行开发任务|OpenHands/OpenHands
海|Continue|自定义开发助手和代码审查|continuedev/continue
海|Goose|本地任务与开发工具扩展|block/goose
海|SWE-agent|自动处理代码仓库中的问题|SWE-agent/SWE-agent
海|mini-SWE-agent|轻量化代码修复与评测|SWE-agent/mini-swe-agent
海|Pi|可扩展的命令行编码助手|badlogic/pi-mono
海|Warp|终端任务与协作开发|https://www.warp.dev/
海|Replit Agent|用自然语言创建并部署应用|https://replit.com/
海|Lovable|生成和编辑网站与应用|https://lovable.dev/
海|v0|通过对话生成界面和应用|https://v0.dev/
海|Bolt|浏览器中的全栈应用开发|https://bolt.new/
`,
  办公协作: `
海|Manus|跨网站操作、资料整理和交付|https://manus.im/
海|Microsoft 365 Copilot|文档、邮件与表格协作|https://www.microsoft.com/microsoft-365/copilot
海|Notion AI|工作空间搜索与写作|https://www.notion.com/product/ai
中|飞书智能伙伴|知识与协同办公|https://www.feishu.cn/
中|WPS AI|中文文档、表格和演示文稿|https://ai.wps.cn/
中|钉钉 AI|团队沟通与企业工作流|https://www.dingtalk.com/
海|NotebookLM|基于资料的问答与学习笔记|https://notebooklm.google.com/
海|Gamma|文档和演示文稿生成|https://gamma.app/
海|Glean|企业知识检索与流程协作|https://www.glean.com/
海|Slack AI|会议纪要与频道摘要|https://slack.com/ai
`,
  搜索研究: `
海|Perplexity|网络检索与带来源的回答|https://www.perplexity.ai/|perplexity
中|秘塔 AI 搜索|中文资料检索和结构化回答|https://metaso.cn/
中|天工 AI|搜索、写作与资料梳理|https://www.tiangong.cn/
海|Elicit|论文筛选和研究综述|https://elicit.com/
海|Consensus|科研论文检索与结论比较|https://consensus.app/
海|GPT Researcher|开源深度研究助手|assafelovic/gpt-researcher
海|Perplexica|自托管资料搜索|ItzCrazyKns/Perplexica
海|Open Deep Research|可配置的多步研究流程|https://github.com/langchain-ai/open_deep_research
`,
  通用模型: `
中|腾讯混元|文本和多模态生成|https://hunyuan.tencent.com/|tencent
中|文心一言|百度文心系列对话与写作|https://yiyan.baidu.com/|baidu
中|讯飞星火|语言理解与语音交互|https://xinghuo.xfyun.cn/
中|百川智能|大语言模型及行业助手|https://www.baichuan-ai.com/
中|小米 MiMo|推理、代码和多模态理解|https://mimo.xiaomi.com/|xiaomi
中|阶跃星辰|多模态模型与对话|https://www.stepfun.com/|stepfun
中|蚂蚁百灵|语言推理和智能体工具调用|https://www.inclusionai.com/|inclusionai
海|Mistral|多语种对话与代码能力|https://mistral.ai/|mistralai
海|Meta Llama|开放权重语言模型|https://www.llama.com/|meta-llama
海|Cohere Command|企业检索增强和多语言处理|https://cohere.com/|cohere
海|Amazon Nova|云端多模态模型|https://aws.amazon.com/ai/generative-ai/nova/|amazon
海|Claude|Anthropic 通用对话与推理模型|https://www.anthropic.com/claude|anthropic
海|NVIDIA Nemotron|推理与智能体模型|https://www.nvidia.com/en-us/ai-data-science/foundation-models/nemotron/|nvidia
海|Gemma|谷歌开放权重模型|https://ai.google.dev/gemma
海|Microsoft Phi|小型语言与视觉模型|https://azure.microsoft.com/en-us/products/phi|microsoft
`,
  图像与视频: `
中|即梦 AI|图像、视频和创意编辑|https://jimeng.jianying.com/
中|可灵 AI|文本与图片生成视频|https://klingai.kuaishou.com/
中|海螺 AI|视频生成与镜头创作|https://hailuoai.video/
中|通义万相|图像和视频生成|https://wanxiang.aliyun.com/
中|Vidu|视频生成与参考图创作|https://www.vidu.cn/
海|Midjourney|艺术图像与动态创作|https://www.midjourney.com/
海|FLUX|图像生成和编辑模型|https://bfl.ai/
海|Sora|已停用 · OpenAI 停用公告与历史资料|https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation
海|Veo|谷歌视频生成模型|https://deepmind.google/models/veo/
海|Runway|视频生成与后期处理|https://runwayml.com/
海|ComfyUI|本地视觉生成工作流|Comfy-Org/ComfyUI
`,
  智能体平台: `
中|扣子 Coze Studio|智能体搭建和工具编排|coze-dev/coze-studio
中|Dify|工作流、智能体与知识库|langgenius/dify
海|n8n|跨应用自动化与智能体工作流|n8n-io/n8n
海|Flowise|可视化构建大模型应用|FlowiseAI/Flowise
海|LangGraph|有状态的智能体流程编排|langchain-ai/langgraph
海|LangChain|模型、工具与应用集成|langchain-ai/langchain
海|CrewAI|多角色智能体分工与协同|crewAIInc/crewAI
海|AutoGen|多智能体协作框架|microsoft/autogen
海|Open WebUI|多模型聊天与工具扩展|open-webui/open-webui
海|LlamaIndex|知识索引与检索增强|run-llama/llama_index
中|RAGFlow|基于文档的检索和问答|infiniflow/ragflow
中|FastGPT|知识库问答与工作流|labring/FastGPT
海|Browser Use|浏览器自动化操作|browser-use/browser-use
海|Open Interpreter|使用本地环境执行任务|OpenInterpreter/open-interpreter
海|Ollama|本地部署与运行模型|ollama/ollama
海|Google ADK|智能体开发与评测|google/adk-python
海|OpenAI Agents SDK|工具调用和智能体交接|openai/openai-agents-python
中|AgentScope|多智能体开发与消息协作|agentscope-ai/agentscope
中|Cherry Studio|多模型桌面客户端|CherryHQ/cherry-studio
海|LibreChat|自托管对话与多模型接入|danny-avila/LibreChat
中|MaxKB|知识库和企业智能体|1Panel-dev/MaxKB
海|Hermes Agent|长期记忆与个人自动化|NousResearch/hermes-agent
`,
};
export const products: Product[] = Object.entries(lists).flatMap(
  ([category, lines]) =>
    lines
      .trim()
      .split("\n")
      .map((line) => {
        const [home, name, about, source, maker] = line.split("|");
        const repo = source.startsWith("https://") ? undefined : source;
        return {
          id: "extra-" + name,
          category,
          name,
          region: home === "中" ? "国内" : "海外",
          about,
          repo,
          maker,
          url: repo ? "https://github.com/" + repo + "/releases" : source,
        };
      }),
);
