import React, { useEffect, useState } from 'react';
import {
  Award,
  CalendarDays,
  Camera,
  Home,
  ReceiptText,
  ShoppingBasket,
} from 'lucide-react';
import {
  FamilyEvent,
  HouseholdSnapshot,
  InventoryItem,
  PenaltyDebt,
  PointEntry,
  ReceiptRecord,
  SimpleTransaction,
  WeeklyClassSlot,
} from './types/models';
import { createSeedSnapshot, methodLabel, repository } from './services/repository';
import { HomeView } from './components/HomeView';
import { FridgeView } from './components/FridgeView';
import { LedgerView } from './components/LedgerView';
import { KidsView } from './components/KidsView';
import { CalendarView } from './components/CalendarView';
import { SettingsView } from './components/SettingsView';
import { CameraCaptureModal, CaptureMode } from './components/CameraCaptureModal';

type TabKey = 'home' | 'fridge' | 'ledger' | 'kids' | 'calendar' | 'settings';

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const GEMINI_KEY_STORAGE = 'family_daily_gemini_key';

export function App() {
  const [snapshot, setSnapshot] = useState<HouseholdSnapshot>(() => repository.load());
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureMode, setCaptureMode] = useState<CaptureMode>('food');
  const [expiryTargetItem, setExpiryTargetItem] = useState<InventoryItem | null>(null);
  const [toast, setToast] = useState<string>('');

  const handleSaveApiKey = (nextKey: string) => {
    const trimmed = nextKey.trim();
    setGeminiApiKey(trimmed);
    try {
      if (trimmed) localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    repository.save(snapshot);
  }, [snapshot]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const selectedItem =
    selectedItemId ? snapshot.inventory.find((i) => i.id === selectedItemId) || null : null;

  const openCapture = (mode: CaptureMode, targetItem: InventoryItem | null = null) => {
    setCaptureMode(mode);
    setExpiryTargetItem(targetItem);
    setCaptureOpen(true);
  };

  // === Phase 1 Handlers (Fridge + Simple Cash/Bank/Credit Bookkeeping) ===
  const handleSaveReceiptAndFoods = (receipt: ReceiptRecord, newFoods: InventoryItem[]) => {
    setSnapshot((prev) => ({
      ...prev,
      receipts: [receipt, ...prev.receipts],
      inventory: [...newFoods, ...prev.inventory],
    }));
    showToast(
      newFoods.length > 0
        ? `已記${methodLabel(receipt.method)}支出 NT$${receipt.familyTotal.toLocaleString()}，並將 ${newFoods.length} 樣食材放進冰箱！`
        : `已記${methodLabel(receipt.method)}支出 NT$${receipt.familyTotal.toLocaleString()}`
    );
  };

  const handleAddTransaction = (tx: SimpleTransaction) => {
    setSnapshot((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    showToast(
      tx.type === 'income'
        ? `已記${methodLabel(tx.method)}收入 +NT$${tx.amount.toLocaleString()}`
        : `已記${methodLabel(tx.method)}支出 -NT$${tx.amount.toLocaleString()}`
    );
  };

  const handleSaveSingleFood = (item: InventoryItem) => {
    setSnapshot((prev) => ({ ...prev, inventory: [item, ...prev.inventory] }));
    showToast(`已把「${item.name}」放進冰箱！`);
  };

  const handleUpdateItem = (itemId: string, patch: Partial<InventoryItem>) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setSnapshot((prev) => ({
      ...prev,
      inventory: prev.inventory.map((it) =>
        it.id === itemId ? { ...it, ...patch, updatedAt: todayStr } : it
      ),
    }));
    if (patch.status === 'consumed') showToast('太棒了！已標記為吃完了');
    if (patch.status === 'wasted') showToast('已標記過期丟棄並記入浪費統計');
  };

  const handleUpdateItemExpiry = (itemId: string, expiryDate: string, photoDataUrl?: string) => {
    handleUpdateItem(itemId, { expiryDate, ...(photoDataUrl ? { photoDataUrl } : {}) });
    showToast(`已更新保存期限為 ${expiryDate}`);
  };

  const handleSplitItem = (
    sourceItem: InventoryItem,
    fridgeParts: number,
    fridgeDays: number,
    freezerParts: number,
    freezerDays: number
  ) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const zFridge = snapshot.zones.find((z) => z.kind === 'fridge')?.id || snapshot.zones[0].id;
    const zFreezer = snapshot.zones.find((z) => z.kind === 'freezer')?.id || snapshot.zones[0].id;
    const created: InventoryItem[] = [];
    const totalParts = Math.max(1, fridgeParts + freezerParts);

    if (fridgeParts > 0) {
      created.push({
        ...sourceItem,
        id: `inv-split-f-${Date.now()}`,
        name: `${sourceItem.name}（冷藏分裝）`,
        zoneId: zFridge,
        quantityLabel: `${fridgeParts} 份`,
        expiryDate: addDaysIso(fridgeDays),
        price: sourceItem.price ? Math.round((sourceItem.price * fridgeParts) / totalParts) : undefined,
        note: '大包裝拆封分裝',
        updatedAt: todayStr,
      });
    }
    if (freezerParts > 0) {
      created.push({
        ...sourceItem,
        id: `inv-split-z-${Date.now() + 1}`,
        name: `${sourceItem.name}（冷凍分裝）`,
        zoneId: zFreezer,
        quantityLabel: `${freezerParts} 袋`,
        expiryDate: addDaysIso(freezerDays),
        price: sourceItem.price ? Math.round((sourceItem.price * freezerParts) / totalParts) : undefined,
        note: '大包裝拆封分裝',
        updatedAt: todayStr,
      });
    }
    if (created.length === 0) return;
    setSnapshot((prev) => ({
      ...prev,
      inventory: [...created, ...prev.inventory.filter((i) => i.id !== sourceItem.id)],
    }));
    showToast(`已完成一拆多！建立 ${created.length} 筆分裝追蹤`);
  };

  const handleAddZone = (name: string, defaultDays: number) => {
    const shortName = name.length > 4 ? name.slice(0, 4) : name;
    setSnapshot((prev) => ({
      ...prev,
      zones: [
        ...prev.zones,
        { id: `z-custom-${Date.now()}`, name, shortName, kind: 'custom', defaultDays, order: prev.zones.length + 1 },
      ],
    }));
    showToast(`已新增存放分區「${name}」`);
  };

  // === Phase 2 Handlers (Kids 7-Day Points, Copying Penalties, Family & After-School Calendar) ===
  const handleAddChild = (name: string, gradeLabel: string, color: string) => {
    setSnapshot((prev) => ({
      ...prev,
      children: [
        ...prev.children,
        { id: `kid-${Date.now()}`, name, gradeLabel: gradeLabel || undefined, color, carryOverBalance: 0 },
      ],
    }));
    showToast(`已新增小朋友分頁「${name}」`);
  };

  const handleAddPointEntry = (entry: Omit<PointEntry, 'id' | 'createdAt'>) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setSnapshot((prev) => ({
      ...prev,
      pointEntries: [{ ...entry, id: `pe-${Date.now()}`, createdAt: todayStr }, ...prev.pointEntries],
    }));
    const kidName = snapshot.children.find((c) => c.id === entry.childId)?.name || '小朋友';
    showToast(
      `${kidName} ${entry.delta > 0 ? `+${entry.delta}` : entry.delta} 點（${entry.reason}）`
    );
  };

  const handleSettleCycle = (childId: string) => {
    const kid = snapshot.children.find((c) => c.id === childId);
    if (!kid) return;
    const open = snapshot.pointEntries.filter((e) => e.childId === childId && !e.settledCycleId);
    const earned = open.filter((e) => e.delta > 0).reduce((s, e) => s + e.delta, 0);
    const spent = open.filter((e) => e.delta < 0).reduce((s, e) => s + Math.abs(e.delta), 0);
    const closingBalance = kid.carryOverBalance + earned - spent;
    const todayStr = new Date().toISOString().slice(0, 10);
    const cycleId = `st-${Date.now()}`;
    const startLabel = addDaysIso(-6).slice(5);
    const endLabel = todayStr.slice(5);

    setSnapshot((prev) => ({
      ...prev,
      children: prev.children.map((c) =>
        c.id === childId ? { ...c, carryOverBalance: closingBalance } : c
      ),
      pointEntries: prev.pointEntries.map((e) =>
        e.childId === childId && !e.settledCycleId ? { ...e, settledCycleId: cycleId } : e
      ),
      settlements: [
        {
          id: cycleId,
          childId,
          cycleLabel: `${startLabel} ~ ${endLabel}`,
          settledDate: todayStr,
          openingBalance: kid.carryOverBalance,
          earned,
          spent,
          closingBalance,
        },
        ...prev.settlements,
      ],
    }));
    showToast(`${kid.name} 本期結算完成！結轉餘額 ${closingBalance} 點繼續累積`);
  };

  const handleAddPenalty = (debt: Omit<PenaltyDebt, 'id' | 'doneAmount' | 'logs' | 'createdDate'>) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setSnapshot((prev) => ({
      ...prev,
      penaltyDebts: [
        { ...debt, id: `pd-${Date.now()}`, doneAmount: 0, createdDate: todayStr, logs: [] },
        ...prev.penaltyDebts,
      ],
    }));
    showToast(`已建立抄字欠帳「${debt.title}」（共 ${debt.totalAmount} ${debt.unit}）`);
  };

  const handleLogPenaltyProgress = (debtId: string, addAmount: number, actor: string) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    let clearedTitle = '';
    setSnapshot((prev) => ({
      ...prev,
      penaltyDebts: prev.penaltyDebts.map((d) => {
        if (d.id !== debtId) return d;
        const nextDone = Math.min(d.totalAmount, d.doneAmount + addAmount);
        if (nextDone >= d.totalAmount) clearedTitle = d.title;
        return {
          ...d,
          doneAmount: nextDone,
          completedDate: nextDone >= d.totalAmount ? todayStr : undefined,
          logs: [...d.logs, { date: todayStr, amount: addAmount, actor }],
        };
      }),
    }));
    showToast(clearedTitle ? `太棒了！「${clearedTitle}」全部還清！` : `已核銷 +${addAmount}，繼續加油！`);
  };

  const handleAddEvent = (ev: Omit<FamilyEvent, 'id'>) => {
    setSnapshot((prev) => ({
      ...prev,
      familyEvents: [{ ...ev, id: `fe-${Date.now()}` }, ...prev.familyEvents],
    }));
    showToast(`已加入日曆「${ev.title}」`);
  };

  const handleDeleteEvent = (id: string) => {
    setSnapshot((prev) => ({
      ...prev,
      familyEvents: prev.familyEvents.filter((e) => e.id !== id),
    }));
    showToast('已移除該筆活動');
  };

  const handleAddScheduleSlot = (slot: Omit<WeeklyClassSlot, 'id'>) => {
    setSnapshot((prev) => ({
      ...prev,
      weeklySchedules: [...prev.weeklySchedules, { ...slot, id: `ws-${Date.now()}` }],
    }));
    showToast(`已加入固定課表「${slot.title}」`);
  };

  const handleDeleteScheduleSlot = (id: string) => {
    setSnapshot((prev) => ({
      ...prev,
      weeklySchedules: prev.weeklySchedules.filter((s) => s.id !== id),
    }));
    showToast('已移除該課表時段');
  };

  // === Backup & Export ===
  const handleExportJson = () => {
    const json = repository.exportJson(snapshot);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `家的日常-備份-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已下載本機備份檔');
  };

  const handleExportCsv = () => {
    const csv = repository.exportTransactionsCsv(snapshot);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `家的日常-收支明細-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已匯出標準 CSV 帳本明細');
  };

  const unfinishedDebtCount = snapshot.penaltyDebts.filter((d) => d.doneAmount < d.totalAmount).length;

  return (
    <div className="min-h-screen bg-[#FAF6F1] text-[#4A372B] flex flex-col items-center">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#4A372B] text-[#FAF6F1] text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      <main className="w-full max-w-[460px] flex-1 px-4 pt-3 pb-28">
        {activeTab === 'home' && (
          <HomeView
            snapshot={snapshot}
            onSelectItem={(item) => {
              setSelectedItemId(item.id);
              setActiveTab('fridge');
            }}
            onGoToFridge={() => setActiveTab('fridge')}
            onGoToLedger={() => setActiveTab('ledger')}
            onGoToKids={() => setActiveTab('kids')}
            onGoToCalendar={() => setActiveTab('calendar')}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenCapture={(mode) => openCapture(mode)}
            onQuickPenaltyStep={(debtId, amt) =>
              handleLogPenaltyProgress(debtId, amt, snapshot.household.members[0] || '媽媽')
            }
          />
        )}

        {activeTab === 'fridge' && (
          <FridgeView
            snapshot={snapshot}
            selectedItem={selectedItem}
            onSelectItem={(item) => setSelectedItemId(item ? item.id : null)}
            onUpdateItem={handleUpdateItem}
            onSplitItem={handleSplitItem}
            onAddZone={handleAddZone}
            onCaptureExpiryForItem={(item) => {
              setSelectedItemId(null);
              openCapture('expiry', item);
            }}
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerView
            snapshot={snapshot}
            onAddTransaction={handleAddTransaction}
            onExportCsv={handleExportCsv}
            onOpenReceiptScan={() => openCapture('receipt')}
          />
        )}

        {activeTab === 'kids' && (
          <KidsView
            snapshot={snapshot}
            onAddChild={handleAddChild}
            onAddPointEntry={handleAddPointEntry}
            onSettleCycle={handleSettleCycle}
            onUpdateSettlementDay={(day) => {
              setSnapshot((prev) => ({
                ...prev,
                household: { ...prev.household, weeklySettlementDay: day },
              }));
              showToast('已更新每週固定結算日');
            }}
            onAddPenalty={handleAddPenalty}
            onLogPenaltyProgress={handleLogPenaltyProgress}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            snapshot={snapshot}
            onAddEvent={handleAddEvent}
            onDeleteEvent={handleDeleteEvent}
            onAddScheduleSlot={handleAddScheduleSlot}
            onDeleteScheduleSlot={handleDeleteScheduleSlot}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            snapshot={snapshot}
            apiKey={geminiApiKey}
            onSaveApiKey={handleSaveApiKey}
            onUpdateHouseholdName={(name) =>
              setSnapshot((prev) => ({ ...prev, household: { ...prev.household, name } }))
            }
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
            onImportJson={(raw) => setSnapshot(repository.importJson(raw))}
            onResetDemo={() => setSnapshot(createSeedSnapshot())}
            onBack={() => setActiveTab('home')}
          />
        )}
      </main>

      {/* Floating Dusty-Rose Camera FAB (visible on Home, Fridge, Ledger for 1-thumb capture) */}
      {(activeTab === 'home' || activeTab === 'fridge' || activeTab === 'ledger') && (
        <div className="fixed bottom-20 inset-x-0 z-40 flex justify-center pointer-events-none">
          <div className="w-full max-w-[460px] px-4 flex justify-end">
            <button
              onClick={() => openCapture(activeTab === 'ledger' ? 'receipt' : 'food')}
              className="pointer-events-auto inline-flex items-center gap-1.5 pl-3.5 pr-4 py-3 rounded-full bg-gradient-to-b from-[#DF9A92] to-[#CF8078] text-white shadow-fab border-2 border-[#FAF6F1] hover:scale-105 active:scale-95 transition text-xs font-semibold"
              aria-label="無腦拍"
            >
              <Camera className="w-4 h-4" />
              <span>無腦拍</span>
            </button>
          </div>
        </div>
      )}

      {/* Clean 5-Module Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-[460px] bg-[#FFFDFB]/95 backdrop-blur-md border-t border-[#EAE0D5] px-2 pt-2 pb-3 shadow-[0_-6px_24px_rgba(110,84,64,0.08)]">
          <div className="grid grid-cols-5 items-center">
            {[
              { id: 'home' as TabKey, label: '首頁', icon: Home },
              { id: 'fridge' as TabKey, label: '食材庫', icon: ShoppingBasket },
              { id: 'ledger' as TabKey, label: '記帳', icon: ReceiptText },
              { id: 'kids' as TabKey, label: '親子', icon: Award, badge: unfinishedDebtCount },
              { id: 'calendar' as TabKey, label: '日曆', icon: CalendarDays },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex flex-col items-center gap-0.5 text-[11px] py-0.5 transition ${
                    active ? 'text-[#D68C84] font-semibold' : 'text-[#9C8878]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.7} />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute top-0 right-3 w-4 h-4 rounded-full bg-[#D68C84] text-white text-[9px] font-bold flex items-center justify-center">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <CameraCaptureModal
        open={captureOpen}
        initialMode={captureMode}
        targetItemForExpiry={expiryTargetItem}
        zones={snapshot.zones}
        inventory={snapshot.inventory}
        householdId={snapshot.household.id}
        members={snapshot.household.members}
        apiKey={geminiApiKey}
        onClose={() => {
          setCaptureOpen(false);
          setExpiryTargetItem(null);
        }}
        onSaveReceiptAndFoods={handleSaveReceiptAndFoods}
        onSaveSingleFood={handleSaveSingleFood}
        onUpdateItemExpiry={handleUpdateItemExpiry}
      />
    </div>
  );
}

export default App;
