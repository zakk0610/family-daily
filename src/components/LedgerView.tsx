import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  HouseholdSnapshot,
  INCOME_CATEGORIES,
  IncomeCategory,
  PAYMENT_METHODS,
  PaymentMethod,
  SimpleTransaction,
  TransactionType,
} from '../types/models';
import { methodLabel } from '../services/repository';
import { smartSearchMatch } from '../utils/smartMatcher';

interface LedgerViewProps {
  snapshot: HouseholdSnapshot;
  onAddTransaction: (tx: SimpleTransaction) => void;
  onExportCsv: () => void;
  onOpenReceiptScan: () => void;
}

type SubTab = 'timeline' | 'analytics';

export const LedgerView: React.FC<LedgerViewProps> = ({
  snapshot,
  onAddTransaction,
  onExportCsv,
  onOpenReceiptScan,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('timeline');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [expandedId, setExpandedId] = useState<string | null>(snapshot.receipts[0]?.id || null);
  const [priceQuery, setPriceQuery] = useState('');

  // Simple 3-second income/expense form
  const [showTxForm, setShowTxForm] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txMethod, setTxMethod] = useState<PaymentMethod>('cash');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txExpenseCat, setTxExpenseCat] = useState<ExpenseCategory>('dining');
  const [txIncomeCat, setTxIncomeCat] = useState<IncomeCategory>('salary');

  const stats = useMemo(() => {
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

    snapshot.transactions.forEach((t) => {
      if (t.type === 'expense') {
        totalExpense += t.amount;
        byMethod[t.method] = (byMethod[t.method] || 0) + t.amount;
        byCat[t.category] = (byCat[t.category] || 0) + t.amount;
      } else {
        totalIncome += t.amount;
      }
    });

    const consumedCount = snapshot.inventory.filter((i) => i.status === 'consumed').length;
    const wastedItems = snapshot.inventory.filter((i) => i.status === 'wasted');
    const wastedTotal = wastedItems.reduce((s, i) => s + (i.price || 0), 0);

    const categories = EXPENSE_CATEGORIES.map((c) => ({
      ...c,
      amount: byCat[c.id] || 0,
      pct: totalExpense > 0 ? Math.round(((byCat[c.id] || 0) / totalExpense) * 100) : 0,
    }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    return {
      totalExpense,
      totalIncome,
      netFlow: totalIncome - totalExpense,
      byMethod,
      categories,
      consumedCount,
      wastedCount: wastedItems.length,
      wastedTotal,
    };
  }, [snapshot.receipts, snapshot.transactions, snapshot.inventory]);

  const timeline = useMemo(() => {
    const receiptEntries = snapshot.receipts
      .filter((r) => methodFilter === 'all' || r.method === methodFilter)
      .map((r) => ({ kind: 'receipt' as const, id: r.id, date: r.date, receipt: r }));
    const txEntries = snapshot.transactions
      .filter((t) => methodFilter === 'all' || t.method === methodFilter)
      .map((t) => ({ kind: 'tx' as const, id: t.id, date: t.date, tx: t }));
    return [...receiptEntries, ...txEntries].sort((a, b) => b.date.localeCompare(a.date));
  }, [snapshot.receipts, snapshot.transactions, methodFilter]);

  const priceHistory = useMemo(() => {
    if (!priceQuery.trim()) return [];
    const hits: Array<{ store: string; date: string; name: string; price: number; discount: number }> = [];
    snapshot.receipts.forEach((r) => {
      r.items.forEach((it) => {
        if (smartSearchMatch(`${it.name} ${r.storeName}`, priceQuery)) {
          hits.push({ store: r.storeName, date: r.date, name: it.name, price: it.finalPrice, discount: it.discount });
        }
      });
    });
    return hits.sort((a, b) => b.date.localeCompare(a.date));
  }, [priceQuery, snapshot.receipts]);

  const handleSubmitTx = () => {
    const amt = Number(txAmount);
    if (!amt || amt <= 0) return;
    onAddTransaction({
      id: `tx-${Date.now()}`,
      householdId: snapshot.household.id,
      type: txType,
      date: txDate,
      title: txTitle.trim() || (txType === 'income' ? '收入' : '日常支出'),
      amount: amt,
      method: txMethod,
      category: txType === 'income' ? txIncomeCat : txExpenseCat,
      payer: snapshot.household.members[0] || '媽媽',
      createdAt: new Date().toISOString().slice(0, 10),
    });
    setTxTitle('');
    setTxAmount('');
    setShowTxForm(false);
  };

  const catLabel = (id: string) =>
    EXPENSE_CATEGORIES.find((c) => c.id === id)?.label ||
    INCOME_CATEGORIES.find((c) => c.id === id)?.label ||
    '其他';

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="font-serif text-[22px] font-semibold text-[#4A372B]">簡單收支記帳</h1>
          <p className="text-xs text-[#8E7868]">只分現金、銀行、信用卡，輕鬆掌握花多少</p>
        </div>
        <button
          onClick={() => setShowTxForm((v) => !v)}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#D68C84] hover:bg-[#BE7168] text-white text-xs font-medium shadow-sm transition"
        >
          <Plus className="w-3.5 h-3.5" /> 記一筆
        </button>
      </div>

      {/* 2 Clean Sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl cream-pill-tray">
        <button
          onClick={() => setSubTab('timeline')}
          className={`py-2 rounded-xl text-xs font-medium transition ${
            subTab === 'timeline' ? 'bg-[#FFFDFB] text-[#4A372B] shadow-sm' : 'text-[#7E6553]'
          }`}
        >
          收支明細
        </button>
        <button
          onClick={() => setSubTab('analytics')}
          className={`py-2 rounded-xl text-xs font-medium transition ${
            subTab === 'analytics' ? 'bg-[#FFFDFB] text-[#4A372B] shadow-sm' : 'text-[#7E6553]'
          }`}
        >
          分類分析與比價
        </button>
      </div>

      {/* Simple Income / Expense Quick Form */}
      {showTxForm && (
        <div className="cream-card rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F2EAE0]">
            <button
              onClick={() => setTxType('expense')}
              className={`py-1.5 rounded-lg text-xs font-medium transition ${
                txType === 'expense' ? 'bg-[#D68C84] text-white' : 'text-[#6B5445]'
              }`}
            >
              支出
            </button>
            <button
              onClick={() => setTxType('income')}
              className={`py-1.5 rounded-lg text-xs font-medium transition ${
                txType === 'income' ? 'bg-[#7E9A84] text-white' : 'text-[#6B5445]'
              }`}
            >
              收入
            </button>
          </div>

          <div className="flex gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.id}
                onClick={() => setTxMethod(m.id)}
                className={`flex-1 py-1.5 rounded-full text-xs font-medium transition ${
                  txMethod === m.id ? 'bg-[#4A372B] text-[#FAF6F1]' : 'bg-[#F2EAE0] text-[#6B5445]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-[#8E7868]">金額 NT$</label>
              <input
                type="number"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="例如 350"
                className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm font-serif font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#8E7868]">日期</label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder={txType === 'income' ? '項目（例：薪水）' : '項目（例：早餐、安親班）'}
              className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
            />
            {txType === 'expense' ? (
              <select
                value={txExpenseCat}
                onChange={(e) => setTxExpenseCat(e.target.value as ExpenseCategory)}
                className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-xs"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={txIncomeCat}
                onChange={(e) => setTxIncomeCat(e.target.value as IncomeCategory)}
                className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-xs"
              >
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowTxForm(false)}
              className="px-4 py-2 rounded-full bg-[#F2EAE0] text-[#6B5445] text-xs font-medium"
            >
              取消
            </button>
            <button
              onClick={handleSubmitTx}
              className="flex-1 py-2 rounded-full bg-[#D68C84] text-white text-xs font-medium"
            >
              存這筆{txType === 'income' ? '收入' : '支出'}
            </button>
          </div>
        </div>
      )}

      {subTab === 'timeline' && (
        <div className="space-y-3.5">
          {/* Summary Card: Income / Expense / Net + Cash / Bank / Credit */}
          <section className="cream-card rounded-[24px] p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#EEF4EF]/80 p-2.5">
                <div className="text-[11px] text-[#5F7C65]">本月收入</div>
                <div className="font-serif text-sm font-bold text-[#4A372B] mt-0.5">
                  +${stats.totalIncome.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF0EE]/90 p-2.5">
                <div className="text-[11px] text-[#B8665E]">本月支出</div>
                <div className="font-serif text-sm font-bold text-[#4A372B] mt-0.5">
                  -${stats.totalExpense.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F4EDE4] p-2.5">
                <div className="text-[11px] text-[#8E7868]">本月結餘</div>
                <div className="font-serif text-sm font-bold text-[#4A372B] mt-0.5">
                  {stats.netFlow >= 0 ? '+' : ''}${stats.netFlow.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE6DC] text-center">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMethodFilter(methodFilter === m.id ? 'all' : m.id)}
                  className={`rounded-xl py-2 px-1 transition border ${
                    methodFilter === m.id
                      ? 'bg-[#4A372B] text-[#FAF6F1] border-[#4A372B]'
                      : 'bg-[#FAF6F1] text-[#4A372B] border-[#EDE3D8]'
                  }`}
                >
                  <div className={`text-[10px] ${methodFilter === m.id ? 'text-[#E6DACD]' : 'text-[#8E7868]'}`}>
                    {m.label}支出
                  </div>
                  <div className="font-serif text-xs font-bold mt-0.5">
                    NT${stats.byMethod[m.id].toLocaleString()}
                  </div>
                </button>
              ))}
            </div>
          </section>

          <div className="flex items-center justify-between px-1">
            <h2 className="font-serif text-base font-semibold text-[#4A372B] flex items-center gap-1.5">
              <ReceiptText className="w-4 h-4 text-[#D68C84]" />
              {methodFilter === 'all' ? '全部明細' : `${methodLabel(methodFilter)}明細`} ({timeline.length})
            </h2>
            <button
              onClick={onOpenReceiptScan}
              className="text-xs text-[#B8665E] font-medium hover:underline"
            >
              📷 拍收據拆帳
            </button>
          </div>

          <div className="space-y-2.5">
            {timeline.map((entry) => {
              if (entry.kind === 'receipt') {
                const r = entry.receipt;
                const isOpen = expandedId === r.id;
                return (
                  <div key={r.id} className="cream-card rounded-2xl overflow-hidden">
                    <button
                      onClick={() => setExpandedId(isOpen ? null : r.id)}
                      className="w-full p-3.5 flex items-center justify-between text-left"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded-md bg-[#FAF0EE] text-[#B8665E] text-[10px] font-medium">
                            {methodLabel(r.method)}
                          </span>
                          <span className="text-sm font-semibold text-[#4A372B] truncate">
                            {r.storeName}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8E7868] mt-1">
                          {r.date} · 收據拆帳 {r.items.length} 項
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="font-serif font-bold text-[#4A372B]">
                            -NT${r.familyTotal.toLocaleString()}
                          </div>
                          {r.proxyTotal > 0 && (
                            <div className="text-[10px] text-[#A57E3F]">另含代購 ${r.proxyTotal}</div>
                          )}
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-[#8E7868]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#8E7868]" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-[#EFE6DC] bg-[#FAF6F1]/70 px-3.5 py-2.5 space-y-2">
                        {r.items.map((it) => (
                          <div key={it.id} className="flex items-center justify-between text-xs">
                            <div className="min-w-0 pr-2">
                              <span className="text-[#4A372B]">{it.name}</span>
                              <span className="ml-1.5 px-1.5 py-0.5 rounded-md bg-[#F2EAE0] text-[10px] text-[#6B5445]">
                                {catLabel(it.category)}
                              </span>
                              {it.isProxyBuy && (
                                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-[#FBF5E6] text-[10px] text-[#A57E3F]">
                                  代購
                                </span>
                              )}
                            </div>
                            <div className="shrink-0 font-medium text-[#4A372B]">NT${it.finalPrice}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              const t = entry.tx;
              return (
                <div key={t.id} className="cream-card rounded-2xl p-3.5 flex items-center justify-between">
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium ${
                          t.type === 'income'
                            ? 'bg-[#EEF4EF] text-[#5F7C65]'
                            : 'bg-[#F2EAE0] text-[#6B5445]'
                        }`}
                      >
                        {methodLabel(t.method)}
                      </span>
                      <span className="text-sm font-medium text-[#4A372B] truncate">{t.title}</span>
                    </div>
                    <div className="text-[11px] text-[#8E7868] mt-1">
                      {t.date} · {catLabel(t.category)}
                    </div>
                  </div>
                  <div
                    className={`font-serif font-bold text-sm shrink-0 ${
                      t.type === 'income' ? 'text-[#5F7C65]' : 'text-[#4A372B]'
                    }`}
                  >
                    {t.type === 'income' ? '+' : '-'}NT${t.amount.toLocaleString()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'analytics' && (
        <div className="space-y-4">
          <section className="cream-card rounded-[24px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-semibold text-[#4A372B]">本月支出結構</h2>
              <button
                onClick={onExportCsv}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F2EAE0] hover:bg-[#EAE0D5] text-xs font-medium text-[#6B5445]"
              >
                <Download className="w-3.5 h-3.5" /> 匯出 CSV
              </button>
            </div>

            <div className="space-y-2.5">
              {stats.categories.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4A372B] font-medium">{cat.label}</span>
                    <span className="text-[#6B5445]">
                      NT${cat.amount.toLocaleString()} <span className="text-[#AE9A8B]">({cat.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F2EAE0] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(cat.pct, 3)}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#EEF4EF] border border-[#D8E5DA] px-3.5 py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-[#56725C] font-medium">
                <Sparkles className="w-4 h-4 text-[#7E9A84]" />
                <span>
                  已吃完 {stats.consumedCount} 樣 · 過期丟棄 {stats.wastedCount} 樣
                </span>
              </div>
              <span className="font-semibold text-[#56725C]">損耗 NT${stats.wastedTotal}</span>
            </div>
          </section>

          <section className="cream-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A372B]">
              <Tag className="w-3.5 h-3.5 text-[#D68C84]" />
              歷史買價反查（在賣場立刻比價）
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#AE9A8B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={priceQuery}
                onChange={(e) => setPriceQuery(e.target.value)}
                placeholder="輸入關鍵字：鮮乳、牛、衛生紙、堅果..."
                className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] pl-9 pr-3 py-2 text-sm text-[#4A372B]"
              />
            </div>
            {priceQuery.trim() && (
              <div className="space-y-1.5 pt-1">
                {priceHistory.length === 0 ? (
                  <div className="text-xs text-[#8E7868] text-center py-2">查無相關購買紀錄</div>
                ) : (
                  priceHistory.map((h, i) => (
                    <div
                      key={`${h.date}-${h.name}-${i}`}
                      className="flex items-center justify-between rounded-xl bg-[#FAF6F1] px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-[#4A372B]">{h.name}</div>
                        <div className="text-[11px] text-[#8E7868]">
                          {h.date} · {h.store}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-serif font-semibold text-[#4A372B]">NT${h.price}</div>
                        {h.discount > 0 && (
                          <div className="text-[10px] text-[#5F7C65]">含折價 -${h.discount}</div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
