import { getWeather, toModelWeather, weatherLine } from '../lib/weather.js';

export default async function handler(req, res) {
  const city = req.query?.city || new URL(req.url, 'http://localhost').searchParams.get('city');
  try {
    const weather = await getWeather(city);
    res.status(200).json({ ok: true, weather, line: weatherLine(weather), model: toModelWeather(weather) });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
}
