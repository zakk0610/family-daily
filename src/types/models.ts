export type ExpenseCategory =
  | 'fresh'
  | 'frozen'
  | 'snacks'
  | 'household'
  | 'kids'
  | 'dining'
  | 'transport'
  | 'bills'
  | 'medical'
  | 'other';

export type IncomeCategory = 'salary' | 'bonus' | 'reimburse' | 'other_income';

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  color: string;
  softBg: string;
  textColor: string;
  isFoodDefault: boolean;
}

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'fresh', label: '生鮮食材', color: '#D68C84', softBg: '#FAF0EE', textColor: '#B8665E', isFoodDefault: true },
  { id: 'frozen', label: '冷凍熟食', color: '#8FA7B3', softBg: '#EEF3F6', textColor: '#56707D', isFoodDefault: true },
  { id: 'snacks', label: '零食飲料', color: '#D4AE6E', softBg: '#FBF5E6', textColor: '#9A7437', isFoodDefault: true },
  { id: 'household', label: '日用耗材', color: '#7E9A84', softBg: '#EEF4EF', textColor: '#56725C', isFoodDefault: false },
  { id: 'kids', label: '育兒教育', color: '#C69FB0', softBg: '#F7EFF3', textColor: '#8A5B70', isFoodDefault: false },
  { id: 'dining', label: '外食餐飲', color: '#C49A7B', softBg: '#F6EFE9', textColor: '#8C6244', isFoodDefault: false },
  { id: 'transport', label: '交通加油', color: '#9BA8B4', softBg: '#EFF2F5', textColor: '#5B6B7A', isFoodDefault: false },
  { id: 'bills', label: '水電帳單', color: '#A59E8C', softBg: '#F3F1EC', textColor: '#6D6756', isFoodDefault: false },
  { id: 'medical', label: '醫療保健', color: '#B58E8E', softBg: '#F7EFEF', textColor: '#875A5A', isFoodDefault: false },
  { id: 'other', label: '其他支出', color: '#B0A398', softBg: '#F3EFEA', textColor: '#6F6258', isFoodDefault: false },
];

export const INCOME_CATEGORIES: Array<{ id: IncomeCategory; label: string; color: string }> = [
  { id: 'salary', label: '薪資收入', color: '#7E9A84' },
  { id: 'bonus', label: '獎金津貼', color: '#8FA7B3' },
  { id: 'reimburse', label: '代購收款', color: '#D4AE6E' },
  { id: 'other_income', label: '其他收入', color: '#A59E8C' },
];

export type PaymentMethod = 'cash' | 'bank' | 'credit';

export const PAYMENT_METHODS: Array<{ id: PaymentMethod; label: string }> = [
  { id: 'cash', label: '現金' },
  { id: 'bank', label: '銀行' },
  { id: 'credit', label: '信用卡' },
];

export type TransactionType = 'expense' | 'income';

export interface SimpleTransaction {
  id: string;
  householdId: string;
  type: TransactionType;
  date: string;
  title: string;
  amount: number;
  method: PaymentMethod;
  category: ExpenseCategory | IncomeCategory;
  payer: string;
  note?: string;
  createdAt: string;
}

export type FoodIconKey =
  | 'milk'
  | 'avocado'
  | 'egg'
  | 'beef'
  | 'cabbage'
  | 'strawberry'
  | 'tofu'
  | 'dumpling'
  | 'bread'
  | 'snack'
  | 'drink'
  | 'box';

export interface StorageZone {
  id: string;
  name: string;
  shortName: string;
  kind: 'fridge' | 'freezer' | 'produce' | 'door' | 'pantry' | 'custom';
  defaultDays: number;
  order: number;
}

export type InventoryStatus = 'plenty' | 'half' | 'consumed' | 'wasted';

export interface InventoryItem {
  id: string;
  householdId: string;
  name: string;
  zoneId: string;
  quantityLabel: string;
  expiryDate: string;
  addedDate: string;
  opened: boolean;
  status: InventoryStatus;
  price?: number;
  receiptId?: string;
  photoDataUrl?: string;
  icon: FoodIconKey;
  note?: string;
  updatedAt: string;
}

