import {
  ChildProfile,
  FamilyEvent,
  HouseholdSnapshot,
  InventoryItem,
  PAYMENT_METHODS,
  PaymentMethod,
  PenaltyDebt,
  PointEntry,
  PointSettlement,
  ReceiptRecord,
  SimpleTransaction,
  StorageZone,
  WeeklyClassSlot,
} from '../types/models';

export interface DataRepository {
  readonly mode: 'local' | 'cloud';
  load(): HouseholdSnapshot;
  save(snapshot: HouseholdSnapshot): void;
  exportJson(snapshot: HouseholdSnapshot): string;
  exportTransactionsCsv(snapshot: HouseholdSnapshot): string;
  importJson(raw: string): HouseholdSnapshot;
  getApiKey(): string;
  setApiKey(key: string): void;
}

const STORAGE_KEY = 'family_daily_household_v5';
const API_KEY_STORAGE = 'family_daily_gemini_key_v1';

function addDays(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function methodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((m) => m.id === method)?.label || '現金';
}

export function createSeedSnapshot(): HouseholdSnapshot {
  const today = new Date();
  const todayStr = addDays(today, 0);

  const zones: StorageZone[] = [
    { id: 'z-fridge', name: '冷藏主層', shortName: '冷藏', kind: 'fridge', defaultDays: 7, order: 1 },
    { id: 'z-freezer', name: '冷凍庫', shortName: '冷凍', kind: 'freezer', defaultDays: 45, order: 2 },
    { id: 'z-produce', name: '蔬果室', shortName: '蔬果室', kind: 'produce', defaultDays: 5, order: 3 },
    { id: 'z-door', name: '冰箱門邊', shortName: '門邊', kind: 'door', defaultDays: 14, order: 4 },
    { id: 'z-pantry', name: '常溫零食櫃', shortName: '零食櫃', kind: 'pantry', defaultDays: 90, order: 5 },
  ];

  const inventory: InventoryItem[] = [
    { id: 'inv-1', householdId: 'hh-demo-01', name: '小農全脂鮮乳 936ml', zoneId: 'z-door', quantityLabel: '1 瓶', expiryDate: addDays(today, 1), addedDate: addDays(today, -4), opened: true, status: 'half', price: 118, receiptId: 'rcp-2', icon: 'milk', note: '已開封，早餐喝掉', updatedAt: todayStr },
    { id: 'inv-2', householdId: 'hh-demo-01', name: '進口哈斯酪梨', zoneId: 'z-produce', quantityLabel: '2 顆', expiryDate: addDays(today, 2), addedDate: addDays(today, -3), opened: false, status: 'plenty', price: 149, receiptId: 'rcp-1', icon: 'avocado', note: '已轉深綠熟成', updatedAt: todayStr },
    { id: 'inv-3', householdId: 'hh-demo-01', name: '人道飼養土雞蛋', zoneId: 'z-fridge', quantityLabel: '10 顆', expiryDate: addDays(today, 3), addedDate: addDays(today, -8), opened: true, status: 'half', price: 165, receiptId: 'rcp-2', icon: 'egg', updatedAt: todayStr },
    { id: 'inv-4', householdId: 'hh-demo-01', name: '日本高山高麗菜', zoneId: 'z-produce', quantityLabel: '半顆', expiryDate: addDays(today, 4), addedDate: addDays(today, -2), opened: true, status: 'half', price: 89, receiptId: 'rcp-2', icon: 'cabbage', updatedAt: todayStr },
    { id: 'inv-5', householdId: 'hh-demo-01', name: '好市多無骨牛小排（分裝）', zoneId: 'z-freezer', quantityLabel: '3 袋', expiryDate: addDays(today, 42), addedDate: addDays(today, -3), opened: false, status: 'plenty', price: 1180, receiptId: 'rcp-1', icon: 'beef', note: '大盒已拆成 4 袋分裝', updatedAt: todayStr },
    { id: 'inv-6', householdId: 'hh-demo-01', name: '有機板豆腐', zoneId: 'z-fridge', quantityLabel: '2 盒', expiryDate: addDays(today, 5), addedDate: addDays(today, -1), opened: false, status: 'plenty', price: 68, receiptId: 'rcp-2', icon: 'tofu', updatedAt: todayStr },
    { id: 'inv-7', householdId: 'hh-demo-01', name: '阿嬤手工紫蘇梅', zoneId: 'z-door', quantityLabel: '1 罐', expiryDate: addDays(today, 90), addedDate: addDays(today, -6), opened: true, status: 'plenty', icon: 'box', updatedAt: todayStr },
    { id: 'inv-8', householdId: 'hh-demo-01', name: '手作高麗菜豬肉水餃', zoneId: 'z-freezer', quantityLabel: '1 袋', expiryDate: addDays(today, 30), addedDate: addDays(today, -5), opened: false, status: 'plenty', price: 299, icon: 'dumpling', updatedAt: todayStr },
    { id: 'inv-9', householdId: 'hh-demo-01', name: '無調味綜合堅果桶', zoneId: 'z-pantry', quantityLabel: '1 桶', expiryDate: addDays(today, 65), addedDate: addDays(today, -10), opened: true, status: 'half', price: 549, receiptId: 'rcp-1', icon: 'snack', updatedAt: todayStr },
  ];

  const receipts: ReceiptRecord[] = [
    {
      id: 'rcp-1',
      householdId: 'hh-demo-01',
      storeName: '好市多 Costco',
      date: addDays(today, -3),
      payer: '媽媽',
      method: 'credit',
      totalPaid: 4326,
      familyTotal: 3537,
      proxyTotal: 789,
      createdAt: addDays(today, -3),
      items: [
        { id: 'l-1', name: '美國特選無骨牛小排', originalPrice: 1580, discount: 100, finalPrice: 1480, category: 'fresh', isFood: true, isProxyBuy: false, icon: 'beef', addedToInventory: true },
        { id: 'l-2', name: '科克蘭三層抽取衛生紙 24入', originalPrice: 389, discount: 0, finalPrice: 389, category: 'household', isFood: false, isProxyBuy: false },
        { id: 'l-3', name: '科克蘭冷凍綜合莓果', originalPrice: 459, discount: 0, finalPrice: 459, category: 'frozen', isFood: true, isProxyBuy: false, icon: 'strawberry', addedToInventory: true },
        { id: 'l-4', name: '無調味綜合堅果桶', originalPrice: 619, discount: 70, finalPrice: 549, category: 'snacks', isFood: true, isProxyBuy: false, icon: 'snack', addedToInventory: true },
        { id: 'l-5', name: '進口哈斯酪梨 5入', originalPrice: 369, discount: 0, finalPrice: 369, category: 'fresh', isFood: true, isProxyBuy: false, icon: 'avocado', addedToInventory: true },
        { id: 'l-6', name: '兒童綜合維他命軟糖', originalPrice: 291, discount: 0, finalPrice: 291, category: 'kids', isFood: false, isProxyBuy: false },
        { id: 'l-7', name: '科克蘭葉黃素膠囊（婆婆代買）', originalPrice: 889, discount: 100, finalPrice: 789, category: 'other', isFood: false, isProxyBuy: true, proxyNote: '婆婆代購' },
      ],
    },
    {
      id: 'rcp-2',
      householdId: 'hh-demo-01',
      storeName: '全聯福利中心',
      date: addDays(today, -1),
      payer: '爸爸',
      method: 'cash',
      totalPaid: 658,
      familyTotal: 658,
      proxyTotal: 0,
      createdAt: addDays(today, -1),
      items: [
        { id: 'l-21', name: '小農全脂鮮乳 936ml', originalPrice: 118, discount: 0, finalPrice: 118, category: 'fresh', isFood: true, isProxyBuy: false, icon: 'milk', addedToInventory: true },
        { id: 'l-22', name: '人道飼養土雞蛋', originalPrice: 165, discount: 0, finalPrice: 165, category: 'fresh', isFood: true, isProxyBuy: false, icon: 'egg', addedToInventory: true },
        { id: 'l-23', name: '日本高山高麗菜', originalPrice: 89, discount: 0, finalPrice: 89, category: 'fresh', isFood: true, isProxyBuy: false, icon: 'cabbage', addedToInventory: true },
        { id: 'l-24', name: '有機板豆腐 x2', originalPrice: 68, discount: 0, finalPrice: 68, category: 'fresh', isFood: true, isProxyBuy: false, icon: 'tofu', addedToInventory: true },
        { id: 'l-25', name: '植物性洗碗精補充包', originalPrice: 129, discount: 10, finalPrice: 119, category: 'household', isFood: false, isProxyBuy: false },
        { id: 'l-26', name: '日式無糖綠茶 2瓶', originalPrice: 99, discount: 0, finalPrice: 99, category: 'snacks', isFood: true, isProxyBuy: false, icon: 'drink' },
      ],
    },
  ];

  const transactions: SimpleTransaction[] = [
    { id: 'tx-1', householdId: 'hh-demo-01', type: 'income', date: addDays(today, -5), title: '本月薪資／家庭公積金', amount: 45000, method: 'bank', category: 'salary', payer: '共同', createdAt: addDays(today, -5) },
    { id: 'tx-2', householdId: 'hh-demo-01', type: 'expense', date: addDays(today, -4), title: '國小安親班月費', amount: 8500, method: 'bank', category: 'kids', payer: '媽媽', createdAt: addDays(today, -4) },
    { id: 'tx-3', householdId: 'hh-demo-01', type: 'expense', date: addDays(today, -2), title: '全家週末早午餐', amount: 680, method: 'credit', category: 'dining', payer: '爸爸', createdAt: addDays(today, -2) },
    { id: 'tx-4', householdId: 'hh-demo-01', type: 'expense', date: addDays(today, -1), title: '中油加油', amount: 1250, method: 'cash', category: 'transport', payer: '爸爸', createdAt: addDays(today, -1) },
  ];

  // Phase 2 realistic Taiwan elementary-school family seed data
  const children: ChildProfile[] = [
    { id: 'kid-1', name: '小樂', gradeLabel: '國小三年級', color: '#D68C84', carryOverBalance: 12 },
    { id: 'kid-2', name: '小晴', gradeLabel: '國小一年級', color: '#7E9A84', carryOverBalance: 8 },
  ];

  const pointEntries: PointEntry[] = [
    { id: 'pe-1', childId: 'kid-1', date: addDays(today, -3), delta: 2, reason: '準時寫完作業', actor: '媽媽', createdAt: addDays(today, -3) },
    { id: 'pe-2', childId: 'kid-1', date: addDays(today, -2), delta: 1, reason: '主動整理書包', actor: '媽媽', createdAt: addDays(today, -2) },
    { id: 'pe-3', childId: 'kid-1', date: addDays(today, -1), delta: 2, reason: '幫忙收衣服', actor: '爸爸', createdAt: addDays(today, -1) },
    { id: 'pe-4', childId: 'kid-1', date: addDays(today, -1), delta: -3, reason: '兌換看卡通 30 分鐘', actor: '爸爸', createdAt: addDays(today, -1) },
    { id: 'pe-5', childId: 'kid-1', date: todayStr, delta: 2, reason: '準時寫完作業', actor: '媽媽', createdAt: todayStr },
    { id: 'pe-6', childId: 'kid-2', date: addDays(today, -2), delta: 2, reason: '自己刷牙準時睡覺', actor: '媽媽', createdAt: addDays(today, -2) },
    { id: 'pe-7', childId: 'kid-2', date: todayStr, delta: 1, reason: '乖乖吃光青菜', actor: '媽媽', createdAt: todayStr },
  ];

  const settlements: PointSettlement[] = [
    {
      id: 'st-1',
      childId: 'kid-1',
      cycleLabel: `${addDays(today, -13).slice(5)} ~ ${addDays(today, -7).slice(5)}`,
      settledDate: addDays(today, -7),
      openingBalance: 6,
      earned: 11,
      spent: 5,
      closingBalance: 12,
    },
    {
      id: 'st-2',
      childId: 'kid-2',
      cycleLabel: `${addDays(today, -13).slice(5)} ~ ${addDays(today, -7).slice(5)}`,
      settledDate: addDays(today, -7),
      openingBalance: 4,
      earned: 7,
      spent: 3,
      closingBalance: 8,
    },
  ];

  const penaltyDebts: PenaltyDebt[] = [
    {
      id: 'pd-1',
      childId: 'kid-1',
      title: '國語第六課生字抄寫',
      unit: '遍',
      totalAmount: 20,
      doneAmount: 8,
      reason: '沒帶聯絡簿回家',
      createdDate: addDays(today, -2),
      logs: [
        { date: addDays(today, -2), amount: 5, actor: '媽媽' },
        { date: addDays(today, -1), amount: 3, actor: '爸爸' },
      ],
    },
    {
      id: 'pd-2',
      childId: 'kid-2',
      title: '注音符號訂正練習',
      unit: '行',
      totalAmount: 10,
      doneAmount: 4,
      reason: '寫作業分心',
      createdDate: addDays(today, -1),
      logs: [{ date: addDays(today, -1), amount: 4, actor: '媽媽' }],
    },
  ];

  const weeklySchedules: WeeklyClassSlot[] = [
    // Mon-Fri common school + afterschool for 小樂 (G3: Mon/Tue/Thu full day 16:00, Wed/Fri half day 12:00)
    { id: 'ws-1', childId: 'kid-1', dayOfWeek: 1, startTime: '07:50', endTime: '16:00', title: '國小全天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-2', childId: 'kid-1', dayOfWeek: 1, startTime: '16:00', endTime: '18:30', title: '快樂安親班', kind: 'afterschool', assignee: '安親班接 → 媽媽18:30接' },
    { id: 'ws-3', childId: 'kid-1', dayOfWeek: 2, startTime: '07:50', endTime: '16:00', title: '國小全天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-4', childId: 'kid-1', dayOfWeek: 2, startTime: '16:30', endTime: '18:30', title: '兒童美語班', kind: 'talent', assignee: '安親班轉送 → 爸爸18:30接' },
    { id: 'ws-5', childId: 'kid-1', dayOfWeek: 3, startTime: '07:50', endTime: '12:00', title: '國小半天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-6', childId: 'kid-1', dayOfWeek: 3, startTime: '12:00', endTime: '18:30', title: '快樂安親班（含午餐）', kind: 'afterschool', assignee: '安親班校門口接 → 媽媽18:30接' },
    { id: 'ws-7', childId: 'kid-1', dayOfWeek: 4, startTime: '07:50', endTime: '16:00', title: '國小全天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-8', childId: 'kid-1', dayOfWeek: 4, startTime: '16:00', endTime: '18:30', title: '快樂安親班', kind: 'afterschool', assignee: '媽媽18:30接' },
    { id: 'ws-9', childId: 'kid-1', dayOfWeek: 5, startTime: '07:50', endTime: '12:00', title: '國小半天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-10', childId: 'kid-1', dayOfWeek: 5, startTime: '12:00', endTime: '18:00', title: '安親班＋畫畫才藝', kind: 'talent', assignee: '爸爸18:00接' },
    // 小晴 (G1: Tue full day 16:00, Mon/Wed/Thu/Fri half day 12:00)
    { id: 'ws-11', childId: 'kid-2', dayOfWeek: 1, startTime: '07:50', endTime: '12:00', title: '國小半天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-12', childId: 'kid-2', dayOfWeek: 1, startTime: '12:00', endTime: '18:30', title: '快樂安親班', kind: 'afterschool', assignee: '安親班接 → 媽媽18:30接' },
    { id: 'ws-13', childId: 'kid-2', dayOfWeek: 2, startTime: '07:50', endTime: '16:00', title: '國小全天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-14', childId: 'kid-2', dayOfWeek: 2, startTime: '16:00', endTime: '18:30', title: '快樂安親班', kind: 'afterschool', assignee: '爸爸18:30接' },
    { id: 'ws-15', childId: 'kid-2', dayOfWeek: 3, startTime: '07:50', endTime: '12:00', title: '國小半天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-16', childId: 'kid-2', dayOfWeek: 3, startTime: '12:00', endTime: '18:30', title: '快樂安親班', kind: 'afterschool', assignee: '媽媽18:30接' },
    { id: 'ws-17', childId: 'kid-2', dayOfWeek: 4, startTime: '07:50', endTime: '12:00', title: '國小半天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-18', childId: 'kid-2', dayOfWeek: 4, startTime: '12:00', endTime: '18:30', title: '快樂安親班', kind: 'afterschool', assignee: '媽媽18:30接' },
    { id: 'ws-19', childId: 'kid-2', dayOfWeek: 5, startTime: '07:50', endTime: '12:00', title: '國小半天課', kind: 'school', assignee: '爸爸送' },
    { id: 'ws-20', childId: 'kid-2', dayOfWeek: 5, startTime: '12:00', endTime: '18:00', title: '快樂安親班', kind: 'afterschool', assignee: '爸爸18:00接' },
    { id: 'ws-21', childId: 'kid-1', dayOfWeek: 6, startTime: '10:00', endTime: '11:30', title: '週末游泳課', kind: 'talent', assignee: '爸爸陪同' },
  ];

  const familyEvents: FamilyEvent[] = [
    { id: 'fe-1', date: todayStr, time: '17:30', title: '安親班提早接（看牙醫塗氟）', kind: 'override', childId: 'kid-2', assignee: '媽媽接', note: '已通知安親班老師' },
    { id: 'fe-2', date: addDays(today, 2), time: '10:00', title: '全家去好市多補貨＋公園野餐', kind: 'family', assignee: '全家' },
    { id: 'fe-3', date: addDays(today, 5), time: '08:30', title: '國小期末考（週四提早放學）', kind: 'school_notice', childId: 'kid-1', assignee: '安親班接' },
  ];

  return {
    version: 5,
    storageMode: 'local',
    household: {
      id: 'hh-demo-01',
      name: '我們的小家',
      inviteCode: 'HOME-2026',
      members: ['媽媽', '爸爸'],
      monthlyBudget: 35000,
      weeklySettlementDay: 0, // Sunday
      enabledModules: {
        fridge: true,
        bookkeeping: true,
        kidsPoints: true,
        copyingPenalties: true,
        familyCalendar: true,
      },
    },
    transactions,
    zones,
    inventory,
    receipts,
    children,
    pointEntries,
    settlements,
    penaltyDebts,
    weeklySchedules,
    familyEvents,
  };
}

