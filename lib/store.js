// 历史记录：配置了 Supabase 就落库，没配置就用进程内数组（保证页面能演示）
import { createClient } from '@supabase/supabase-js';

const TABLE = 'outfit_history';
let client = null;
let warned = false;
const memory = [];

export function storeStatus() {
  return process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY ? 'supabase' : 'memory';
}

function sb() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return null;
  if (!client) {
    client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    });
  }
  return client;
}

export async function saveOutfit(row) {
  const record = {
    city: row.city,
    weather_text: row.weatherText,
    user_preference: row.userPreference,
    outfit_result: row.outfitResult,
    model_name: row.modelName,
    created_at: new Date().toISOString(),
  };

  const db = sb();
  if (!db) {
    memory.unshift({ id: memory.length + 1, ...record });
    return { id: null, saved: false, reason: '未配置 Supabase，仅存在内存' };
  }

  const { data, error } = await db.from(TABLE).insert(record).select('id').single();
  if (error) {
    if (!warned) {
      warned = true;
      console.warn('[supabase] 写入失败：', error.message);
    }
    memory.unshift({ id: null, ...record });
    return { id: null, saved: false, reason: error.message };
  }
  return { id: data?.id ?? null, saved: true };
}

export async function listOutfits(limit = 10) {
  const db = sb();
  if (!db) return memory.slice(0, limit);

  const { data, error } = await db
    .from(TABLE)
    .select('id,city,weather_text,user_preference,model_name,outfit_result,created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('[supabase] 读取失败：', error.message);
    return memory.slice(0, limit);
  }
  return data || [];
}
