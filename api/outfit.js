import { getWeather, toModelWeather, weatherLine } from '../lib/weather.js';
import { buildMessages, getModelConfig, hasKey, streamChat } from '../lib/llm.js';
import { demoPlan } from '../lib/demo.js';
import { saveOutfit } from '../lib/store.js';

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function manualWeather(city, manual) {
  const tempC = Number(manual.tempC);
  const feelsLikeC = Number.isFinite(Number(manual.feelsLikeC)) ? Number(manual.feelsLikeC) : tempC;
  const desc = manual.desc || '未知';
  return {
    city: city || '手动填写',
    area: '',
    region: '',
    observedAt: '手动填写',
    tempC,
    feelsLikeC,
    desc,
    descEn: '',
    humidity: Number(manual.humidity || 50),
    windKmph: Number(manual.windKmph || 0),
    windDir: '',
    uvIndex: Number(manual.uvIndex || 0),
    visibility: 10,
    precipMM: 0,
    today: {
      minC: tempC,
      maxC: tempC,
      avgC: tempC,
      snowCm: 0,
      chanceOfRain: /雨|雪/.test(desc) ? 60 : 0,
      chanceOfSnow: /雪/.test(desc) ? 60 : 0,
    },
    source: '手动填写',
    fetchedAt: new Date().toISOString(),
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: '只支持 POST' });
    return;
  }

  let body;
  try {
    body = await readJson(req);
  } catch {
    res.status(400).json({ ok: false, error: '请求体不是合法 JSON' });
    return;
  }

  const city = String(body.city || '').trim();
  const modelKey = String(body.model || 'doubao');
  const prefs = body.prefs || {};

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  // 1. 取天气：手动兜底优先，其次走接口
  let weather;
  try {
    weather = body.manual?.tempC !== undefined && body.manual?.tempC !== ''
      ? manualWeather(city, body.manual)
      : await getWeather(city);
  } catch (err) {
    send({ error: err.message });
    send({ done: true, failed: true });
    res.end();
    return;
  }

  send({ weather, line: weatherLine(weather) });

  // 2. 调模型：有密钥走真实 SSE，没有则本地示例
  const modelWeather = toModelWeather(weather);
  const messages = buildMessages(modelWeather, prefs);
  const cfg = getModelConfig(modelKey);
  const useDemo = !hasKey(modelKey);

  let text = '';
  try {
    if (useDemo) {
      const plan = demoPlan(weather, prefs);
      for (let i = 0; i < plan.length; i += 6) {
        const delta = plan.slice(i, i + 6);
        text += delta;
        send({ delta });
        await sleep(12);
      }
    } else {
      for await (const delta of streamChat(cfg, messages)) {
        text += delta;
        send({ delta });
      }
    }
  } catch (err) {
    send({ error: err.message });
    send({ done: true, failed: true });
    res.end();
    return;
  }

  // 3. 落库：有 Supabase 就写，没有就进内存
  const saved = await saveOutfit({
    city: weather.city,
    weatherText: weatherLine(weather),
    userPreference: [prefs.occasion, prefs.style, prefs.sensitivity].filter(Boolean).join(' / '),
    outfitResult: text,
    modelName: useDemo ? `${cfg.label}（示例模式）` : `${cfg.label} · ${cfg.model}`,
  }).catch((err) => ({ saved: false, reason: err.message }));

  send({ done: true, mode: useDemo ? 'demo' : 'model', saved: Boolean(saved.saved), saveNote: saved.reason || '' });
  res.end();
}
