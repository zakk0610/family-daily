import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CalendarDays,
  ChevronRight,
  Clock,
  Leaf,
  NotebookPen,
  Package,
  Snowflake,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  HouseholdSnapshot,
  InventoryItem,
  StorageZone,
} from '../types/models';
import { daysUntil } from '../utils/dateParser';
import { BotanicalEmblem, FoodAvatar } from './FoodIllustrations';

interface HomeViewProps {
  snapshot: HouseholdSnapshot;
  onSelectItem: (item: InventoryItem) => void;
  onGoToFridge: () => void;
  onGoToLedger: () => void;
  onGoToKids: () => void;
  onGoToCalendar: () => void;
  onOpenSettings: () => void;
  onOpenCapture: (mode: 'receipt' | 'food' | 'expiry') => void;
  onQuickPenaltyStep: (debtId: string, amount: number) => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 11) return '早安，家的日常';
  if (h < 17) return '午安，家的日常';
  return '晚安，家的日常';
}

function getTodayLabel(): string {
  const d = new Date();
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 週${weekdays[d.getDay()]} · 舒適的生活節奏`;
}

export const HomeView: React.FC<HomeViewProps> = ({
  snapshot,
  onSelectItem,
  onGoToFridge,
  onGoToLedger,
  onGoToKids,
  onGoToCalendar,
  onOpenSettings,
  onOpenCapture,
  onQuickPenaltyStep,
}) => {
  const [activeZoneId, setActiveZoneId] = useState<string>(snapshot.zones[0]?.id || 'z-fridge');

  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const todayDow = today.getDay();

  const childMap = useMemo(() => {
    const m: Record<string, { name: string; color: string }> = {};
    snapshot.children.forEach((c) => {
      m[c.id] = { name: c.name, color: c.color };
    });
    return m;
  }, [snapshot.children]);

  const todayEvents = useMemo(
    () =>
      snapshot.familyEvents
        .filter((e) => e.date === todayIso)
        .sort((a, b) => (a.time || '').localeCompare(b.time || '')),
    [snapshot.familyEvents, todayIso]
  );

  const todayClasses = useMemo(
    () =>
      snapshot.weeklySchedules
        .filter((s) => s.dayOfWeek === todayDow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [snapshot.weeklySchedules, todayDow]
  );

  const activeDebts = useMemo(
    () => snapshot.penaltyDebts.filter((d) => d.doneAmount < d.totalAmount),
    [snapshot.penaltyDebts]
  );

  const kidPointSummaries = useMemo(
    () =>
      snapshot.children.map((kid) => {
        const open = snapshot.pointEntries.filter((e) => e.childId === kid.id && !e.settledCycleId);
        const net = open.reduce((s, e) => s + e.delta, 0);
        return {
          ...kid,
          balance: kid.carryOverBalance + net,
          openDelta: net,
        };
      }),
    [snapshot.children, snapshot.pointEntries]
  );

  const activeItems = useMemo(
    () =>
      snapshot.inventory
        .filter((i) => i.status === 'plenty' || i.status === 'half')
        .sort((a, b) => daysUntil(a.expiryDate) - daysUntil(b.expiryDate)),
    [snapshot.inventory]
  );

  const urgentItems = useMemo(() => activeItems.filter((i) => daysUntil(i.expiryDate) <= 3), [activeItems]);
  const topThreeSoon = activeItems.slice(0, 3);
  const zoneItems = useMemo(
    () => activeItems.filter((i) => i.zoneId === activeZoneId).slice(0, 4),
    [activeItems, activeZoneId]
  );

  const monthStats = useMemo(() => {
    let totalExpense = 0;
    let totalIncome = 0;
    const byMethod = { cash: 0, bank: 0, credit: 0 };
    const byCat: Record<string, number> = {};
    snapshot.receipts.forEach((r) => {
      totalExpense += r.familyTotal;
      byMethod[r.method] = (byMethod[r.method] || 0) + r.familyTotal;
      r.items.forEach((it) => {
        if (!it.isProxyBuy) byCat[it.category] = (byCat[it.category] || 0) + it.finalPrice;
      });
    });
    snapshot.transactions.forEach((tx) => {
      if (tx.type === 'expense') {
        totalExpense += tx.amount;
        byMethod[tx.method] = (byMethod[tx.method] || 0) + tx.amount;
        byCat[tx.category] = (byCat[tx.category] || 0) + tx.amount;
      } else {
        totalIncome += tx.amount;
      }
    });
    const wastedCost = snapshot.inventory
      .filter((i) => i.status === 'wasted')
      .reduce((s, i) => s + (i.price || 0), 0);
    const breakdown = EXPENSE_CATEGORIES.map((c) => ({
      ...c,
      amount: byCat[c.id] || 0,
      pct: totalExpense > 0 ? Math.round(((byCat[c.id] || 0) / totalExpense) * 100) : 0,
    }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    return { totalExpense, totalIncome, byMethod, wastedCost, breakdown };
  }, [snapshot.receipts, snapshot.transactions, snapshot.inventory]);

  const zoneMap = useMemo(() => {
    const m: Record<string, StorageZone> = {};
    snapshot.zones.forEach((z) => {
      m[z.id] = z;
    });
    return m;
  }, [snapshot.zones]);

  const getZoneIcon = (kind: StorageZone['kind']) => {
    if (kind === 'freezer' || kind === 'fridge') return <Snowflake className="w-3.5 h-3.5" />;
    if (kind === 'produce') return <Leaf className="w-3.5 h-3.5" />;
    return <Package className="w-3.5 h-3.5" />;
  };

  const renderUrgencyPill = (days: number) => {
    if (days < 0) return <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#D68C84] text-white">已過期 {Math.abs(days)} 天</span>;
    if (days <= 1) return <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#D68C84] text-white">快過期</span>;
    if (days <= 3) return <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#7E9A84] text-white">優先食用</span>;
    return <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F2EAE0] text-[#7E6553]">安心存放</span>;
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="flex items-start justify-between pt-2">
        <div>
          <h1 className="font-serif text-[26px] font-semibold tracking-tight text-[#4A372B] leading-tight">
            {getGreeting()}
          </h1>
          <p className="text-xs text-[#8E7868] mt-1">{getTodayLabel()}</p>
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#F2EAE0]/90 border border-[#E6DACD] px-3 py-1 text-xs text-[#6B5445]">
            <Sun className="w-3.5 h-3.5 text-[#C99B53]" />
            <span>{snapshot.household.name} · 五大管家運作中</span>
            <Leaf className="w-3.5 h-3.5 text-[#7E9A84]" />
          </div>
        </div>
        <button
          onClick={onOpenSettings}
          aria-label="家庭空間與設定"
          className="w-12 h-12 rounded-full bg-[#F4EDE4] border border-[#E4D7C8] flex items-center justify-center shadow-card hover:scale-[1.03] transition"
        >
          <BotanicalEmblem className="w-7 h-7" />
        </button>
      </div>

      {/* 1. Today's Pickup & Schedule Briefing (Pain Point 5) */}
      <section className="cream-card rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-[16px] font-semibold text-[#4A372B] flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[#D68C84]" />
            今日上下課與接送
          </h2>
          <button
            onClick={onGoToCalendar}
            className="text-xs text-[#8E7868] hover:text-[#4A372B] inline-flex items-center gap-0.5"
          >
            完整日曆 <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Highlight today's overrides / events first */}
        {todayEvents.map((ev) => (
          <div
            key={ev.id}
            onClick={onGoToCalendar}
            role="button"
            tabIndex={0}
            className="rounded-2xl bg-[#FAF0EE] border border-[#EBC7C2] px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer"
          >
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 font-semibold text-[#B8665E]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {ev.kind === 'override' ? '臨時異動' : '今日活動'}
                {ev.time ? ` ${ev.time}` : ''}
              </span>
              <div className="text-[#4A372B] font-medium truncate mt-0.5">
                {ev.childId && childMap[ev.childId] ? `[${childMap[ev.childId].name}] ` : ''}
                {ev.title}
              </div>
            </div>
            {ev.assignee && (
              <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-white text-[#B8665E] text-[11px] font-medium">
                {ev.assignee}
              </span>
            )}
          </div>
        ))}

        {todayClasses.length === 0 && todayEvents.length === 0 ? (
          <div className="text-xs text-[#8E7868] py-1">今天沒有固定課表或接送行程，輕鬆過一天！</div>
        ) : (
          <div className="space-y-1.5">
            {todayClasses.slice(0, 4).map((slot) => {
              const kid = childMap[slot.childId];
              return (
                <div
                  key={slot.id}
                  onClick={onGoToCalendar}
                  role="button"
                  tabIndex={0}
                  className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-serif font-semibold text-[#6B5445] shrink-0 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#C29A8E]" />
                      {slot.startTime}
                    </span>
                    {kid && (
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] text-white font-medium shrink-0"
                        style={{ backgroundColor: kid.color }}
                      >
                        {kid.name}
                      </span>
                    )}
                    <span className="text-[#4A372B] font-medium truncate">{slot.title}</span>
                  </div>
                  {slot.assignee && (
                    <span className="text-[11px] text-[#8E7868] shrink-0 truncate max-w-[115px]">
                      {slot.assignee}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Unfinished Copying Penalties Alert (Pain Point 4 — never forgotten!) */}
      {activeDebts.length > 0 && (
        <section className="rounded-[24px] bg-[#FAF0EE]/85 border border-[#EBC7C2] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-[15px] font-semibold text-[#9F4E46] flex items-center gap-1.5">
              <NotebookPen className="w-4 h-4 text-[#D68C84]" />
              抄字欠帳提醒（別忘記追！）
            </h2>
            <button onClick={onGoToKids} className="text-xs text-[#B8665E] font-medium">
              管理 ›
            </button>
          </div>
          <div className="space-y-2">
            {activeDebts.slice(0, 3).map((d) => {
              const kid = childMap[d.childId];
              const rem = d.totalAmount - d.doneAmount;
              return (
                <div
                  key={d.id}
                  className="rounded-2xl bg-[#FFFDFB] border border-[#F0D5D1] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {kid && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] text-white font-medium"
                          style={{ backgroundColor: kid.color }}
                        >
                          {kid.name}
                        </span>
                      )}
                      <span className="font-medium text-[#4A372B] truncate">{d.title}</span>
                    </div>
                    <div className="text-[11px] text-[#B8665E] mt-0.5">
                      已寫 {d.doneAmount}/{d.totalAmount} · 還欠 {rem} {d.unit}
                    </div>
                  </div>
                  <button
                    onClick={() => onQuickPenaltyStep(d.id, 1)}
                    className="shrink-0 px-2.5 py-1.5 rounded-full bg-[#EEF4EF] hover:bg-[#DCE8DE] text-[#4C6952] text-[11px] font-semibold"
                  >
                    +1{d.unit}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Kids Points Quick Strip (Pain Point 3) */}
      {kidPointSummaries.length > 0 && (
        <section className="grid grid-cols-2 gap-2.5">
          {kidPointSummaries.slice(0, 4).map((kid) => (
            <button
              key={kid.id}
              onClick={onGoToKids}
              className="cream-card rounded-2xl p-3 text-left hover:border-[#D68C84] transition flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A372B]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: kid.color }} />
                  {kid.name} 點數
                </div>
                <div className="text-[11px] text-[#8E7868] mt-0.5">
                  本週 {kid.openDelta >= 0 ? `+${kid.openDelta}` : kid.openDelta} 點
                </div>
              </div>
              <div className="text-right">
                <div className="font-serif text-lg font-bold text-[#4A372B] leading-none">
                  {kid.balance}
                </div>
                <div className="text-[10px] text-[#8E7868] mt-0.5 inline-flex items-center gap-0.5">
                  <Award className="w-3 h-3 text-[#D68C84]" /> 累積點
                </div>
              </div>
            </button>
          ))}
        </section>
      )}

      {/* 4. Urgent Fridge Expiry Card (Pain Point 1) */}
      <section className="cream-card rounded-[24px] p-4">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-[17px] font-semibold text-[#4A372B]">
              {urgentItems.length > 0 ? `${urgentItems.length} 樣食材快到期` : '目前食材都很新鮮'}
            </h2>
            {urgentItems.length > 0 && (
              <span className="w-5 h-5 rounded-md bg-[#FAF0EE] text-[#D68C84] flex items-center justify-center">
                <AlertTriangle className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
          <button
            onClick={onGoToFridge}
            className="text-xs text-[#8E7868] hover:text-[#4A372B] inline-flex items-center gap-0.5"
          >
            查看全部 <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {topThreeSoon.map((item) => {
            const d = daysUntil(item.expiryDate);
            return (
              <button
                key={item.id}
                onClick={() => onSelectItem(item)}
                className="flex flex-col items-center text-center group rounded-2xl p-1.5 hover:bg-[#F5EEE6]/70 transition"
              >
                <div className="mb-2 group-hover:scale-105 transition">
                  <FoodAvatar
                    name={item.name}
                    photoDataUrl={item.photoDataUrl}
                    icon={item.icon}
                    zoneKind={zoneMap[item.zoneId]?.kind}
                    sizeClass="w-16 h-16"
                    roundedClass="rounded-full"
                  />
                </div>
                <div className="text-xs font-medium text-[#4A372B] line-clamp-1 w-full">{item.name}</div>
                <div className="text-[11px] text-[#8E7868] mt-0.5 mb-1.5">
                  {d < 0 ? `過期 ${Math.abs(d)} 天` : d === 0 ? '今天到期' : `剩 ${d} 天`}
                </div>
                {renderUrgencyPill(d)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Storage Zone Quick Filter */}
      <section className="space-y-2.5">
        <div className="cream-pill-tray rounded-full p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {snapshot.zones.map((z) => {
            const active = z.id === activeZoneId;
            return (
              <button
                key={z.id}
                onClick={() => setActiveZoneId(z.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                  active ? 'bg-[#D68C84] text-white shadow-sm' : 'bg-[#FFFDFB]/85 text-[#6B5445] hover:bg-[#FFFDFB]'
                }`}
              >
                {getZoneIcon(z.kind)}
                {z.shortName}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {zoneItems.length === 0 ? (
            <div className="col-span-2 cream-card rounded-2xl p-4 text-center text-xs text-[#8E7868]">
              「{zoneMap[activeZoneId]?.name}」目前沒有存放食材
            </div>
          ) : (
            zoneItems.map((item) => {
              const d = daysUntil(item.expiryDate);
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  className="cream-card rounded-2xl p-3 flex items-center gap-2.5 text-left hover:border-[#D68C84] transition"
                >
                  <FoodAvatar
                    name={item.name}
                    photoDataUrl={item.photoDataUrl}
                    icon={item.icon}
                    zoneKind={zoneMap[item.zoneId]?.kind}
                    sizeClass="w-11 h-11"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#4A372B] truncate">{item.name}</div>
                    <div className="text-[11px] text-[#8E7868] mt-0.5 flex items-center gap-1">
                      <span>{zoneMap[item.zoneId]?.shortName}</span>
                      <span>·</span>
                      <span className={d <= 2 ? 'text-[#B8665E] font-medium' : ''}>
                        {d < 0 ? `過期${Math.abs(d)}天` : d === 0 ? '今日到期' : `剩${d}天`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* 5. Monthly Cash/Bank/Credit Summary (Pain Point 2) */}
      <section
        onClick={onGoToLedger}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onGoToLedger()}
        className="cream-card rounded-[24px] p-4 space-y-3 cursor-pointer hover:border-[#DF9B94] transition"
      >
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="font-serif text-[16px] font-semibold text-[#4A372B]">本月支出總覽</h2>
            <p className="text-[11px] text-[#8E7868] mt-0.5">
              本月收入 NT${monthStats.totalIncome.toLocaleString()}
            </p>
          </div>
          <div className="font-serif text-[26px] font-bold tracking-tight text-[#4A372B]">
            NT${monthStats.totalExpense.toLocaleString()}
          </div>
        </div>

        <div className="h-2.5 w-full rounded-full bg-[#EFE6DC] overflow-hidden flex gap-0.5">
          {monthStats.breakdown.slice(0, 6).map((cat) => (
            <div
              key={cat.id}
              style={{ width: `${Math.max(cat.pct, 4)}%`, backgroundColor: cat.color }}
              className="h-full first:rounded-l-full last:rounded-r-full"
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-0.5 text-center text-xs">
          <div className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] py-1.5">
            <div className="text-[10px] text-[#8E7868]">現金</div>
            <div className="font-serif font-semibold text-[#4A372B]">${monthStats.byMethod.cash.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] py-1.5">
            <div className="text-[10px] text-[#8E7868]">銀行</div>
            <div className="font-serif font-semibold text-[#4A372B]">${monthStats.byMethod.bank.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] py-1.5">
            <div className="text-[10px] text-[#8E7868]">信用卡</div>
            <div className="font-serif font-semibold text-[#4A372B]">${monthStats.byMethod.credit.toLocaleString()}</div>
          </div>
        </div>

        <div className="pt-1.5 border-t border-[#EFE6DC] flex items-center justify-between text-xs">
          <span className="text-[#5F7C65] inline-flex items-center gap-1 font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            {monthStats.wastedCost === 0 ? '本月食材零過期浪費' : `過期損耗約 NT$${monthStats.wastedCost}`}
          </span>
          <span className="text-[#8E7868]">看收支明細 ›</span>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onOpenCapture('food')}
          className="cream-card rounded-2xl p-3.5 text-left hover:border-[#D68C84] transition"
        >
          <div className="text-xs font-semibold text-[#4A372B]">拍食物＋效期（兩張）</div>
          <div className="text-[11px] text-[#8E7868] mt-0.5">免打字直接入冰箱</div>
        </button>
        <button
          onClick={() => onOpenCapture('receipt')}
          className="cream-card rounded-2xl p-3.5 text-left hover:border-[#D68C84] transition"
        >
          <div className="text-xs font-semibold text-[#4A372B]">拍各家收據拆帳</div>
          <div className="text-[11px] text-[#8E7868] mt-0.5">好市多・全聯一次分類</div>
        </button>
      </section>
    </div>
  );
};
