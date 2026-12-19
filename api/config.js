import { listModels } from '../lib/llm.js';
import { storeStatus } from '../lib/store.js';

// 轻量配置查询：前端据此标注哪些模型已配置密钥
export default async function handler(req, res) {
  res.status(200).json({ models: listModels(), store: storeStatus() });
}
