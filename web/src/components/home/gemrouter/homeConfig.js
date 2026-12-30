/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

export const COST_SCENARIOS = {
  support: { fixed: 6480, route: 250 },
  batch: { fixed: 4320, route: 180 },
  long: { fixed: 9840, route: 390 },
  code: { fixed: 7560, route: 320 },
};

export const BUDGET_LEVELS = {
  light: { index: 0, tokens: 20, label: 'Light' },
  standard: { index: 1, tokens: 100, label: 'Standard' },
  heavy: { index: 2, tokens: 400, label: 'Heavy' },
};

export const BUDGET_CASES = {
  support: {
    name: 'Customer support',
    amounts: [8.3, 41.7, 166.7],
    ratio: '4:1',
    detail: 'About 1,500 tokens per request',
    detailZh: '每次请求约使用 1,500 个 Token',
  },
  content: {
    name: 'Content generation',
    amounts: [8.3, 41.7, 166.7],
    ratio: '1:3',
    detail: 'Short prompts with longer generated content',
    detailZh: '提示通常较短，AI 生成的文章或文案较长',
  },
  coding: {
    name: 'Coding assistant',
    amounts: [16.7, 83.3, 333.3],
    ratio: '2:1',
    detail: 'Reads existing code and may return longer code',
    detailZh: 'AI 需要阅读已有代码，也可能返回较长的代码',
  },
  long: {
    name: 'Long document analysis',
    amounts: [16.7, 83.3, 333.3],
    ratio: '8:1',
    detail: 'Long document input with a shorter summary',
    detailZh: '输入长文档，通常返回较短的摘要',
  },
  batch: {
    name: 'Batch labeling',
    amounts: [8.3, 41.7, 166.7],
    ratio: '20:1',
    detail: 'Large batches of content with short labels',
    detailZh: '一次处理大量内容，但每条返回的标签很短',
  },
  agents: {
    name: 'AI agents',
    amounts: [16.7, 83.3, 333.3],
    ratio: '2:1',
    detail: 'Multiple reasoning rounds and tool calls per task',
    detailZh: '完成一项任务可能需要多轮思考，并调用其他工具',
  },
  multi: {
    name: 'Multimodal analysis',
    amounts: [16.7, 83.3, 333.3],
    ratio: '—',
    detail: 'Images, audio and video have separate billing units',
    detailZh: '图片、音频、视频有各自的计费方式，不能只看文字用量',
  },
  search: {
    name: 'Real-time search',
    amounts: [8.3, 41.7, 166.7],
    ratio: '4:1',
    detail: 'Excludes third-party search service fees',
    detailZh: '这里估算提问和回答的费用，不含第三方搜索服务费',
  },
};

export const MODEL_GROUPS = {
  text: {
    label: 'Text generation',
    total: 45,
    items: [
      ['Claude', 'Anthropic · 14 models', '62% off'],
      ['ChatGPT', 'OpenAI · 6 models', '45% off'],
      ['Gemini', 'Google · 5 models', '40% off'],
      ['Grok', 'xAI · 4 models', '45% off'],
      ['DeepSeek', 'DeepSeek · 3 models', '45% off'],
      ['Kimi', 'Moonshot AI · 3 models', '47% off'],
      ['GLM', 'Zhipu AI · 3 models', '60% off'],
      ['Qwen', 'Alibaba Cloud · 5 models', '45% off'],
      ['Mistral', 'Mistral AI · 2 models', '30% off'],
    ],
  },
  vision: {
    label: 'Image and vision',
    total: 34,
    items: [
      ['Seedream', 'ByteDance · 4 models', '50% off'],
      ['ChatGPT', 'OpenAI · 6 models', '45% off'],
      ['Gemini', 'Google · 7 models', '40% off'],
      ['Qwen', 'Alibaba Cloud · 6 models', '45% off'],
      ['Recraft', 'Recraft · 4 models', '35% off'],
      ['Kling', 'Kuaishou · 3 models', '40% off'],
      ['GLM', 'Zhipu AI · 2 models', '60% off'],
      ['Doubao', 'ByteDance · 2 models', '30% off'],
    ],
  },
  voice: {
    label: 'Voice and audio',
    total: 6,
    items: [
      ['ElevenLabs', 'ElevenLabs · 2 models', '35% off'],
      ['Suno', 'Suno · 2 models', '25% off'],
      ['ChatGPT', 'OpenAI · 2 models', '45% off'],
    ],
  },
  code: {
    label: 'Code generation',
    total: 10,
    items: [
      ['Claude', 'Anthropic · 3 models', '62% off'],
      ['ChatGPT', 'OpenAI · 3 models', '45% off'],
      ['Qwen', 'Alibaba Cloud · 2 models', '45% off'],
      ['DeepSeek', 'DeepSeek · 2 models', '45% off'],
    ],
  },
};

