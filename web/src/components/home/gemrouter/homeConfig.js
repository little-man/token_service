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
  light: { tokens: 20, label: 'Light' },
  standard: { tokens: 100, label: 'Standard' },
  heavy: { tokens: 400, label: 'Heavy' },
};

// amounts: suggested first top-up (USD) per usage level, from the pricing spec.
// rate: blended USD per 1M tokens used for the monthly cost estimate.
// ratio: typical input/output ratio; '—' means it is not fixed for the use case.
export const BUDGET_CASES = {
  support: {
    name: 'Customer support',
    tokens: '1.5K',
    ratio: '4:1',
    rate: 0.35,
    amounts: { light: 8, standard: 42, heavy: 167 },
  },
  content: {
    name: 'Content generation',
    tokens: '2.2K',
    ratio: '1:3',
    rate: 0.35,
    amounts: { light: 8, standard: 42, heavy: 167 },
  },
  coding: {
    name: 'Coding assistant',
    tokens: '6.0K',
    ratio: '2:1',
    rate: 0.69,
    amounts: { light: 17, standard: 83, heavy: 333 },
  },
  long: {
    name: 'Long document analysis',
    tokens: '24K',
    ratio: '8:1',
    rate: 0.69,
    amounts: { light: 17, standard: 83, heavy: 333 },
  },
  batch: {
    name: 'Batch labeling',
    tokens: '0.8K',
    ratio: '20:1',
    rate: 0.35,
    amounts: { light: 8, standard: 42, heavy: 167 },
  },
  agents: {
    name: 'AI agents',
    tokens: '4.5K',
    ratio: '2:1',
    rate: 0.69,
    amounts: { light: 17, standard: 83, heavy: 333 },
  },
  multi: {
    name: 'Multimodal analysis',
    tokens: '3.4K',
    ratio: '—',
    rate: 0.69,
    amounts: { light: 17, standard: 83, heavy: 333 },
  },
  search: {
    name: 'Real-time search',
    tokens: '1.1K',
    ratio: '4:1',
    rate: 0.35,
    amounts: { light: 8, standard: 42, heavy: 167 },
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
