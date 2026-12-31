import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  FolderPlus,
  Layers,
  MapPin,
  PackageOpen,
  Search,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { HouseholdSnapshot, InventoryItem, StorageZone } from '../types/models';
import { daysUntil, formatShortZhDate } from '../utils/dateParser';
import { smartSearchMatch } from '../utils/smartMatcher';
import { FoodAvatar } from './FoodIllustrations';

interface FridgeViewProps {
  snapshot: HouseholdSnapshot;
  selectedItem: InventoryItem | null;
  onSelectItem: (item: InventoryItem | null) => void;
  onUpdateItem: (itemId: string, patch: Partial<InventoryItem>) => void;
  onSplitItem: (sourceItem: InventoryItem, fridgePortions: number, fridgeDays: number, freezerPortions: number, freezerDays: number) => void;
  onAddZone: (name: string, defaultDays: number) => void;
  onCaptureExpiryForItem: (item: InventoryItem) => void;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const FridgeView: React.FC<FridgeViewProps> = ({
  snapshot,
  selectedItem,
  onSelectItem,
  onUpdateItem,
  onSplitItem,
  onAddZone,
  onCaptureExpiryForItem,
}) => {
  const [viewMode, setViewMode] = useState<'expiry' | 'zone'>('expiry');
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [showAddZone, setShowAddZone] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneDays, setNewZoneDays] = useState('30');

  // Split packaging state inside detail drawer
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [fridgeParts, setFridgeParts] = useState(1);
  const [fridgeDays, setFridgeDays] = useState(3);
  const [freezerParts, setFreezerParts] = useState(3);
  const [freezerDays, setFreezerDays] = useState(60);

  const zoneMap = useMemo(() => {
    const m: Record<string, StorageZone> = {};
    snapshot.zones.forEach((z) => {
      m[z.id] = z;
    });
    return m;
  }, [snapshot.zones]);

  const activeItems = useMemo(() => {
    return snapshot.inventory
      .filter((i) => i.status === 'plenty' || i.status === 'half')
      .filter((i) => (zoneFilter === 'all' ? true : i.zoneId === zoneFilter))
      .filter((i) =>
        smartSearchMatch(`${i.name} ${zoneMap[i.zoneId]?.name || ''} ${i.note || ''}`, search)
      )
      .sort((a, b) => daysUntil(a.expiryDate) - daysUntil(b.expiryDate));
  }, [snapshot.inventory, search, zoneFilter, zoneMap]);

  const handleCreateZone = () => {
    if (!newZoneName.trim()) return;
    onAddZone(newZoneName.trim(), Math.max(1, Number(newZoneDays) || 30));
    setNewZoneName('');
    setShowAddZone(false);
  };

