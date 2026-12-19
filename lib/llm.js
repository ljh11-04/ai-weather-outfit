// 模型配置表：四家都提供 OpenAI 兼容网关，一套 fetch 循环适配
export const modelConfigMap = {
  doubao: {
    label: '豆包（火山方舟）',
    baseURL: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v1',
    apiKey: process.env.DOUBAO_API_KEY || '',
    model: process.env.DOUBAO_MODEL || 'doubao-seed-1-6-250615',
  },
  deepseek: {
    label: 'DeepSeek',
    baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  },
  qwen: {
    label: '通义千问（DashScope）',
    baseURL: process.env.QWEN_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.QWEN_API_KEY || '',
    model: process.env.QWEN_MODEL || 'qwen-plus',
  },
  kimi: {
    label: 'Kimi（月之暗面）',
    baseURL: process.env.KIMI_BASE_URL || 'https://api.moonshot.cn/v1',
    apiKey: process.env.KIMI_API_KEY || '',
    model: process.env.KIMI_MODEL || 'moonshot-v1-8k',
  },
};

export function getModelConfig(key) {
  const cfg = modelConfigMap[key];
  if (!cfg) throw new Error(`未知模型：${key}`);
  return cfg;
}

export function hasKey(key) {
  const cfg = modelConfigMap[key];
  return Boolean(cfg && cfg.apiKey);
}

export function listModels() {
  return Object.entries(modelConfigMap).map(([key, cfg]) => ({
    key,
    label: cfg.label,
    model: cfg.model,
    ready: Boolean(cfg.apiKey),
  }));
}

// 统一流式调用：SSE 分片里取 delta.content，逐段 yield 出去
export async function* streamChat(cfg, messages) {
  const url = `${cfg.baseURL.replace(/\/$/, '')}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      stream: true,
      temperature: 0.7,
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new Error(`模型接口返回 ${res.status}：${detail.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      try {
        const json = JSON.parse(payload);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        // 分片偶尔被截断，交给下一轮 buffer 处理
      }
    }
  }
}

export function buildMessages(weatherForModel, prefs) {
  const system =
    '你是一名懂面料、懂体感的穿搭顾问。只依据给定的天气数据和用户条件给建议，' +
    '不要编造天气，不要复述原始 JSON，不要输出 Markdown 表格。';
  const user = [
    `城市：${weatherForModel.城市}`,
    `天气数据（JSON）：${JSON.stringify(weatherForModel)}`,
    `用户条件：场合=${prefs.occasion || '上课通勤'}；风格=${prefs.style || '简约'}；体感=${prefs.sensitivity || '正常'}`,
    '',
    '请给出 3 套今天就能穿的搭配，严格按以下结构输出：',
    '第N套｜一句话定位',
    '- 上装：',
    '- 下装：',
    '- 外套：',
    '- 鞋：',
    '- 配饰：',
    '- 为什么这样搭：（结合具体温度、体感、风力、降雨概率说明）',
    '',
    '要求：不要输出 JSON；每套的理由不超过两句话；全文 450 字以内。',
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}
