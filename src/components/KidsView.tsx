import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  History,
  Minus,
  NotebookPen,
  Plus,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  ChildProfile,
  HouseholdSnapshot,
  PenaltyDebt,
  PointEntry,
} from '../types/models';

interface KidsViewProps {
  snapshot: HouseholdSnapshot;
  onAddChild: (name: string, gradeLabel: string, color: string) => void;
  onAddPointEntry: (entry: Omit<PointEntry, 'id' | 'createdAt'>) => void;
  onSettleCycle: (childId: string) => void;
  onUpdateSettlementDay: (dayOfWeek: number) => void;
  onAddPenalty: (debt: Omit<PenaltyDebt, 'id' | 'doneAmount' | 'logs' | 'createdDate'>) => void;
  onLogPenaltyProgress: (debtId: string, addAmount: number, actor: string) => void;
}

const KID_COLORS = ['#D68C84', '#7E9A84', '#8FA7B3', '#D4AE6E', '#C69FB0'];
const WEEKDAYS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

const EARN_PRESETS = [
  { label: '準時寫作業', delta: 2 },
  { label: '收書包玩具', delta: 1 },
  { label: '準時刷牙睡覺', delta: 1 },
  { label: '幫忙做家事', delta: 2 },
  { label: '表現超棒', delta: 3 },
];

const SPEND_PRESETS = [
  { label: '看卡通/平板 30分', delta: -3 },
  { label: '換點心飲料', delta: -2 },
  { label: '換小玩具/扭蛋', delta: -10 },
];

function getLast7Days(): Array<{ iso: string; dayLabel: string; shortDate: string }> {
  const arr: Array<{ iso: string; dayLabel: string; shortDate: string }> = [];
  const wd = ['日', '一', '二', '三', '四', '五', '六'];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    arr.push({
      iso: d.toISOString().slice(0, 10),
      dayLabel: i === 0 ? '今天' : wd[d.getDay()],
      shortDate: `${d.getMonth() + 1}/${d.getDate()}`,
    });
  }
  return arr;
}

function daysUntilWeekday(targetDay: number): number {
  const today = new Date().getDay();
  const diff = (targetDay - today + 7) % 7;
  return diff;
}