  const renderBadge = (days: number) => {
    if (days < 0) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#D68C84] text-white">
          已過期 {Math.abs(days)} 天
        </span>
      );
    }
    if (days <= 3) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF0EE] text-[#B8665E] border border-[#EBC7C2]">
          剩 {days === 0 ? '今天' : `${days} 天`}
        </span>
      );
    }
    if (days <= 7) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FBF5E6] text-[#A57E3F] border border-[#EFE0B8]">
          剩 {days} 天
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EEF4EF] text-[#5F7C65]">
        剩 {days} 天
      </span>
    );
  };

  const renderItemRow = (item: InventoryItem) => {
    const d = daysUntil(item.expiryDate);
    return (
      <div
        key={item.id}
        onClick={() => {
          setShowSplitForm(false);
          onSelectItem(item);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onSelectItem(item)}
        className="cream-card rounded-2xl p-3 flex items-center gap-3 hover:border-[#D68C84] transition cursor-pointer"
      >
        <FoodAvatar
          name={item.name}
          photoDataUrl={item.photoDataUrl}
          icon={item.icon}
          zoneKind={zoneMap[item.zoneId]?.kind}
          sizeClass="w-12 h-12"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-[#4A372B] truncate">{item.name}</span>
            {item.opened && (
              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-md bg-[#FBF5E6] text-[#A57E3F]">
                已開封
              </span>
            )}
            {item.status === 'half' && (
              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-md bg-[#F2EAE0] text-[#6B5445]">
                剩一半
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#8E7868] mt-0.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="w-3 h-3 text-[#C29A8E]" />
              {zoneMap[item.zoneId]?.name || '未分類'}
            </span>
            <span>·</span>
            <span>{item.quantityLabel}</span>
            <span>·</span>
            <span>{formatShortZhDate(item.expiryDate)} 到期</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {renderBadge(d)}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onUpdateItem(item.id, { status: 'consumed' });
            }}
            className="text-[11px] text-[#5F7C65] hover:underline inline-flex items-center gap-0.5"
          >
            <CheckCircle2 className="w-3 h-3" /> 吃完了
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="font-serif text-[22px] font-semibold text-[#4A372B]">冰箱與儲藏庫</h1>
          <p className="text-xs text-[#8E7868]">逛賣場秒查家裡還有沒有、放在哪一層</p>
        </div>
        <button
          onClick={() => setShowAddZone((v) => !v)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F2EAE0] hover:bg-[#EAE0D5] text-xs font-medium text-[#6B5445] transition"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          加分區
        </button>
      </div>

      {/* Add Custom Zone Inline Card */}
      {showAddZone && (
        <div className="cream-card rounded-2xl p-3.5 space-y-2.5">
          <div className="text-xs font-medium text-[#4A372B]">新增自訂存放分區（例：客廳冷凍櫃、流理台下櫃）</div>
          <div className="flex gap-2">
            <input
              value={newZoneName}
              onChange={(e) => setNewZoneName(e.target.value)}
              placeholder="輸入分區名稱"
              className="flex-1 rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              value={newZoneDays}
              onChange={(e) => setNewZoneDays(e.target.value)}
              className="w-20 rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm text-center"
              title="預設效期天數"
            />
            <button
              onClick={handleCreateZone}
              className="px-3.5 py-1.5 rounded-xl bg-[#D68C84] text-white text-xs font-medium"
            >
              新增
            </button>
          </div>
        </div>
      )}

      {/* Search + Dual View Mode */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#AE9A8B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜食材或位置（例：鮮乳、冷凍）"
            className="w-full rounded-full bg-[#FFFDFB] border border-[#E6DACD] pl-9 pr-4 py-2 text-sm text-[#4A372B] placeholder:text-[#B09E8E] focus:outline-none focus:border-[#D68C84]"
          />
        </div>
        <div className="cream-pill-tray rounded-full p-1 flex items-center shrink-0">
          <button
            onClick={() => setViewMode('expiry')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
              viewMode === 'expiry' ? 'bg-[#D68C84] text-white' : 'text-[#6B5445]'
            }`}
          >
            效期
          </button>
          <button
            onClick={() => setViewMode('zone')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
              viewMode === 'zone' ? 'bg-[#D68C84] text-white' : 'text-[#6B5445]'
            }`}
          >
            位置
          </button>
        </div>
      </div>

      {/* Zone Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          onClick={() => setZoneFilter('all')}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
            zoneFilter === 'all'
              ? 'bg-[#4A372B] text-[#FAF6F1]'
              : 'bg-[#F2EAE0] text-[#6B5445]'
          }`}
        >
          全部 ({snapshot.inventory.filter((i) => i.status === 'plenty' || i.status === 'half').length})
        </button>
        {snapshot.zones.map((z) => {
          const cnt = snapshot.inventory.filter(
            (i) => (i.status === 'plenty' || i.status === 'half') && i.zoneId === z.id
          ).length;
          return (
            <button
              key={z.id}
              onClick={() => setZoneFilter(z.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                zoneFilter === z.id
                  ? 'bg-[#D68C84] text-white'
                  : 'bg-[#F2EAE0] text-[#6B5445]'
              }`}
            >
              {z.shortName} ({cnt})
            </button>
          );
        })}
      </div>

      {/* List Body */}
      {activeItems.length === 0 ? (
        <div className="cream-card rounded-3xl p-8 text-center text-sm text-[#8E7868]">
          找不到符合條件的食材，點下方「無腦拍」隨時新增！
        </div>
      ) : viewMode === 'expiry' ? (
        <div className="space-y-2.5">{activeItems.map(renderItemRow)}</div>
      ) : (
        <div className="space-y-4">
          {snapshot.zones
            .filter((z) => zoneFilter === 'all' || z.id === zoneFilter)
            .map((z) => {
              const itemsInZone = activeItems.filter((i) => i.zoneId === z.id);
              if (itemsInZone.length === 0) return null;
              return (
                <div key={z.id} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5 font-serif text-sm font-semibold text-[#4A372B]">
                      <Layers className="w-4 h-4 text-[#D68C84]" />
                      {z.name}
                    </div>
                    <span className="text-xs text-[#8E7868]">{itemsInZone.length} 樣</span>
                  </div>
                  <div className="space-y-2">{itemsInZone.map(renderItemRow)}</div>
                </div>
              );
            })}
        </div>
      )}

      {/* Item Detail Bottom Sheet */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#4A372B]/35 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full max-w-[460px] max-h-[88vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-[#FAF6F1] border border-[#E6DACD] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <FoodAvatar
                  name={selectedItem.name}
                  photoDataUrl={selectedItem.photoDataUrl}
                  icon={selectedItem.icon}
                  zoneKind={zoneMap[selectedItem.zoneId]?.kind}
                  sizeClass="w-16 h-16"
                />
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#4A372B]">
                    {selectedItem.name}
                  </h3>
                  <div className="text-xs text-[#8E7868] mt-0.5">
                    {selectedItem.quantityLabel}
                    {selectedItem.price ? ` · 購入約 NT$${selectedItem.price}` : ''}
                  </div>
                  <div className="mt-1">{renderBadge(daysUntil(selectedItem.expiryDate))}</div>
                </div>
              </div>
              <button
                onClick={() => onSelectItem(null)}
                className="w-8 h-8 rounded-full bg-[#F2EAE0] text-[#6B5445] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Location Move */}
            <div className="cream-card rounded-2xl p-3.5 space-y-2">
              <div className="text-xs font-medium text-[#6B5445]">目前位置（點一下立刻換位）</div>
              <div className="flex flex-wrap gap-1.5">
                {snapshot.zones.map((z) => (
                  <button
                    key={z.id}
                    onClick={() => onUpdateItem(selectedItem.id, { zoneId: z.id })}
                    className={`px-3 py-1 rounded-full text-xs transition ${
                      selectedItem.zoneId === z.id
                        ? 'bg-[#D68C84] text-white font-medium'
                        : 'bg-[#F2EAE0] text-[#6B5445]'
                    }`}
                  >
                    {z.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Expiry + Opened Toggle */}
            <div className="cream-card rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#8E7868]">保存期限</div>
                  <div className="text-sm font-semibold text-[#4A372B]">{selectedItem.expiryDate}</div>
                </div>
                <button
                  onClick={() => onCaptureExpiryForItem(selectedItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF0EE] text-[#B8665E] text-xs font-medium border border-[#EBC7C2]"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  拍效期更新
                </button>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#EFE6DC]">
                <div className="flex items-center gap-2 text-xs text-[#6B5445]">
                  <PackageOpen className="w-4 h-4 text-[#C99B53]" />
                  <span>{selectedItem.opened ? '已開封（建議儘快食用）' : '尚未開封'}</span>
                </div>
                <button
                  onClick={() => {
                    const nextOpened = !selectedItem.opened;
                    const patch: Partial<InventoryItem> = { opened: nextOpened };
                    if (nextOpened && daysUntil(selectedItem.expiryDate) > 5) {
                      patch.expiryDate = addDaysIso(5);
                    }
                    onUpdateItem(selectedItem.id, patch);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                    selectedItem.opened
                      ? 'bg-[#D4AE6E] text-white'
                      : 'bg-[#F2EAE0] text-[#6B5445]'
                  }`}
                >
                  {selectedItem.opened ? '已開封' : '標記開封(縮短5天)'}
                </button>
              </div>
            </div>

            {/* Bulk Packaging Split (一拆多) */}
            <div className="cream-card rounded-2xl p-3.5 space-y-2.5">
              <button
                onClick={() => setShowSplitForm((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-medium text-[#4A372B]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-[#D68C84]" />
                  好市多大包裝「一拆多」分裝（冷藏＋冷凍）
                </span>
                <span className="text-[#8E7868]">{showSplitForm ? '收起' : '展開'}</span>
              </button>

              {showSplitForm && (
                <div className="space-y-2.5 pt-2 border-t border-[#EFE6DC]">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-[#FAF6F1] p-2.5 border border-[#E6DACD] space-y-1">
                      <div className="font-medium text-[#4A372B]">冷藏近期吃</div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          value={fridgeParts}
                          onChange={(e) => setFridgeParts(Number(e.target.value))}
                          className="w-12 rounded-lg border border-[#E6DACD] bg-white px-1.5 py-0.5 text-center"
                        />
                        <span>份 · 放</span>
                        <input
                          type="number"
                          min={1}
                          value={fridgeDays}
                          onChange={(e) => setFridgeDays(Number(e.target.value))}
                          className="w-12 rounded-lg border border-[#E6DACD] bg-white px-1.5 py-0.5 text-center"
                        />
                        <span>天</span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF6F1] p-2.5 border border-[#E6DACD] space-y-1">
                      <div className="font-medium text-[#4A372B]">冷凍保存</div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          value={freezerParts}
                          onChange={(e) => setFreezerParts(Number(e.target.value))}
                          className="w-12 rounded-lg border border-[#E6DACD] bg-white px-1.5 py-0.5 text-center"
                        />
                        <span>袋 · 放</span>
                        <input
                          type="number"
                          min={1}
                          value={freezerDays}
                          onChange={(e) => setFreezerDays(Number(e.target.value))}
                          className="w-12 rounded-lg border border-[#E6DACD] bg-white px-1.5 py-0.5 text-center"
                        />
                        <span>天</span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onSplitItem(selectedItem, fridgeParts, fridgeDays, freezerParts, freezerDays);
                      setShowSplitForm(false);
                      onSelectItem(null);
                    }}
                    className="w-full py-2 rounded-full bg-[#7E9A84] text-white text-xs font-medium"
                  >
                    確認拆成 {fridgeParts > 0 && freezerParts > 0 ? '冷藏＋冷凍兩筆' : '分裝紀錄'}
                  </button>
                </div>
              )}
            </div>

            {/* Low-friction consumption actions */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                onClick={() => {
                  onUpdateItem(selectedItem.id, {
                    status: selectedItem.status === 'half' ? 'plenty' : 'half',
                  });
                }}
                className="py-2.5 rounded-2xl bg-[#F2EAE0] text-[#6B5445] text-xs font-medium"
              >
                {selectedItem.status === 'half' ? '改回充足' : '標記剩一半'}
              </button>
              <button
                onClick={() => {
                  onUpdateItem(selectedItem.id, { status: 'consumed' });
                  onSelectItem(null);
                }}
                className="py-2.5 rounded-2xl bg-[#7E9A84] text-white text-xs font-medium"
              >
                ✓ 吃完了
              </button>
              <button
                onClick={() => {
                  onUpdateItem(selectedItem.id, { status: 'wasted' });
                  onSelectItem(null);
                }}
                className="py-2.5 rounded-2xl bg-[#FAF0EE] text-[#B8665E] border border-[#EBC7C2] text-xs font-medium inline-flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> 過期丟棄
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