export const HOME_LANGUAGES = [
  ['en', 'English'],
  ['zh-CN', '简体中文'],
  ['zh-TW', '繁體中文'],
  ['fr', 'Français'],
  ['ru', 'Русский'],
  ['ja', '日本語'],
  ['vi', 'Tiếng Việt'],
  ['id', 'Bahasa Indonesia'],
  ['ms', 'Bahasa Melayu'],
  ['th', 'ไทย'],
  ['sw', 'Kiswahili'],
];

export function createPrototypeApiExamples(baseURL, fallback) {
  return {
    ...fallback,
    curl: [
      '# one endpoint, any model',
      `curl ${baseURL}/chat/completions \\`,
      '  -H "Authorization: Bearer $GR_API_KEY" \\',
      '  -H "Content-Type: application/json" \\',
      "  -d '{",
      '    "model": "deepseek-v3.2:floor",',
      '    "messages": [',
      '      { "role": "user", "content": "Summarise this ticket." }',
      '    ]',
      "  }'",
    ].join('\n'),
    python: [
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      `    base_url="${baseURL}",`,
      '    api_key="$GR_API_KEY",',
      ')',
      '',
      'r = client.chat.completions.create(',
      '    model="deepseek-v3.2:floor",',
      '    messages=[{"role": "user", "content": "Summarise this ticket."}],',
      ')',
      'print(r.choices[0].message.content)',
    ].join('\n'),
    node: [
      "import OpenAI from 'openai';",
      '',
      'const client = new OpenAI({',
      `  baseURL: "${baseURL}",`,
      '  apiKey: process.env.GR_API_KEY,',
      '});',
      '',
      'const r = await client.chat.completions.create({',
      '  model: "deepseek-v3.2:floor",',
      '  messages: [{ role: "user", content: "Summarise this ticket." }],',
      '});',
      'console.log(r.choices[0].message.content);',
    ].join('\n'),
  };
}

export function createPrototypeSdkExamples(baseURL, fallback) {
  return {
    ...fallback,
    python: [
      'import os',
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      `    base_url="${baseURL}",`,
      '    api_key=os.environ["GR_API_KEY"],',
      ')',
      'stream = client.chat.completions.create(',
      '    model="kimi-k3:exacto",  # Prioritize quality',
      '    messages=[{"role": "user", "content": prompt}],',
      '    stream=True,',
      ')',
      'for chunk in stream:',
      '    print(chunk.choices[0].delta.content or "", end="")',
    ].join('\n'),
    node: [
      "import OpenAI from 'openai';",
      '',
      'const client = new OpenAI({',
      `  baseURL: "${baseURL}",`,
      '  apiKey: process.env.GR_API_KEY,',
      '});',
      '',
      'const stream = await client.chat.completions.create({',
      '  model: "kimi-k3:exacto", // Prioritize quality',
      '  messages: [{ role: "user", content: prompt }],',
      '  stream: true,',
      '});',
      '',
      'for await (const chunk of stream) {',
      "  process.stdout.write(chunk.choices[0]?.delta?.content || '');",
      '}',
    ].join('\n'),
  };
}