export const KidsView: React.FC<KidsViewProps> = ({
  snapshot,
  onAddChild,
  onAddPointEntry,
  onSettleCycle,
  onUpdateSettlementDay,
  onAddPenalty,
  onLogPenaltyProgress,
}) => {
  const [selectedChildId, setSelectedChildId] = useState<string>(snapshot.children[0]?.id || '');
  const [subTab, setSubTab] = useState<'points' | 'penalties'>('points');
  const [actor, setActor] = useState<string>(snapshot.household.members[0] || '媽媽');

  // Add new child tab modal/inline
  const [showAddChild, setShowAddChild] = useState(false);
  const [newKidName, setNewKidName] = useState('');
  const [newKidGrade, setNewKidGrade] = useState('');
  const [newKidColor, setNewKidColor] = useState(KID_COLORS[2]);

  // Point custom entry & date selection
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [showCustomPoint, setShowCustomPoint] = useState(false);
  const [customSign, setCustomSign] = useState<'earn' | 'spend'>('earn');
  const [customAmt, setCustomAmt] = useState('2');
  const [customReason, setCustomReason] = useState('');
  const [pendingSpendConfirm, setPendingSpendConfirm] = useState<{ delta: number; reason: string } | null>(null);
  const [showSettlementHistory, setShowSettlementHistory] = useState(false);

  // Add copying penalty form
  const [showAddPenalty, setShowAddPenalty] = useState(false);
  const [penTitle, setPenTitle] = useState('');
  const [penTotal, setPenTotal] = useState('10');
  const [penUnit, setPenUnit] = useState('遍');
  const [penReason, setPenReason] = useState('');

  const activeChild: ChildProfile | undefined =
    snapshot.children.find((c) => c.id === selectedChildId) || snapshot.children[0];

  const last7Days = useMemo(() => getLast7Days(), []);

  const childStats = useMemo(() => {
    if (!activeChild) {
      return {
        openEntries: [] as PointEntry[],
        earned: 0,
        spent: 0,
        currentBalance: 0,
        settlements: [],
        activeDebts: [] as PenaltyDebt[],
        clearedDebts: [] as PenaltyDebt[],
        totalOwedCount: 0,
      };
    }
    const openEntries = snapshot.pointEntries
      .filter((e) => e.childId === activeChild.id && !e.settledCycleId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const earned = openEntries.filter((e) => e.delta > 0).reduce((s, e) => s + e.delta, 0);
    const spent = openEntries.filter((e) => e.delta < 0).reduce((s, e) => s + Math.abs(e.delta), 0);
    const currentBalance = activeChild.carryOverBalance + earned - spent;
    const settlements = snapshot.settlements.filter((s) => s.childId === activeChild.id);
    const activeDebts = snapshot.penaltyDebts.filter(
      (d) => d.childId === activeChild.id && d.doneAmount < d.totalAmount
    );
    const clearedDebts = snapshot.penaltyDebts.filter(
      (d) => d.childId === activeChild.id && d.doneAmount >= d.totalAmount
    );
    const totalOwedCount = activeDebts.reduce((s, d) => s + (d.totalAmount - d.doneAmount), 0);

    return { openEntries, earned, spent, currentBalance, settlements, activeDebts, clearedDebts, totalOwedCount };
  }, [activeChild, snapshot.pointEntries, snapshot.settlements, snapshot.penaltyDebts]);

  const handleCreateChild = () => {
    if (!newKidName.trim()) return;
    onAddChild(newKidName.trim(), newKidGrade.trim(), newKidColor);
    setNewKidName('');
    setNewKidGrade('');
    setShowAddChild(false);
  };

  const triggerPointAction = (delta: number, reason: string) => {
    if (!activeChild) return;
    // Guardrail: if spending points while copying penalties remain unfinished, show a gentle prompt
    if (delta < 0 && childStats.activeDebts.length > 0) {
      setPendingSpendConfirm({ delta, reason });
      return;
    }
    onAddPointEntry({
      childId: activeChild.id,
      date: selectedDate,
      delta,
      reason,
      actor,
    });
  };

  const handleCreateCustomPoint = () => {
    const amt = Math.max(1, Number(customAmt) || 1);
    const delta = customSign === 'earn' ? amt : -amt;
    const reason = customReason.trim() || (customSign === 'earn' ? '表現良好加點' : '點數兌換消耗');
    triggerPointAction(delta, reason);
    setCustomReason('');
    setShowCustomPoint(false);
  };

  const handleCreatePenalty = () => {
    if (!activeChild || !penTitle.trim()) return;
    onAddPenalty({
      childId: activeChild.id,
      title: penTitle.trim(),
      totalAmount: Math.max(1, Number(penTotal) || 10),
      unit: penUnit,
      reason: penReason.trim() || undefined,
    });
    setPenTitle('');
    setPenReason('');
    setShowAddPenalty(false);
  };

  const daysLeft = daysUntilWeekday(snapshot.household.weeklySettlementDay);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="font-serif text-[22px] font-semibold text-[#4A372B]">親子點數與抄字本</h1>
          <p className="text-xs text-[#8E7868]">每 7 天結算餘額繼續累積，抄字欠帳不怕忘</p>
        </div>
        {/* Actor Toggle (媽媽 / 爸爸) */}
        <div className="cream-pill-tray rounded-full p-0.5 flex items-center text-[11px]">
          {snapshot.household.members.map((m) => (
            <button
              key={m}
              onClick={() => setActor(m)}
              className={`px-2.5 py-1 rounded-full transition ${
                actor === m ? 'bg-[#4A372B] text-[#FAF6F1] font-medium' : 'text-[#6B5445]'
              }`}
            >
              {m}記
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Child Profile Tabs (+ Add Child Tab) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {snapshot.children.map((kid) => {
          const active = activeChild?.id === kid.id;
          const owed = snapshot.penaltyDebts
            .filter((d) => d.childId === kid.id && d.doneAmount < d.totalAmount)
            .reduce((s, d) => s + (d.totalAmount - d.doneAmount), 0);
          return (
            <button
              key={kid.id}
              onClick={() => setSelectedChildId(kid.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition border ${
                active
                  ? 'text-white shadow-sm border-transparent'
                  : 'bg-[#FFFDFB] text-[#6B5445] border-[#E6DACD]'
              }`}
              style={active ? { backgroundColor: kid.color } : undefined}
            >
              <span>{kid.name}</span>
              {owed > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    active ? 'bg-white/25 text-white' : 'bg-[#FAF0EE] text-[#B8665E]'
                  }`}
                >
                  欠{owed}
                </span>
              )}
            </button>
          );
        })}
        <button
          onClick={() => setShowAddChild((v) => !v)}
          className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#F2EAE0] hover:bg-[#EAE0D5] text-xs font-medium text-[#6B5445] transition"
        >
          <UserPlus className="w-3.5 h-3.5" /> 新增小朋友
        </button>
      </div>

      {/* Add Child Inline Form */}
      {showAddChild && (
        <div className="cream-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-[#4A372B]">新增小朋友分頁（人數不限）</div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={newKidName}
              onChange={(e) => setNewKidName(e.target.value)}
              placeholder="暱稱（例：小寶）"
              className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
            />
            <input
              value={newKidGrade}
              onChange={(e) => setNewKidGrade(e.target.value)}
              placeholder="年級（選填，例：小二）"
              className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8E7868]">代表色</span>
              {KID_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setNewKidColor(c)}
                  className={`w-6 h-6 rounded-full border-2 ${newKidColor === c ? 'border-[#4A372B] scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              onClick={handleCreateChild}
              className="px-4 py-1.5 rounded-full bg-[#D68C84] text-white text-xs font-medium"
            >
              建立分頁
            </button>
          </div>
        </div>
      )}

      {!activeChild ? (
        <div className="cream-card rounded-3xl p-8 text-center text-sm text-[#8E7868]">
          點上方「+ 新增小朋友」建立第一位孩子的專屬分頁吧！
        </div>
      ) : (
        <>
          {/* Points vs Copying Penalties Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl cream-pill-tray">
            <button
              onClick={() => setSubTab('points')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
                subTab === 'points' ? 'bg-[#FFFDFB] text-[#4A372B] shadow-sm' : 'text-[#7E6553]'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-[#D68C84]" />
              7 日點數存摺 ({childStats.currentBalance})
            </button>
            <button
              onClick={() => setSubTab('penalties')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
                subTab === 'penalties' ? 'bg-[#FFFDFB] text-[#4A372B] shadow-sm' : 'text-[#7E6553]'
              }`}
            >
              <NotebookPen className="w-3.5 h-3.5 text-[#B8665E]" />
              抄字懲罰欠帳 ({childStats.activeDebts.length})
            </button>
          </div>

          {/* Pending Spend Guardrail Modal */}
          {pendingSpendConfirm && (
            <div className="rounded-2xl bg-[#FAF0EE] border border-[#EBC7C2] p-4 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-[#B8665E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    {activeChild.name} 還有 {childStats.activeDebts.length} 項抄字欠帳（共剩 {childStats.totalOwedCount} 單位）還沒寫完喔！
                  </div>
                  <div className="mt-0.5 text-[#8E534C]">
                    確定現在要先消耗 {Math.abs(pendingSpendConfirm.delta)} 點「{pendingSpendConfirm.reason}」嗎？
                  </div>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => {
                    setPendingSpendConfirm(null);
                    setSubTab('penalties');
                  }}
                  className="px-3 py-1.5 rounded-full bg-white text-[#B8665E] text-xs font-medium border border-[#EBC7C2]"
                >
                  先去看抄字欠帳
                </button>
                <button
                  onClick={() => {
                    onAddPointEntry({
                      childId: activeChild.id,
                      date: selectedDate,
                      delta: pendingSpendConfirm.delta,
                      reason: pendingSpendConfirm.reason,
                      actor,
                    });
                    setPendingSpendConfirm(null);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#D68C84] text-white text-xs font-medium"
                >
                  仍要兌換扣點
                </button>
              </div>
            </div>
          )}

          {/* SUB-TAB 1: 7-DAY POINTS PASSBOOK */}
          {subTab === 'points' && (
            <div className="space-y-3.5">
              {/* Main Passbook Card */}
              <section className="cream-card rounded-[24px] p-4 space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-[#8E7868]">
                      {activeChild.name}
                      {activeChild.gradeLabel ? ` · ${activeChild.gradeLabel}` : ''} · 累積可用餘額
                    </div>
                    <div className="font-serif text-[34px] font-bold text-[#4A372B] leading-tight mt-0.5">
                      {childStats.currentBalance} <span className="text-base font-normal text-[#8E7868]">點</span>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2EAE0] text-[11px] text-[#6B5445]">
                      每
                      <select
                        value={snapshot.household.weeklySettlementDay}
                        onChange={(e) => onUpdateSettlementDay(Number(e.target.value))}
                        className="bg-transparent font-semibold text-[#4A372B] focus:outline-none"
                      >
                        {WEEKDAYS.map((w, idx) => (
                          <option key={w} value={idx}>
                            {w}
                          </option>
                        ))}
                      </select>
                      結算
                    </div>
                    <div className="text-[11px] text-[#8E7868]">
                      {daysLeft === 0 ? '今天就是結算日！' : `距離結算剩 ${daysLeft} 天`}
                    </div>
                  </div>
                </div>

                {/* Clear 3-number passbook breakdown */}
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] py-2">
                    <div className="text-[10px] text-[#8E7868]">上期結轉</div>
                    <div className="font-serif font-bold text-[#4A372B] mt-0.5">
                      {activeChild.carryOverBalance} 點
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#EEF4EF]/85 py-2">
                    <div className="text-[10px] text-[#5F7C65]">本期已得</div>
                    <div className="font-serif font-bold text-[#5F7C65] mt-0.5">+{childStats.earned}</div>
                  </div>
                  <div className="rounded-xl bg-[#FAF0EE]/90 py-2">
                    <div className="text-[10px] text-[#B8665E]">本期消耗</div>
                    <div className="font-serif font-bold text-[#B8665E] mt-0.5">-{childStats.spent}</div>
                  </div>
                </div>

                {/* 7-Day Daily Tracker Strip (Spot missed days instantly!) */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-[#8E7868]">
                    <span>近 7 天每日紀錄（點日期可補記或當天加點）</span>
                    <span className="text-[#4A372B] font-medium">目前紀錄日：{selectedDate.slice(5)}</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {last7Days.map((day) => {
                      const dayEntries = childStats.openEntries.filter((e) => e.date === day.iso);
                      const net = dayEntries.reduce((s, e) => s + e.delta, 0);
                      const hasEntry = dayEntries.length > 0;
                      const isSel = selectedDate === day.iso;
                      return (
                        <button
                          key={day.iso}
                          onClick={() => setSelectedDate(day.iso)}
                          className={`rounded-xl py-2 px-0.5 flex flex-col items-center gap-0.5 border transition ${
                            isSel
                              ? 'bg-[#4A372B] text-[#FAF6F1] border-[#4A372B]'
                              : hasEntry
                                ? 'bg-[#FFFDFB] text-[#4A372B] border-[#E6DACD]'
                                : 'bg-[#FAF6F1] text-[#AE9A8B] border-dashed border-[#DFD3C6]'
                          }`}
                        >
                          <span className="text-[10px]">{day.dayLabel}</span>
                          <span
                            className={`text-[11px] font-bold ${
                              isSel
                                ? 'text-white'
                                : net > 0
                                  ? 'text-[#5F7C65]'
                                  : net < 0
                                    ? 'text-[#B8665E]'
                                    : 'text-[#C4B5A6]'
                            }`}
                          >
                            {hasEntry ? (net > 0 ? `+${net}` : String(net)) : '·'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => onSettleCycle(activeChild.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-[#F2EAE0] hover:bg-[#EAE0D5] text-[#4A372B] text-xs font-medium transition"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-[#7E9A84]" />
                    封存本期 7 天對帳單（餘額結轉）
                  </button>
                  <button
                    onClick={() => setShowSettlementHistory((v) => !v)}
                    className="px-3 py-2 rounded-full bg-[#FAF6F1] border border-[#E6DACD] text-xs text-[#6B5445] inline-flex items-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" /> 歷史({childStats.settlements.length})
                  </button>
                </div>
              </section>

              {/* Settled 7-Day Statements History */}
              {showSettlementHistory && (
                <section className="cream-card rounded-2xl p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-[#4A372B]">歷史 7 日結算對帳單（餘額自動累積）</div>
                  {childStats.settlements.length === 0 ? (
                    <div className="text-xs text-[#8E7868] py-2">尚未封存任何一期結算單</div>
                  ) : (
                    childStats.settlements.map((st) => (
                      <div key={st.id} className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] p-3 text-xs space-y-1">
                        <div className="flex justify-between font-medium text-[#4A372B]">
                          <span>週期 {st.cycleLabel}</span>
                          <span className="text-[#5F7C65]">結轉餘額 {st.closingBalance} 點</span>
                        </div>
                        <div className="text-[11px] text-[#8E7868]">
                          期初 {st.openingBalance} ＋ 獲得 {st.earned} － 消耗 {st.spent} ＝ {st.closingBalance} 點
                        </div>
                      </div>
                    ))
                  )}
                </section>
              )}

              {/* 1-Tap Quick Earn & Spend Buttons */}
              <section className="cream-card rounded-[24px] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A372B]">
                    一鍵加減點（紀錄至 {selectedDate.slice(5)}）
                  </span>
                  <button
                    onClick={() => setShowCustomPoint((v) => !v)}
                    className="text-xs text-[#B8665E] font-medium"
                  >
                    {showCustomPoint ? '收起自訂' : '+ 自訂加減'}
                  </button>
                </div>

                {showCustomPoint && (
                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#E6DACD] p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setCustomSign('earn')}
                        className={`py-1.5 rounded-lg text-xs font-medium ${
                          customSign === 'earn' ? 'bg-[#7E9A84] text-white' : 'bg-[#F2EAE0] text-[#6B5445]'
                        }`}
                      >
                        + 獲得點數
                      </button>
                      <button
                        onClick={() => setCustomSign('spend')}
                        className={`py-1.5 rounded-lg text-xs font-medium ${
                          customSign === 'spend' ? 'bg-[#D68C84] text-white' : 'bg-[#F2EAE0] text-[#6B5445]'
                        }`}
                      >
                        - 使用／扣除點數
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        value={customAmt}
                        onChange={(e) => setCustomAmt(e.target.value)}
                        className="w-20 rounded-xl bg-white border border-[#E6DACD] px-2.5 py-1.5 text-sm text-center font-semibold"
                      />
                      <input
                        value={customReason}
                        onChange={(e) => setCustomReason(e.target.value)}
                        placeholder="原因（例：考100分、換Switch時間）"
                        className="flex-1 rounded-xl bg-white border border-[#E6DACD] px-3 py-1.5 text-sm"
                      />
                      <button
                        onClick={handleCreateCustomPoint}
                        className="px-3.5 py-1.5 rounded-xl bg-[#4A372B] text-[#FAF6F1] text-xs font-medium"
                      >
                        記錄
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-[11px] text-[#5F7C65] font-medium flex items-center gap-1">
                    <Plus className="w-3 h-3" /> 表現好加點
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EARN_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => triggerPointAction(p.delta, p.label)}
                        className="px-3 py-1.5 rounded-full bg-[#EEF4EF] hover:bg-[#DCE8DE] text-xs text-[#4C6952] font-medium transition"
                      >
                        {p.label} +{p.delta}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#EFE6DC]">
                  <div className="text-[11px] text-[#B8665E] font-medium flex items-center gap-1">
                    <Minus className="w-3 h-3" /> 兌換／消耗扣點（不怕忘記扣！）
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SPEND_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => triggerPointAction(p.delta, p.label)}
                        className="px-3 py-1.5 rounded-full bg-[#FAF0EE] hover:bg-[#F4DFDC] text-xs text-[#B8665E] font-medium transition"
                      >
                        {p.label} {p.delta}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Current Cycle Ledger */}
              <section className="space-y-2">
                <div className="text-xs font-semibold text-[#6B5445] px-1">
                  本期流水帳（{childStats.openEntries.length} 筆，對帳零爭議）
                </div>
                {childStats.openEntries.length === 0 ? (
                  <div className="cream-card rounded-2xl p-5 text-center text-xs text-[#8E7868]">
                    本期剛結算完，點上方按鈕開始記今天的第一筆點數吧！
                  </div>
                ) : (
                  childStats.openEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="cream-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#4A372B]">{entry.reason}</div>
                        <div className="text-[11px] text-[#8E7868]">
                          {entry.date} · {entry.actor}紀錄
                        </div>
                      </div>
                      <span
                        className={`font-serif font-bold text-base ${
                          entry.delta > 0 ? 'text-[#5F7C65]' : 'text-[#B8665E]'
                        }`}
                      >
                        {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                      </span>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {/* SUB-TAB 2: COPYING PENALTY DEBT TRACKER */}
          {subTab === 'penalties' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <div className="text-xs text-[#6B5445]">
                  未清完前首頁永遠會提醒，分幾天寫也不會忘記還欠幾遍！
                </div>
                <button
                  onClick={() => setShowAddPenalty((v) => !v)}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#D68C84] text-white text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> 記抄字
                </button>
              </div>

              {showAddPenalty && (
                <div className="cream-card rounded-2xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[#4A372B]">新增抄字懲罰欠帳</div>
                  <div className="flex flex-wrap gap-1.5">
                    {['生字抄寫', '課文抄寫', '考卷錯題訂正', '靜心寫字'].map((preset) => (
                      <button
                        key={preset}
                        onClick={() => setPenTitle(preset)}
                        className="px-2.5 py-1 rounded-full bg-[#F2EAE0] text-xs text-[#6B5445]"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    value={penTitle}
                    onChange={(e) => setPenTitle(e.target.value)}
                    placeholder="要抄寫的內容（例：國語第七課生字）"
                    className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={penTotal}
                      onChange={(e) => setPenTotal(e.target.value)}
                      placeholder="總數"
                      className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm text-center font-semibold"
                    />
                    <select
                      value={penUnit}
                      onChange={(e) => setPenUnit(e.target.value)}
                      className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-xs"
                    >
                      <option value="遍">遍</option>
                      <option value="行">行</option>
                      <option value="頁">頁</option>
                      <option value="次">次</option>
                    </select>
                    <input
                      value={penReason}
                      onChange={(e) => setPenReason(e.target.value)}
                      placeholder="原因(選填)"
                      className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    onClick={handleCreatePenalty}
                    className="w-full py-2 rounded-full bg-[#D68C84] text-white text-xs font-medium"
                  >
                    建立抄字欠帳
                  </button>
                </div>
              )}

              {childStats.activeDebts.length === 0 ? (
                <div className="cream-card rounded-3xl p-7 text-center space-y-1.5">
                  <Sparkles className="w-7 h-7 text-[#7E9A84] mx-auto" />
                  <div className="font-serif text-sm font-semibold text-[#4A372B]">
                    太棒了！{activeChild.name} 目前沒有任何抄字欠帳
                  </div>
                  <p className="text-xs text-[#8E7868]">所有約定都清光光了</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {childStats.activeDebts.map((debt) => {
                    const remaining = debt.totalAmount - debt.doneAmount;
                    const pct = Math.min(100, Math.round((debt.doneAmount / debt.totalAmount) * 100));
                    return (
                      <div key={debt.id} className="cream-card rounded-[22px] p-4 space-y-3 border-[#EBC7C2]">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-[#4A372B]">{debt.title}</div>
                            <div className="text-[11px] text-[#8E7868] mt-0.5">
                              {debt.createdDate} 建立{debt.reason ? ` · 原因：${debt.reason}` : ''}
                            </div>
                          </div>
                          <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#FAF0EE] text-[#B8665E] text-xs font-bold">
                            還欠 {remaining} {debt.unit}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-[#8E7868]">
                            <span>已完成 {debt.doneAmount} / {debt.totalAmount} {debt.unit}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-[#F2EAE0] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#D68C84] transition-all"
                              style={{ width: `${Math.max(pct, 4)}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => onLogPenaltyProgress(debt.id, 1, actor)}
                            className="py-2 rounded-xl bg-[#F2EAE0] hover:bg-[#EAE0D5] text-xs font-medium text-[#4A372B]"
                          >
                            寫了 +1 {debt.unit}
                          </button>
                          <button
                            onClick={() => onLogPenaltyProgress(debt.id, Math.min(5, remaining), actor)}
                            className="py-2 rounded-xl bg-[#EEF4EF] hover:bg-[#DCE8DE] text-xs font-medium text-[#56725C]"
                          >
                            寫了 +{Math.min(5, remaining)} {debt.unit}
                          </button>
                          <button
                            onClick={() => onLogPenaltyProgress(debt.id, remaining, actor)}
                            className="py-2 rounded-xl bg-[#7E9A84] text-white text-xs font-medium inline-flex items-center justify-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> 全部清零
                          </button>
                        </div>

                        {debt.logs.length > 0 && (
                          <div className="pt-2 border-t border-[#EFE6DC] text-[11px] text-[#8E7868] space-y-0.5">
                            {debt.logs.slice(-3).map((lg, idx) => (
                              <div key={idx}>
                                · {lg.date} {lg.actor}確認完成 +{lg.amount} {debt.unit}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {childStats.clearedDebts.length > 0 && (
                <section className="space-y-1.5 pt-2">
                  <div className="text-xs font-medium text-[#8E7868] px-1">
                    已清零紀錄 ({childStats.clearedDebts.length})
                  </div>
                  {childStats.clearedDebts.map((debt) => (
                    <div
                      key={debt.id}
                      className="rounded-2xl bg-[#EEF4EF]/60 border border-[#DCE8DE] px-3.5 py-2.5 flex items-center justify-between text-xs text-[#56725C]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#7E9A84]" />
                        {debt.title}（共 {debt.totalAmount} {debt.unit}）
                      </span>
                      <span className="text-[11px]">{debt.completedDate || '已還清'}</span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
