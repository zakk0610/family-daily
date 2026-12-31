export interface ParsedExpiryResult {
  isoDate: string; // YYYY-MM-DD
  detectedFormat: string;
  rawMatched: string;
  note?: string;
}

const MONTH_MAP: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function validYmd(y: number, m: number, d: number): string | null {
  if (y < 2020 || y > 2045 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/**
 * Parses common Taiwan / Japan / Western expiry date prints:
 * - 西元: 2027.01.18, 2027/01/18, 2027-01-18, 20270118
 * - 台灣民國年: 116.01.18, 116/01/18, 民國116年1月18日
 * - 日文/縮寫兩位年份: 27.01.18, 賞味期限 27.02.10
 * - 歐美月份英文: EXP 18 JAN 27, BB 05 MAR 2027, JAN 18 2027
 * - 製造日 + 保存天數/月數: MFG 2026.12.20 保存期限 90天 / 6個月
 */
export function parseExpiryDateText(input: string): ParsedExpiryResult | null {
  const text = input.trim().replace(/年|月/g, '.').replace(/日/g, '');

  // 1. MFG / 製造 + 保存期限 N 天/月
  const mfgMatch = text.match(/(?:製造|MFG|PROD)[^0-9]*(\d{3,4})[./-](\d{1,2})[./-](\d{1,2})/i);
  const shelfDaysMatch = text.match(/(?:保存期限|效期|保質期)[^0-9]*(\d+)\s*(天|日|個月|月|年)/);
  if (mfgMatch && shelfDaysMatch) {
    let y = Number(mfgMatch[1]);
    if (y < 200) y += 1911;
    const m = Number(mfgMatch[2]);
    const d = Number(mfgMatch[3]);
    const base = new Date(y, m - 1, d);
    const amount = Number(shelfDaysMatch[1]);
    const unit = shelfDaysMatch[2];
    if (unit === '天' || unit === '日') base.setDate(base.getDate() + amount);
    else if (unit === '個月' || unit === '月') base.setMonth(base.getMonth() + amount);
    else if (unit === '年') base.setFullYear(base.getFullYear() + amount);
    const iso = validYmd(base.getFullYear(), base.getMonth() + 1, base.getDate());
    if (iso) {
      return {
        isoDate: iso,
        detectedFormat: '製造日＋保存期限換算',
        rawMatched: `${mfgMatch[0]} + ${amount}${unit}`,
        note: `已依製造日自動加上 ${amount}${unit}`,
      };
    }
  }

  // 2. 4-digit year YYYY.MM.DD / YYYY/MM/DD / YYYY-MM-DD
  const y4 = text.match(/(20\d{2})[./\-\s](\d{1,2})[./\-\s](\d{1,2})/);
  if (y4) {
    const iso = validYmd(Number(y4[1]), Number(y4[2]), Number(y4[3]));
    if (iso) {
      return { isoDate: iso, detectedFormat: '西元 YYYY.MM.DD', rawMatched: y4[0] };
    }
  }

  // 3. Compact 8 digits YYYYMMDD
  const y8 = text.match(/\b(20\d{2})(\d{2})(\d{2})\b/);
  if (y8) {
    const iso = validYmd(Number(y8[1]), Number(y8[2]), Number(y8[3]));
    if (iso) {
      return { isoDate: iso, detectedFormat: '西元 YYYYMMDD', rawMatched: y8[0] };
    }
  }

  // 4. Taiwan ROC year (110~135) e.g., 116.01.18 or 116/01/18
  const roc = text.match(/\b(1[1-3]\d)[./-](\d{1,2})[./-](\d{1,2})\b/);
  if (roc) {
    const y = Number(roc[1]) + 1911;
    const iso = validYmd(y, Number(roc[2]), Number(roc[3]));
    if (iso) {
      return {
        isoDate: iso,
        detectedFormat: '台灣民國年自動換算',
        rawMatched: roc[0],
        note: `民國 ${roc[1]} 年 = 西元 ${y} 年`,
      };
    }
  }

  // 5. Western DD MON YY(YY) e.g., 18 JAN 27 or 05 MAR 2027
  const eng1 = text.toUpperCase().match(/\b(\d{1,2})\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[\s,./-]*(\d{2,4})\b/);
  if (eng1) {
    const d = Number(eng1[1]);
    const m = MONTH_MAP[eng1[2]];
    let y = Number(eng1[3]);
    if (y < 100) y += 2000;
    const iso = validYmd(y, m, d);
    if (iso) {
      return { isoDate: iso, detectedFormat: '歐美英文月格式', rawMatched: eng1[0] };
    }
  }

  // 6. Western MON DD YY(YY)
  const eng2 = text.toUpperCase().match(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[\s./-]+(\d{1,2})[\s,./-]+(\d{2,4})\b/);
  if (eng2) {
    const m = MONTH_MAP[eng2[1]];
    const d = Number(eng2[2]);
    let y = Number(eng2[3]);
    if (y < 100) y += 2000;
    const iso = validYmd(y, m, d);
    if (iso) {
      return { isoDate: iso, detectedFormat: '美式月日年格式', rawMatched: eng2[0] };
    }
  }

  // 7. Two-digit year YY.MM.DD (common in Japan 賞味期限 27.01.18)
  const y2 = text.match(/\b(2[5-9]|3\d)[./-](\d{1,2})[./-](\d{1,2})\b/);
  if (y2) {
    const y = 2000 + Number(y2[1]);
    const iso = validYmd(y, Number(y2[2]), Number(y2[3]));
    if (iso) {
      return { isoDate: iso, detectedFormat: '日系／兩位年份 YY.MM.DD', rawMatched: y2[0] };
    }
  }

  // 8. DD/MM/YYYY
  const dmy = text.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/);
  if (dmy) {
    const iso = validYmd(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
    if (iso) {
      return { isoDate: iso, detectedFormat: '日/月/西元年', rawMatched: dmy[0] };
    }
  }

  return null;
}

export function daysUntil(isoDate: string): number {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1).getTime();
  return Math.round((target - startToday) / 86400000);
}

export function formatShortZhDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${Number(m)}/${Number(d)}`;
}