export interface ReceiptLineItem {
  id: string;
  name: string;
  originalPrice: number;
  discount: number;
  finalPrice: number;
  category: ExpenseCategory;
  isFood: boolean;
  isProxyBuy: boolean;
  proxyNote?: string;
  suggestedZoneId?: string;
  suggestedDays?: number;
  icon?: FoodIconKey;
  addedToInventory?: boolean;
}

export interface ReceiptRecord {
  id: string;
  householdId: string;
  storeName: string;
  date: string;
  payer: string;
  method: PaymentMethod;
  totalPaid: number;
  familyTotal: number;
  proxyTotal: number;
  items: ReceiptLineItem[];
  photoDataUrl?: string;
  createdAt: string;
}

// === Phase 2: Kids Points (7-day cumulative) + Copying Penalties + Family/After-School Calendar ===

export interface ChildProfile {
  id: string;
  name: string;
  gradeLabel?: string; // e.g. 小三、小一
  color: string; // Morandi accent color
  carryOverBalance: number; // Balance rolled over from last settled 7-day cycle
}

export interface PointEntry {
  id: string;
  childId: string;
  date: string; // YYYY-MM-DD
  delta: number; // positive = earned, negative = spent/deducted
  reason: string;
  actor: string; // 媽媽 / 爸爸
  settledCycleId?: string; // null/undefined = current open 7-day cycle
  createdAt: string;
}

export interface PointSettlement {
  id: string;
  childId: string;
  cycleLabel: string; // e.g. "12/15 ~ 12/21"
  settledDate: string;
  openingBalance: number;
  earned: number;
  spent: number;
  closingBalance: number; // Automatically rolls forward as next openingBalance
}

export interface PenaltyLog {
  date: string;
  amount: number;
  actor: string;
}

export interface PenaltyDebt {
  id: string;
  childId: string;
  title: string; // e.g. "國語第六課生字"
  unit: string; // e.g. "遍", "行", "頁"
  totalAmount: number;
  doneAmount: number;
  reason?: string;
  createdDate: string;
  completedDate?: string;
  logs: PenaltyLog[];
}

export type ClassSlotKind = 'school' | 'afterschool' | 'talent' | 'pickup';

export interface WeeklyClassSlot {
  id: string;
  childId: string;
  dayOfWeek: number; // 0 = Sun, 1 = Mon ... 6 = Sat
  startTime: string; // "07:50"
  endTime?: string; // "12:00"
  title: string; // e.g. "國小半天課", "快樂安親班", "兒童美語"
  kind: ClassSlotKind;
  assignee?: string; // e.g. "安親班老師接", "爸爸接", "媽媽送"
  note?: string;
}

export type FamilyEventKind = 'family' | 'override' | 'school_notice';

export interface FamilyEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string; // "16:00"
  title: string;
  kind: FamilyEventKind;
  childId?: string; // optional link to a child
  assignee?: string; // e.g. "爸爸接", "全家"
  note?: string;
}

export interface HouseholdConfig {
  id: string;
  name: string;
  inviteCode: string;
  members: string[];
  monthlyBudget: number;
  weeklySettlementDay: number; // 0 = Sunday ... 6 = Saturday
  enabledModules: {
    fridge: boolean;
    bookkeeping: boolean;
    kidsPoints: boolean;
    copyingPenalties: boolean;
    familyCalendar: boolean;
  };
}

export interface HouseholdSnapshot {
  version: number;
  storageMode: 'local' | 'cloud';
  household: HouseholdConfig;
  transactions: SimpleTransaction[];
  zones: StorageZone[];
  inventory: InventoryItem[];
  receipts: ReceiptRecord[];
  children: ChildProfile[];
  pointEntries: PointEntry[];
  settlements: PointSettlement[];
  penaltyDebts: PenaltyDebt[];
  weeklySchedules: WeeklyClassSlot[];
  familyEvents: FamilyEvent[];
}
