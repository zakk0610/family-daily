import {
  ExpenseCategory,
  FoodIconKey,
  ReceiptLineItem,
  StorageZone,
} from '../types/models';
import { parseExpiryDateText, ParsedExpiryResult } from '../utils/dateParser';

export interface AnalyzedReceipt {
  storeName: string;
  date: string;
  items: ReceiptLineItem[];
  source: 'gemini' | 'sample' | 'offline-template';
  note?: string;
}

export interface AnalyzedFoodPhoto {
  name: string;
  quantityLabel: string;
  suggestedZoneId: string;
  suggestedDays: number;
  expiryDate?: string;
  icon: FoodIconKey;
  source: 'gemini' | 'sample' | 'offline-template';
  note?: string;
}

/** Compress uploaded image to small JPEG data URL so localStorage stays fast and clean */
export async function compressImageFile(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('圖片格式無法解析'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function stripDataUrlPrefix(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return { mimeType: 'image/jpeg', base64: dataUrl };
  return { mimeType: match[1], base64: match[2] };
}

function cleanJsonText(raw: string): string {
  return raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

async function callGeminiVision(apiKey: string, dataUrl: string, prompt: string): Promise<string> {
  const key = apiKey.trim();
  const { mimeType, base64 } = stripDataUrlPrefix(dataUrl);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64 } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI 辨識服務回應異常 (${res.status}) ${errText.slice(0, 120)}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('AI 未回傳有效結果');
  return cleanJsonText(text);
}

export async function testGeminiApiKey(apiKey: string): Promise<{ ok: boolean; message: string }> {
  const key = apiKey.trim();
  if (!key) return { ok: false, message: '請先貼上 Gemini API Key' };
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Reply with OK' }] }],
        generationConfig: { maxOutputTokens: 8 },
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `驗證失敗（HTTP ${res.status}），請確認 Key 是否正確` };
    }
    return { ok: true, message: '連線成功！拍實體收據、食物與效期已可直接 AI 辨識' };
  } catch {
    return { ok: false, message: '目前瀏覽環境無法連線至 Gemini（正式網址或本機瀏覽器開啟即可使用）' };
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function analyzeReceiptImage(
  dataUrl: string,
  zones: StorageZone[],
  apiKey: string
): Promise<AnalyzedReceipt> {
  const todayStr = new Date().toISOString().slice(0, 10);

  if (apiKey) {
    const zoneList = zones.map((z) => `${z.id}:${z.name}`).join(', ');
    const prompt = `你是台灣家庭記帳與冰箱管理 AI。請仔細讀取這張收據或電子發票明細照片（可能是好市多 Costco、全聯、家樂福、大潤發、超商或任何店家）。
規則：
1. 若看到促銷折價負數行（例如 -100、折扣 -50），請直接折抵回對應商品的 discount（正數）與 finalPrice，不要獨立列成負數商品。
2. category 只能是: "fresh", "frozen", "snacks", "household", "kids", "dining", "other"。
3. 若商品是食物/食材/飲料，設定 isFood=true，並從可用分區 (${zoneList}) 選最合理的 suggestedZoneId 與合理的 suggestedDays（保存天數）。
4. icon 只能是: "milk","avocado","egg","beef","cabbage","strawberry","tofu","dumpling","bread","snack","drink","box"。
回傳純 JSON：
{
  "storeName": "店家名稱",
  "date": "YYYY-MM-DD (若無日期用 ${todayStr})",
  "items": [
    {
      "name": "繁體中文簡潔品名",
      "originalPrice": 399,
      "discount": 50,
      "finalPrice": 349,
      "category": "fresh",
      "isFood": true,
      "suggestedZoneId": "z-fridge",
      "suggestedDays": 7,
      "icon": "milk"
    }
  ]
}`;

    const raw = await callGeminiVision(apiKey, dataUrl, prompt);
    const parsed = JSON.parse(raw);
    const items: ReceiptLineItem[] = (parsed.items || []).map((it: Record<string, unknown>) => {
      const orig = Math.max(0, Number(it.originalPrice ?? it.finalPrice ?? 0));
      const disc = Math.max(0, Number(it.discount ?? 0));
      const fin = Math.max(0, Number(it.finalPrice ?? orig - disc));
      return {
        id: uid('li'),
        name: String(it.name || '未命名品項'),
        originalPrice: orig,
        discount: disc,
        finalPrice: fin,
        category: (it.category as ExpenseCategory) || 'other',
        isFood: Boolean(it.isFood),
        isProxyBuy: false,
        suggestedZoneId: String(it.suggestedZoneId || zones[0]?.id || 'z-fridge'),
        suggestedDays: Number(it.suggestedDays || 7),
        icon: (it.icon as FoodIconKey) || 'box',
      };
    });
    return {
      storeName: String(parsed.storeName || '賣場消費'),
      date: String(parsed.date || todayStr),
      items,
      source: 'gemini',
    };
  }

  // No API key configured yet: return realistic editable Taiwan receipt draft so user can test full flow
  return {
    storeName: '賣場採購（示範辨識結果，可自由編修）',
    date: todayStr,
    source: 'offline-template',
    note: '目前為本機免 Key 試用模式，已先載入可編輯的拆帳範本；點首頁右上角葉子圖示進「設定」貼上 Gemini Key，即可直接對真實照片進行 AI 逐項讀取。',
    items: [
      {
        id: uid('li'),
        name: '義美全脂鮮乳 2入組',
        originalPrice: 229,
        discount: 20,
        finalPrice: 209,
        category: 'fresh',
        isFood: true,
        isProxyBuy: false,
        suggestedZoneId: zones.find((z) => z.kind === 'door')?.id || zones[0].id,
        suggestedDays: 8,
        icon: 'milk',
      },
      {
        id: uid('li'),
        name: '挪威鮭魚菲力切塊',
        originalPrice: 689,
        discount: 0,
        finalPrice: 689,
        category: 'frozen',
        isFood: true,
        isProxyBuy: false,
        suggestedZoneId: zones.find((z) => z.kind === 'freezer')?.id || zones[0].id,
        suggestedDays: 45,
        icon: 'beef',
      },
      {
        id: uid('li'),
        name: '柔膚抽取式衛生紙 12包',
        originalPrice: 299,
        discount: 30,
        finalPrice: 269,
        category: 'household',
        isFood: false,
        isProxyBuy: false,
        icon: 'box',
      },
    ],
  };
}

export async function analyzeFoodImage(
  dataUrl: string,
  zones: StorageZone[],
  apiKey: string
): Promise<AnalyzedFoodPhoto> {
  if (apiKey) {
    const zoneList = zones.map((z) => `${z.id}:${z.name}`).join(', ');
    const prompt = `你是台灣家庭冰箱食材辨識 AI。請辨識這張食物或包裝照片，同時檢查畫面上是否有印出保存期限／有效日期（支援西元、民國年、賞味期限）。
回傳純 JSON：
{
  "name": "簡潔繁體中文食材名（例：義美無糖豆漿、大湖草莓）",
  "quantityLabel": "份量（例：1 盒、1 瓶、半顆）",
  "suggestedZoneId": "從 ${zoneList} 中選一個最合適的 ID",
  "suggestedDays": 7,
  "expiryDate": "YYYY-MM-DD（若畫面上看得到有效日期就填，否則 null）",
  "icon": "milk|avocado|egg|beef|cabbage|strawberry|tofu|dumpling|bread|snack|drink|box"
}`;
    const raw = await callGeminiVision(apiKey, dataUrl, prompt);
    const parsed = JSON.parse(raw);
    return {
      name: String(parsed.name || '新食材'),
      quantityLabel: String(parsed.quantityLabel || '1 份'),
      suggestedZoneId: String(parsed.suggestedZoneId || zones[0]?.id || 'z-fridge'),
      suggestedDays: Math.max(1, Number(parsed.suggestedDays || 7)),
      expiryDate: parsed.expiryDate ? String(parsed.expiryDate) : undefined,
      icon: (parsed.icon as FoodIconKey) || 'box',
      source: 'gemini',
    };
  }

  return {
    name: '',
    quantityLabel: '1 份',
    suggestedZoneId: zones[0]?.id || 'z-fridge',
    suggestedDays: 5,
    icon: 'box',
    source: 'offline-template',
    note: '已保存你的實拍縮圖！名稱留空就能直接存檔（點首頁右上角葉子圖示進「設定」貼上 Gemini Key 可開啟 AI 自動辨識）。',
  };
}

export async function analyzeExpiryLabelImage(
  dataUrl: string,
  apiKey: string
): Promise<ParsedExpiryResult & { source: 'gemini' | 'offline-template' }> {
  if (apiKey) {
    const prompt = `請讀取這張包裝照片上印製的「有效日期／保存期限／賞味期限／EXP／Best Before」。
注意台灣商品常使用民國年（例如 116.01.18 = 2027-01-18），日本商品常用 YY.MM.DD（例如 27.01.18 = 2027-01-18），也可能是「製造日期＋保存期限 N 天/月」。
回傳純 JSON：
{
  "isoDate": "YYYY-MM-DD",
  "rawMatched": "包裝上看到的原始印字",
  "detectedFormat": "格式說明（例：台灣民國年換算）",
  "note": "補充說明（可選）"
}`;
    const raw = await callGeminiVision(apiKey, dataUrl, prompt);
    const parsed = JSON.parse(raw);
    if (parsed.isoDate) {
      return {
        isoDate: String(parsed.isoDate),
        rawMatched: String(parsed.rawMatched || parsed.isoDate),
        detectedFormat: String(parsed.detectedFormat || 'AI 視覺讀取'),
        note: parsed.note ? String(parsed.note) : undefined,
        source: 'gemini',
      };
    }
  }

  const demo = parseExpiryDateText('有效日期 116.01.18');
  return {
    ...(demo || {
      isoDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      detectedFormat: '示範辨識',
      rawMatched: '116.01.18',
    }),
    source: 'offline-template',
  };
}

export function getSampleReceipts(zones: StorageZone[]): Record<'costco' | 'pxmart' | 'carrefour', AnalyzedReceipt> {
  const todayStr = new Date().toISOString().slice(0, 10);
  const zFridge = zones.find((z) => z.kind === 'fridge')?.id || zones[0].id;
  const zFreezer = zones.find((z) => z.kind === 'freezer')?.id || zones[0].id;
  const zProduce = zones.find((z) => z.kind === 'produce')?.id || zones[0].id;
  const zDoor = zones.find((z) => z.kind === 'door')?.id || zones[0].id;
  const zPantry = zones.find((z) => z.kind === 'pantry')?.id || zones[0].id;

  return {
    costco: {
      storeName: '好市多 Costco 內湖店',
      date: todayStr,
      source: 'sample',
      items: [
        {
          id: uid('s'),
          name: '美國特選嫩肩里肌真空包',
          originalPrice: 1380,
          discount: 120,
          finalPrice: 1260,
          category: 'fresh',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zFreezer,
          suggestedDays: 45,
          icon: 'beef',
        },
        {
          id: uid('s'),
          name: '科克蘭全脂鮮乳 2瓶裝',
          originalPrice: 289,
          discount: 0,
          finalPrice: 289,
          category: 'fresh',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zDoor,
          suggestedDays: 10,
          icon: 'milk',
        },
        {
          id: uid('s'),
          name: '智利新鮮藍莓大盒',
          originalPrice: 379,
          discount: 0,
          finalPrice: 379,
          category: 'fresh',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zProduce,
          suggestedDays: 6,
          icon: 'strawberry',
        },
        {
          id: uid('s'),
          name: '冷凍日式唐揚雞 1.5kg',
          originalPrice: 469,
          discount: 60,
          finalPrice: 409,
          category: 'frozen',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zFreezer,
          suggestedDays: 90,
          icon: 'dumpling',
        },
        {
          id: uid('s'),
          name: '科克蘭廚房紙巾 12捲',
          originalPrice: 679,
          discount: 0,
          finalPrice: 679,
          category: 'household',
          isFood: false,
          isProxyBuy: false,
          icon: 'box',
        },
        {
          id: uid('s'),
          name: '北海道生吐司 2條',
          originalPrice: 249,
          discount: 0,
          finalPrice: 249,
          category: 'snacks',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zPantry,
          suggestedDays: 4,
          icon: 'bread',
        },
        {
          id: uid('s'),
          name: '幫鄰居代買・德國膠原蛋白粉',
          originalPrice: 999,
          discount: 100,
          finalPrice: 899,
          category: 'other',
          isFood: false,
          isProxyBuy: true,
          proxyNote: '鄰居代購',
          icon: 'box',
        },
      ],
    },
    pxmart: {
      storeName: '全聯福利中心',
      date: todayStr,
      source: 'sample',
      items: [
        {
          id: uid('s'),
          name: '大湖新鮮草莓 1盒',
          originalPrice: 249,
          discount: 0,
          finalPrice: 249,
          category: 'fresh',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zProduce,
          suggestedDays: 4,
          icon: 'strawberry',
        },
        {
          id: uid('s'),
          name: '非基改嫩豆腐',
          originalPrice: 36,
          discount: 0,
          finalPrice: 36,
          category: 'fresh',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zFridge,
          suggestedDays: 6,
          icon: 'tofu',
        },
        {
          id: uid('s'),
          name: '有機青江菜 2包',
          originalPrice: 78,
          discount: 10,
          finalPrice: 68,
          category: 'fresh',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zProduce,
          suggestedDays: 4,
          icon: 'cabbage',
        },
        {
          id: uid('s'),
          name: '洗衣膠囊補充包',
          originalPrice: 329,
          discount: 40,
          finalPrice: 289,
          category: 'household',
          isFood: false,
          isProxyBuy: false,
          icon: 'box',
        },
      ],
    },
    carrefour: {
      storeName: '家樂福量販店',
      date: todayStr,
      source: 'sample',
      items: [
        {
          id: uid('s'),
          name: '冷凍蔥油餅 10片入',
          originalPrice: 139,
          discount: 0,
          finalPrice: 139,
          category: 'frozen',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zFreezer,
          suggestedDays: 60,
          icon: 'dumpling',
        },
        {
          id: uid('s'),
          name: '小學生色鉛筆補充組',
          originalPrice: 215,
          discount: 0,
          finalPrice: 215,
          category: 'kids',
          isFood: false,
          isProxyBuy: false,
          icon: 'box',
        },
        {
          id: uid('s'),
          name: '燕麥奶 1L x2',
          originalPrice: 258,
          discount: 28,
          finalPrice: 230,
          category: 'snacks',
          isFood: true,
          isProxyBuy: false,
          suggestedZoneId: zDoor,
          suggestedDays: 14,
          icon: 'drink',
        },
      ],
    },
  };
}