class LocalRepository implements DataRepository {
  readonly mode = 'local' as const;
  private memoryFallback: HouseholdSnapshot | null = null;
  private apiKeyMemory = '';

  load(): HouseholdSnapshot {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HouseholdSnapshot;
        if (parsed && Array.isArray(parsed.children) && Array.isArray(parsed.weeklySchedules)) {
          this.memoryFallback = parsed;
          return parsed;
        }
      }
    } catch {
      // Sandboxed iframe fallback
    }
    if (this.memoryFallback) return this.memoryFallback;
    const seeded = createSeedSnapshot();
    this.save(seeded);
    return seeded;
  }

  save(snapshot: HouseholdSnapshot): void {
    this.memoryFallback = snapshot;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota/sandbox issues
    }
  }

  exportJson(snapshot: HouseholdSnapshot): string {
    return JSON.stringify(snapshot, null, 2);
  }

  exportTransactionsCsv(snapshot: HouseholdSnapshot): string {
    const rows: string[][] = [['日期', '收支', '項目/店家', '分類', '金額(NT$)', '方式(現金/銀行/信用卡)', '付款人', '備註']];
    snapshot.transactions.forEach((t) => {
      rows.push([t.date, t.type === 'income' ? '收入' : '支出', t.title, t.category, String(t.amount), methodLabel(t.method), t.payer, t.note || '']);
    });
    snapshot.receipts.forEach((r) => {
      r.items.forEach((it) => {
        rows.push([
          r.date,
          it.isProxyBuy ? '代購(不計支出)' : '支出(收據拆帳)',
          `${r.storeName} - ${it.name}`,
          it.category,
          String(it.finalPrice),
          methodLabel(r.method),
          r.payer,
          it.discount > 0 ? `含折價 -${it.discount}` : '',
        ]);
      });
    });
    const escapeCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;
    return '\uFEFF' + rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
  }

  importJson(raw: string): HouseholdSnapshot {
    const parsed = JSON.parse(raw) as HouseholdSnapshot;
    if (!parsed || !parsed.household || !Array.isArray(parsed.zones)) {
      throw new Error('匯入的備份檔案格式不正確');
    }
    const seed = createSeedSnapshot();
    const merged: HouseholdSnapshot = {
      ...seed,
      ...parsed,
      children: Array.isArray(parsed.children) ? parsed.children : seed.children,
      pointEntries: Array.isArray(parsed.pointEntries) ? parsed.pointEntries : seed.pointEntries,
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : seed.settlements,
      penaltyDebts: Array.isArray(parsed.penaltyDebts) ? parsed.penaltyDebts : seed.penaltyDebts,
      weeklySchedules: Array.isArray(parsed.weeklySchedules) ? parsed.weeklySchedules : seed.weeklySchedules,
      familyEvents: Array.isArray(parsed.familyEvents) ? parsed.familyEvents : seed.familyEvents,
    };
    this.save(merged);
    return merged;
  }

  getApiKey(): string {
    try {
      return window.localStorage.getItem(API_KEY_STORAGE) || this.apiKeyMemory;
    } catch {
      return this.apiKeyMemory;
    }
  }

  setApiKey(key: string): void {
    const trimmed = key.trim();
    this.apiKeyMemory = trimmed;
    try {
      if (trimmed) window.localStorage.setItem(API_KEY_STORAGE, trimmed);
      else window.localStorage.removeItem(API_KEY_STORAGE);
    } catch {
      // Ignore
    }
  }
}

export const repository: DataRepository = new LocalRepository();
