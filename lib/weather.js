// 天气接口封装：请求 wttr.in（免密钥），只保留穿搭需要的字段
const WEATHER_BASE = process.env.WEATHER_BASE || 'https://wttr.in';
const TIMEOUT_MS = Number(process.env.WEATHER_TIMEOUT_MS || 8000);

// wttr.in 的 lang=zh 在中部气象站上仍返回英文描述，这里做一层常见天气现象映射
const DESC_ZH = [
  [/thundery|thunder/i, '雷阵雨'],
  [/heavy rain|torrential/i, '大雨'],
  [/light rain|patchy rain| drizzle/i, '小雨'],
  [/rain|shower/i, '雨'],
  [/heavy snow|blizzard/i, '大雪'],
  [/light snow|patchy snow|snow/i, '雪'],
  [/sleet|freezing/i, '雨夹雪'],
  [/mist|fog/i, '雾'],
  [/haze|smoky|smoke/i, '霾'],
  [/overcast/i, '阴'],
  [/cloudy/i, '多云'],
  [/partly/i, '晴间多云'],
  [/sunny|clear/i, '晴'],
];

function toZh(desc) {
  const text = String(desc || '').trim();
  for (const [re, zh] of DESC_ZH) if (re.test(text)) return zh;
  return text || '未知';
}

export class WeatherError extends Error {}

export async function getWeather(city) {
  const name = String(city || '').trim();
  if (!name) throw new WeatherError('请先填城市');

  const url = `${WEATHER_BASE}/${encodeURIComponent(name)}?format=j1&lang=zh`;
  let res;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': 'ai-weather-outfit/1.0' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new WeatherError(`天气接口请求失败（${err.name === 'TimeoutError' ? '超时' : err.message}）`);
  }
  if (!res.ok) throw new WeatherError(`天气接口返回 ${res.status}，城市名试试拼音`);

  let data;
  try {
    data = await res.json();
  } catch {
    throw new WeatherError('天气接口返回内容无法解析，城市名试试拼音');
  }

  const cur = data.current_condition?.[0];
  const today = data.weather?.[0];
  if (!cur || !today) throw new WeatherError('天气接口没有返回当天数据，城市名试试拼音');

  // 当天剩余时段的降雨/降雪概率取最大值，比只看当前时刻更有参考价值
  const hourly = Array.isArray(today.hourly) ? today.hourly : [];
  const maxOf = (key) => (hourly.length ? Math.max(...hourly.map((h) => Number(h[key] || 0))) : 0);

  const area = data.nearest_area?.[0];

  return {
    city: name,
    area: area?.areaName?.[0]?.value || '',
    region: area?.region?.[0]?.value || '',
    observedAt: cur.observation_time || '',
    tempC: Number(cur.temp_C),
    feelsLikeC: Number(cur.FeelsLikeC),
    desc: toZh(cur.weatherDesc?.[0]?.value),
    descEn: (cur.weatherDesc?.[0]?.value || '').trim(),
    humidity: Number(cur.humidity),
    windKmph: Number(cur.windspeedKmph),
    windDir: cur.winddir16Point || '',
    uvIndex: Number(cur.uvIndex),
    visibility: Number(cur.visibility),
    precipMM: Number(cur.precipMM),
    today: {
      minC: Number(today.mintempC),
      maxC: Number(today.maxtempC),
      avgC: Number(today.avgtempC),
      snowCm: Number(today.totalSnow_cm || 0),
      chanceOfRain: maxOf('chanceofrain'),
      chanceOfSnow: maxOf('chanceofsnow'),
    },
    source: 'wttr.in',
    fetchedAt: new Date().toISOString(),
  };
}

// 给模型看的精简版：字段少、单位明确，避免把上百 KB 原始 JSON 塞进上下文
export function toModelWeather(w) {
  return {
    城市: w.city,
    天气: w.desc,
    当前温度: `${w.tempC}℃`,
    体感温度: `${w.feelsLikeC}℃`,
    今日温度区间: `${w.today.minC}~${w.today.maxC}℃`,
    湿度: `${w.humidity}%`,
    风速: `${w.windDir} ${w.windKmph}km/h`,
    紫外线指数: w.uvIndex,
    降雨概率: `${w.today.chanceOfRain}%`,
    降雪概率: `${w.today.chanceOfSnow}%`,
    数据时间: w.observedAt,
  };
}

export function weatherLine(w) {
  const parts = [`${w.desc} ${w.tempC}℃`, `体感 ${w.feelsLikeC}℃`, `${w.windDir}风 ${w.windKmph}km/h`];
  if (w.today.chanceOfRain) parts.push(`降雨 ${w.today.chanceOfRain}%`);
  return parts.join('，');
}
