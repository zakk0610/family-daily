import React, { useRef, useState } from 'react';
import {
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  ImagePlus,
  Loader2,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FoodIconKey,
  InventoryItem,
  PAYMENT_METHODS,
  PaymentMethod,
  ReceiptLineItem,
  ReceiptRecord,
  StorageZone,
} from '../types/models';
import {
  analyzeExpiryLabelImage,
  analyzeFoodImage,
  analyzeReceiptImage,
  compressImageFile,
  getSampleReceipts,
} from '../services/visionService';
import { parseExpiryDateText } from '../utils/dateParser';
import { matchItemSmart, pickZoneIdByKind } from '../utils/smartMatcher';
import { FoodAvatar } from './FoodIllustrations';

export type CaptureMode = 'receipt' | 'food' | 'expiry';

interface CameraCaptureModalProps {
  open: boolean;
  initialMode?: CaptureMode;
  targetItemForExpiry?: InventoryItem | null;
  zones: StorageZone[];
  inventory: InventoryItem[];
  householdId: string;
  members: string[];
  apiKey: string;
  onClose: () => void;
  onSaveReceiptAndFoods: (receipt: ReceiptRecord, newFoods: InventoryItem[]) => void;
  onSaveSingleFood: (item: InventoryItem) => void;
  onUpdateItemExpiry: (itemId: string, expiryDate: string, photoDataUrl?: string) => void;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const EXPIRY_PRINT_SAMPLES = [
  { label: '民國 116.01.18', text: '有效日期 116.01.18' },
  { label: '西元 2027.02.15', text: '2027.02.15' },
  { label: 'EXP 20 JAN 27', text: 'EXP 20 JAN 27' },
  { label: '賞味 27.01.28', text: '賞味期限 27.01.28' },
  { label: '製造+90天', text: '製造 2026.12.20 保存期限 90天' },
];

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  open,
  initialMode = 'food',
  targetItemForExpiry = null,
  zones,
  householdId,
  members,
  apiKey,
  onClose,
  onSaveReceiptAndFoods,
  onSaveSingleFood,
  onUpdateItemExpiry,
}) => {
  // Unified 2-tab UX: "food" (2-slot Food + Expiry) vs "receipt" (Any Store Receipt)
  // When targetItemForExpiry is passed, show focused expiry update view for that item.
  const [tab, setTab] = useState<'food' | 'receipt'>(initialMode === 'receipt' ? 'receipt' : 'food');
  const [loadingSlot, setLoadingSlot] = useState<'' | 'receipt' | 'food' | 'expiry'>('');
  const [statusNote, setStatusNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Receipt flow
  const [receiptStep, setReceiptStep] = useState<'capture' | 'review' | 'place'>('capture');
  const [receiptPhoto, setReceiptPhoto] = useState<string | undefined>(undefined);
  const [storeName, setStoreName] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().slice(0, 10));
  const [payer, setPayer] = useState(members[0] || '媽媽');
  const [method, setMethod] = useState<PaymentMethod>('credit');
  const [lineItems, setLineItems] = useState<ReceiptLineItem[]>([]);
  const [placementMap, setPlacementMap] = useState<Record<string, { include: boolean; zoneId: string; days: number }>>({});

  // Combined 2-Slot Food + Expiry state (Photo #1 = Food, Photo #2 = Expiry Date)
  const [foodPhoto, setFoodPhoto] = useState<string | undefined>(undefined);
  const [expiryPhoto, setExpiryPhoto] = useState<string | undefined>(undefined);
  const [foodName, setFoodName] = useState('');
  const [foodQty, setFoodQty] = useState('1 份');
  const [foodZoneId, setFoodZoneId] = useState(zones[0]?.id || 'z-fridge');
  const [foodExpiry, setFoodExpiry] = useState(addDaysIso(7));
  const [expiryLockedByScan, setExpiryLockedByScan] = useState(false);
  const [foodIcon, setFoodIcon] = useState<FoodIconKey | undefined>(undefined);
  const [foodPrice, setFoodPrice] = useState('');
  const [smartHint, setSmartHint] = useState('');
  const [showExpiryTextHelper, setShowExpiryTextHelper] = useState(false);
  const [expiryRawText, setExpiryRawText] = useState('');
  const [expiryFormatNote, setExpiryFormatNote] = useState('');

  const receiptInputRef = useRef<HTMLInputElement>(null);
  const foodInputRef = useRef<HTMLInputElement>(null);
  const expiryInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTab(initialMode === 'receipt' ? 'receipt' : 'food');
      setReceiptStep('capture');
      setErrorMsg('');
      setStatusNote('');
      setShowExpiryTextHelper(initialMode === 'expiry' || Boolean(targetItemForExpiry));
      if (targetItemForExpiry) {
        setFoodExpiry(targetItemForExpiry.expiryDate);
        setExpiryPhoto(undefined);
        setExpiryRawText('');
        setExpiryFormatNote('');
      }
    }
  }, [open, initialMode, targetItemForExpiry]);

  if (!open) return null;

  const zoneKindOf = (zoneId: string) => zones.find((z) => z.id === zoneId)?.kind || 'fridge';

  const applySmartKeywordMatch = (name: string) => {
    setFoodName(name);
    if (!name.trim()) {
      setSmartHint('');
      setFoodIcon(undefined);
      return;
    }
    const matched = matchItemSmart(name);
    const recommendedZoneId = pickZoneIdByKind(zones, matched.zoneKind);
    const zoneLabel = zones.find((z) => z.id === recommendedZoneId)?.name || '冷藏';
    setFoodZoneId(recommendedZoneId);
    setFoodIcon(matched.icon);
    if (!expiryLockedByScan) {
      setFoodExpiry(addDaysIso(matched.suggestedDays));
    }
    if (matched.matchedRule) {
      setSmartHint(
        `智慧比對「${matched.matchedRule}」→ 推薦放【${zoneLabel}】${
          expiryLockedByScan ? '（保留你拍到的效期）' : `、建議 ${matched.suggestedDays} 天`
        }`
      );
    } else {
      setSmartHint(`新食材！已自動生成文字標章「${matched.coreBadgeText}」`);
    }
  };

  const handleReceiptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setStatusNote('');
    setLoadingSlot('receipt');
    try {
      const compressed = await compressImageFile(file);
      setReceiptPhoto(compressed);
      const result = await analyzeReceiptImage(compressed, zones, apiKey);
      // Enhance every parsed item with smart keyword matcher defaults
      const enriched = result.items.map((item) => {
        const m = matchItemSmart(item.name);
        return {
          ...item,
          suggestedZoneId: item.suggestedZoneId || pickZoneIdByKind(zones, m.zoneKind),
          suggestedDays: item.suggestedDays || m.suggestedDays,
          icon: item.icon && item.icon !== 'box' ? item.icon : m.icon,
        };
      });
      setStoreName(result.storeName);
      setReceiptDate(result.date);
      setLineItems(enriched);
      if (result.note) setStatusNote(result.note);
      setReceiptStep('review');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '收據辨識失敗');
    } finally {
      setLoadingSlot('');
    }
  };

  const handleFoodPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setStatusNote('');
    setLoadingSlot('food');
    try {
      const compressed = await compressImageFile(file);
      setFoodPhoto(compressed);
      const result = await analyzeFoodImage(compressed, zones, apiKey);
      const m = matchItemSmart(result.name);
      setFoodName(result.name);
      setFoodQty(result.quantityLabel);
      setFoodZoneId(result.suggestedZoneId || pickZoneIdByKind(zones, m.zoneKind));
      setFoodIcon(result.icon !== 'box' ? result.icon : m.icon);
      if (result.expiryDate) {
        setFoodExpiry(result.expiryDate);
        setExpiryLockedByScan(true);
        setExpiryFormatNote(`第 1 張照片已同時讀到效期 ${result.expiryDate}`);
      } else if (!expiryLockedByScan) {
        setFoodExpiry(addDaysIso(result.suggestedDays || m.suggestedDays));
      }
      if (result.note) setStatusNote(result.note);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '食物照片辨識失敗');
    } finally {
      setLoadingSlot('');
    }
  };

  const handleExpiryPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setStatusNote('');
    setLoadingSlot('expiry');
    try {
      const compressed = await compressImageFile(file);
      setExpiryPhoto(compressed);
      const res = await analyzeExpiryLabelImage(compressed, apiKey);
      setFoodExpiry(res.isoDate);
      setExpiryLockedByScan(true);
      setExpiryRawText(res.rawMatched);
      setExpiryFormatNote(`${res.detectedFormat} → ${res.isoDate}${res.note ? `（${res.note}）` : ''}`);
      if (res.source === 'offline-template') {
        setStatusNote('免 Key 試用模式已示範換算台灣民國年！下方也可輸入任意包裝印字測試。');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '有效期限辨識失敗');
    } finally {
      setLoadingSlot('');
    }
  };

  const handleParseExpiryText = (text: string) => {
    setExpiryRawText(text);
    const parsed = parseExpiryDateText(text);
    if (parsed) {
      setFoodExpiry(parsed.isoDate);
      setExpiryLockedByScan(true);
      setExpiryFormatNote(`${parsed.detectedFormat} → ${parsed.isoDate}${parsed.note ? `（${parsed.note}）` : ''}`);
    } else {
      setExpiryFormatNote('');
    }
  };

  const loadSampleReceipt = (key: 'costco' | 'pxmart' | 'carrefour') => {
    const sample = getSampleReceipts(zones)[key];
    setReceiptPhoto(undefined);
    setStoreName(sample.storeName);
    setReceiptDate(sample.date);
    setMethod(key === 'pxmart' ? 'cash' : 'credit');
    setLineItems(sample.items);
    setStatusNote('已載入台灣實境收據示範，修改任何品名也會即時觸發智慧關鍵字歸類！');
    setReceiptStep('review');
  };

  const updateLineItem = (id: string, patch: Partial<ReceiptLineItem>) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.name !== undefined) {
          const m = matchItemSmart(patch.name);
          next.category = m.category;
          next.isFood = m.isFood;
          next.suggestedZoneId = pickZoneIdByKind(zones, m.zoneKind);
          next.suggestedDays = m.suggestedDays;
          next.icon = m.icon;
        } else if (patch.category) {
          const meta = EXPENSE_CATEGORIES.find((c) => c.id === patch.category);
          if (meta) next.isFood = meta.isFoodDefault;
        }
        return next;
      })
    );
  };

  const addBlankLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}`,
        name: '',
        originalPrice: 100,
        discount: 0,
        finalPrice: 100,
        category: 'fresh',
        isFood: true,
        isProxyBuy: false,
        suggestedZoneId: zones[0]?.id || 'z-fridge',
        suggestedDays: 7,
      },
    ]);
  };

  const goToPlacementStep = () => {
    const foodItems = lineItems.filter((i) => i.isFood && !i.isProxyBuy);
    if (foodItems.length === 0) {
      finalizeReceipt([]);
      return;
    }
    const nextMap: Record<string, { include: boolean; zoneId: string; days: number }> = {};
    foodItems.forEach((f) => {
      const m = matchItemSmart(f.name);
      nextMap[f.id] = {
        include: true,
        zoneId: f.suggestedZoneId || pickZoneIdByKind(zones, m.zoneKind),
        days: f.suggestedDays || m.suggestedDays,
      };
    });
    setPlacementMap(nextMap);
    setReceiptStep('place');
  };

  const finalizeReceipt = (foodsToCreate?: InventoryItem[]) => {
    const totalPaid = lineItems.reduce((s, i) => s + i.finalPrice, 0);
    const proxyTotal = lineItems.filter((i) => i.isProxyBuy).reduce((s, i) => s + i.finalPrice, 0);
    const familyTotal = totalPaid - proxyTotal;
    const receiptId = `rcp-${Date.now()}`;
    const todayStr = new Date().toISOString().slice(0, 10);

    const newFoods: InventoryItem[] =
      foodsToCreate ??
      lineItems
        .filter((item) => item.isFood && !item.isProxyBuy && placementMap[item.id]?.include)
        .map((item, idx) => {
          const cfg = placementMap[item.id];
          const m = matchItemSmart(item.name);
          return {
            id: `inv-${Date.now()}-${idx}`,
            householdId,
            name: item.name || '未命名食材',
            zoneId: cfg?.zoneId || pickZoneIdByKind(zones, m.zoneKind),
            quantityLabel: '1 份',
            expiryDate: addDaysIso(cfg?.days || m.suggestedDays),
            addedDate: receiptDate || todayStr,
            opened: false,
            status: 'plenty',
            price: item.finalPrice,
            receiptId,
            icon: item.icon || m.icon || 'box',
            updatedAt: todayStr,
          };
        });

    onSaveReceiptAndFoods(
      {
        id: receiptId,
        householdId,
        storeName: storeName.trim() || '賣場採購',
        date: receiptDate || todayStr,
        payer,
        method,
        totalPaid,
        familyTotal,
        proxyTotal,
        items: lineItems.map((i) => ({ ...i, addedToInventory: Boolean(placementMap[i.id]?.include) })),
        photoDataUrl: receiptPhoto,
        createdAt: todayStr,
      },
      newFoods
    );
    onClose();
  };

  const handleSaveFood = () => {
    if (targetItemForExpiry) {
      onUpdateItemExpiry(targetItemForExpiry.id, foodExpiry, foodPhoto);
      onClose();
      return;
    }
    const trimmedName = foodName.trim();
    if (!trimmedName && !foodPhoto && !expiryPhoto) {
      setErrorMsg('請先拍一張食物照片，或隨意輸入名稱即可存檔');
      return;
    }
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const shortDate = `${today.getMonth() + 1}/${today.getDate()}`;
    const zoneShort = zones.find((z) => z.id === foodZoneId)?.shortName || '冰箱';
    const finalName = trimmedName || `${zoneShort}食材 ${shortDate}`;

    onSaveSingleFood({
      id: `inv-${Date.now()}`,
      householdId,
      name: finalName,
      zoneId: foodZoneId,
      quantityLabel: foodQty.trim() || '1 份',
      expiryDate: foodExpiry,
      addedDate: todayStr,
      opened: false,
      status: 'plenty',
      price: foodPrice ? Number(foodPrice) : undefined,
      photoDataUrl: foodPhoto || expiryPhoto,
      icon: foodIcon || 'box',
      updatedAt: todayStr,
    });
    // Reset draft for next capture
    setFoodPhoto(undefined);
    setExpiryPhoto(undefined);
    setFoodName('');
    setExpiryLockedByScan(false);
    setSmartHint('');
    setExpiryFormatNote('');
    onClose();
  };

  const totalSum = lineItems.reduce((s, i) => s + i.finalPrice, 0);
  const proxySum = lineItems.filter((i) => i.isProxyBuy).reduce((s, i) => s + i.finalPrice, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#4A372B]/35 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-[480px] max-h-[92vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[#FAF6F1] border border-[#E6DACD] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#EDE3D8] bg-[#FFFDFB]">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#4A372B] flex items-center gap-1.5">
              <Camera className="w-5 h-5 text-[#D68C84]" />
              {targetItemForExpiry ? `更新效期：${targetItemForExpiry.name}` : '無腦拍照助手'}
            </h2>
            <p className="text-xs text-[#8E7868]">
              {targetItemForExpiry
                ? '拍包裝有效期限或補拍實物照，立即更新倒數'
                : '食物 1 張＋效期 1 張一步入庫，或直接拍各家收據拆帳'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉"
            className="w-9 h-9 rounded-full bg-[#F3ECE4] text-[#6B5445] flex items-center justify-center hover:bg-[#EAE0D5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean 2-Tab Bar (hidden when updating single existing item) */}
        {!targetItemForExpiry && (
          <div className="px-5 pt-3 pb-2 bg-[#FAF6F1]">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl cream-pill-tray">
              <button
                onClick={() => { setTab('food'); setErrorMsg(''); }}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
                  tab === 'food' ? 'bg-[#D68C84] text-white shadow-sm' : 'text-[#6B5445]'
                }`}
              >
                <Utensils className="w-3.5 h-3.5" />
                拍食物＋效期（兩張）
              </button>
              <button
                onClick={() => { setTab('receipt'); setErrorMsg(''); }}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
                  tab === 'receipt' ? 'bg-[#D68C84] text-white shadow-sm' : 'text-[#6B5445]'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                拍各家收據拆帳
              </button>
            </div>
          </div>
        )}

        {/* Hidden real camera file inputs */}
        <input ref={receiptInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleReceiptFile} />
        <input ref={foodInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFoodPhotoFile} />
        <input ref={expiryInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleExpiryPhotoFile} />

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3.5">
          {errorMsg && (
            <div className="rounded-2xl bg-[#FAF0EE] border border-[#EBC7C2] px-4 py-2.5 text-xs text-[#B8665E]">
              {errorMsg}
            </div>
          )}

          {statusNote && !loadingSlot && (
            <div className="rounded-2xl bg-[#EEF4EF] border border-[#D4E2D6] px-3.5 py-2.5 text-xs text-[#56725C] flex items-start gap-2">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#7E9A84]" />
              <span>{statusNote}</span>
            </div>
          )}

          {/* TAB 1: 2-SLOT FOOD + EXPIRY CAPTURE (OR EXISTING ITEM EXPIRY UPDATE) */}
          {(tab === 'food' || targetItemForExpiry) && (
            <div className="space-y-3.5">
              {/* Side-by-side 2-photo capture cards */}
              <div className="grid grid-cols-2 gap-2.5">
                {/* Slot 1: Food Photo */}
                <button
                  onClick={() => foodInputRef.current?.click()}
                  className="rounded-3xl border-2 border-dashed border-[#DF9B94] bg-[#FFFDFB] hover:bg-[#FAF0EE]/40 transition p-3.5 flex flex-col items-center justify-center gap-2 text-center min-h-[144px] relative overflow-hidden"
                >
                  {loadingSlot === 'food' ? (
                    <Loader2 className="w-6 h-6 text-[#D68C84] animate-spin" />
                  ) : foodPhoto ? (
                    <>
                      <img src={foodPhoto} alt="食物" className="w-20 h-20 rounded-2xl object-cover border border-[#E6DACD]" />
                      <span className="text-[11px] font-medium text-[#5F7C65]">✓ 第 1 張已拍（點重拍）</span>
                    </>
                  ) : (
                    <>
                      <div className="w-11 h-11 rounded-full bg-[#FAF0EE] text-[#D68C84] flex items-center justify-center">
                        <Camera className="w-5 h-5" />
                      </div>
                      <div className="text-xs font-semibold text-[#4A372B]">
                        {targetItemForExpiry ? '補拍食物照（選填）' : '① 拍食物／包裝'}
                      </div>
                      <div className="text-[10px] text-[#8E7868]">存成實拍縮圖</div>
                    </>
                  )}
                </button>

                {/* Slot 2: Expiry Date Photo */}
                <button
                  onClick={() => expiryInputRef.current?.click()}
                  className="rounded-3xl border-2 border-dashed border-[#B7CBB9] bg-[#FFFDFB] hover:bg-[#EEF4EF]/50 transition p-3.5 flex flex-col items-center justify-center gap-2 text-center min-h-[144px] relative overflow-hidden"
                >
                  {loadingSlot === 'expiry' ? (
                    <Loader2 className="w-6 h-6 text-[#7E9A84] animate-spin" />
                  ) : expiryPhoto ? (
                    <>
                      <img src={expiryPhoto} alt="效期" className="w-20 h-20 rounded-2xl object-cover border border-[#D4E2D6]" />
                      <span className="text-[11px] font-medium text-[#5F7C65]">✓ 第 2 張已抓效期</span>
                    </>
                  ) : (
                    <>
                      <div className="w-11 h-11 rounded-full bg-[#EEF4EF] text-[#5F7C65] flex items-center justify-center">
                        <CalendarClock className="w-5 h-5" />
                      </div>
                      <div className="text-xs font-semibold text-[#4A372B]">② 拍保存期限</div>
                      <div className="text-[10px] text-[#8E7868]">民國／西元自動換算</div>
                    </>
                  )}
                </button>
              </div>

              {/* Parsed Expiry Feedback + Quick Print Parser */}
              {expiryFormatNote && (
                <div className="rounded-2xl bg-[#EEF4EF] border border-[#D4E2D6] px-3.5 py-2 text-xs text-[#56725C] font-medium">
                  📅 {expiryFormatNote}
                </div>
              )}

              <div className="cream-card rounded-2xl p-3.5 space-y-3">
                {!targetItemForExpiry && (
                  <>
                    <div className="flex items-center gap-3">
                      <FoodAvatar
                        name={foodName || '食'}
                        photoDataUrl={foodPhoto}
                        icon={foodIcon}
                        zoneKind={zoneKindOf(foodZoneId)}
                        sizeClass="w-12 h-12"
                      />
                      <div className="flex-1 min-w-0">
                        <label className="text-[11px] text-[#8E7868]">
                          食材名稱（可不填，有拍照即可直接存）
                        </label>
                        <input
                          value={foodName}
                          onChange={(e) => applySmartKeywordMatch(e.target.value)}
                          placeholder="留空也可以！打字會自動推薦位置與效期"
                          className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm text-[#4A372B]"
                        />
                      </div>
                    </div>

                    {smartHint && (
                      <div className="rounded-xl bg-[#FAF6F1] border border-[#E8DDD1] px-3 py-1.5 text-[11px] text-[#6B5445] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#D68C84] shrink-0" />
                        <span>{smartHint}</span>
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] text-[#8E7868] block mb-1.5">存放位置</label>
                      <div className="flex flex-wrap gap-1.5">
                        {zones.map((z) => (
                          <button
                            key={z.id}
                            onClick={() => setFoodZoneId(z.id)}
                            className={`px-3 py-1 rounded-full text-xs transition ${
                              foodZoneId === z.id
                                ? 'bg-[#D68C84] text-white font-medium'
                                : 'bg-[#F2EAE0] text-[#6B5445]'
                            }`}
                          >
                            {z.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] text-[#8E7868]">保存期限</label>
                      <button
                        onClick={() => setShowExpiryTextHelper((v) => !v)}
                        className="text-[11px] text-[#B8665E] underline"
                      >
                        {showExpiryTextHelper ? '收起印字換算' : '測試印字換算'}
                      </button>
                    </div>
                    <input
                      type="date"
                      value={foodExpiry}
                      onChange={(e) => {
                        setFoodExpiry(e.target.value);
                        setExpiryLockedByScan(true);
                      }}
                      className="mt-1 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm text-[#4A372B]"
                    />
                  </div>
                  {!targetItemForExpiry && (
                    <div>
                      <label className="text-[11px] text-[#8E7868]">份量 / 金額(選填)</label>
                      <div className="mt-1 flex gap-1.5">
                        <input
                          value={foodQty}
                          onChange={(e) => setFoodQty(e.target.value)}
                          placeholder="1 份"
                          className="w-1/2 rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2 py-1.5 text-sm"
                        />
                        <input
                          type="number"
                          value={foodPrice}
                          onChange={(e) => setFoodPrice(e.target.value)}
                          placeholder="$"
                          className="w-1/2 rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {showExpiryTextHelper && (
                  <div className="pt-2 border-t border-[#EFE6DC] space-y-2">
                    <input
                      value={expiryRawText}
                      onChange={(e) => handleParseExpiryText(e.target.value)}
                      placeholder="輸入包裝印字（例：116.01.18 或 EXP 20 JAN 27）"
                      className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {EXPIRY_PRINT_SAMPLES.map((s) => (
                        <button
                          key={s.label}
                          onClick={() => handleParseExpiryText(s.text)}
                          className="px-2 py-1 rounded-full bg-[#F2EAE0] text-[11px] text-[#6B5445]"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={handleSaveFood}
                className="w-full rounded-full bg-[#D68C84] hover:bg-[#BE7168] text-white text-sm font-medium py-3 shadow-sm transition flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {targetItemForExpiry ? '更新保存期限' : '放進冰箱並開始倒數'}
              </button>
            </div>
          )}

          {/* TAB 2: RECEIPT CAPTURE */}
          {!targetItemForExpiry && tab === 'receipt' && (
            <>
              {loadingSlot === 'receipt' && (
                <div className="cream-card rounded-2xl p-6 flex flex-col items-center gap-2 text-center">
                  <Loader2 className="w-7 h-7 text-[#D68C84] animate-spin" />
                  <div className="text-sm font-medium">正在辨識各家收據並智慧歸類...</div>
                </div>
              )}

              {loadingSlot !== 'receipt' && receiptStep === 'capture' && (
                <div className="space-y-4">
                  <button
                    onClick={() => receiptInputRef.current?.click()}
                    className="w-full rounded-3xl border-2 border-dashed border-[#DF9B94] bg-[#FFFDFB] hover:bg-[#FAF0EE]/50 transition p-7 flex flex-col items-center gap-2.5 text-center"
                  >
                    <div className="w-14 h-14 rounded-full bg-[#FAF0EE] text-[#D68C84] flex items-center justify-center shadow-sm">
                      <Camera className="w-7 h-7" />
                    </div>
                    <div className="font-serif text-base font-semibold text-[#4A372B]">
                      拍下任意賣場收據或明細截圖
                    </div>
                    <p className="text-xs text-[#8E7868] max-w-[260px]">
                      好市多、全聯、家樂福、超商皆支援，智慧關鍵字自動排除非食材並歸位冰箱
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#D68C84] text-white text-xs font-medium px-4 py-2">
                      <ImagePlus className="w-3.5 h-3.5" />
                      開啟相機 / 選擇照片
                    </span>
                  </button>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#8E7868] px-1">點一張台灣常見收據試跑流程：</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: 'costco' as const, title: '好市多', sub: '信用卡＋代購' },
                        { key: 'pxmart' as const, title: '全聯', sub: '現金拆帳' },
                        { key: 'carrefour' as const, title: '家樂福', sub: '冷凍＋育兒' },
                      ].map((s) => (
                        <button
                          key={s.key}
                          onClick={() => loadSampleReceipt(s.key)}
                          className="cream-card rounded-2xl p-3 text-left hover:border-[#D68C84] transition"
                        >
                          <div className="text-sm font-semibold text-[#4A372B]">{s.title}</div>
                          <div className="text-[11px] text-[#8E7868] mt-0.5">{s.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {loadingSlot !== 'receipt' && receiptStep === 'review' && (
                <div className="space-y-3">
                  <div className="cream-card rounded-2xl p-3.5 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-[#8E7868]">店家名稱</label>
                        <input
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                          className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-[#8E7868]">消費日期</label>
                        <input
                          type="date"
                          value={receiptDate}
                          onChange={(e) => setReceiptDate(e.target.value)}
                          className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[#EFE6DC]">
                      <span className="text-[#8E7868]">付款方式</span>
                      <div className="flex gap-1.5">
                        {PAYMENT_METHODS.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setMethod(m.id)}
                            className={`px-3 py-1 rounded-full text-xs transition ${
                              method === m.id ? 'bg-[#4A372B] text-[#FAF6F1] font-medium' : 'bg-[#F2EAE0] text-[#6B5445]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-medium text-[#6B5445]">
                        已拆出 {lineItems.length} 筆（改品名會自動智慧分類）
                      </span>
                      <button
                        onClick={addBlankLineItem}
                        className="inline-flex items-center gap-1 text-xs text-[#B8665E] font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" /> 補一筆
                      </button>
                    </div>

                    {lineItems.map((item) => (
                      <div
                        key={item.id}
                        className={`cream-card rounded-2xl p-3 space-y-2 ${
                          item.isProxyBuy ? 'border-dashed border-[#D4AE6E] bg-[#FBF5E6]/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <input
                            value={item.name}
                            onChange={(e) => updateLineItem(item.id, { name: e.target.value })}
                            placeholder="輸入品名（例：冷凍水餃、衛生紙）"
                            className="flex-1 bg-transparent text-sm font-medium text-[#4A372B] focus:outline-none border-b border-transparent focus:border-[#D68C84]"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs text-[#8E7868]">NT$</span>
                            <input
                              type="number"
                              value={item.finalPrice}
                              onChange={(e) => updateLineItem(item.id, { finalPrice: Math.max(0, Number(e.target.value)) })}
                              className="w-16 text-right font-serif font-semibold text-sm bg-[#FAF6F1] rounded-lg px-1.5 py-0.5 border border-[#E6DACD]"
                            />
                            <button
                              onClick={() => setLineItems((p) => p.filter((x) => x.id !== item.id))}
                              className="p-1 text-[#AE9A8B] hover:text-[#B8665E]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {item.discount > 0 && (
                          <div className="text-[11px] text-[#5F7C65] bg-[#EEF4EF] inline-block px-2 py-0.5 rounded-full">
                            原價 ${item.originalPrice} · 自動扣抵折價 -${item.discount}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1">
                          {EXPENSE_CATEGORIES.slice(0, 7).map((cat) => (
                            <button
                              key={cat.id}
                              onClick={() => updateLineItem(item.id, { category: cat.id })}
                              className={`px-2 py-0.5 rounded-full text-[11px] transition ${
                                item.category === cat.id ? 'text-white font-medium' : 'bg-[#F2EAE0] text-[#6B5445]'
                              }`}
                              style={item.category === cat.id ? { backgroundColor: cat.color } : undefined}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-1 text-[11px] text-[#8E7868]">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.isFood}
                              onChange={(e) => updateLineItem(item.id, { isFood: e.target.checked })}
                              className="accent-[#7E9A84]"
                            />
                            放進冰箱庫存
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.isProxyBuy}
                              onChange={(e) => updateLineItem(item.id, { isProxyBuy: e.target.checked })}
                              className="accent-[#D4AE6E]"
                            />
                            親友代購（不計入支出）
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="cream-card rounded-2xl p-3.5 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-[#8E7868]">
                        家庭支出 <span className="font-semibold text-[#4A372B]">NT$ {(totalSum - proxySum).toLocaleString()}</span>
                      </div>
                      {proxySum > 0 && <div className="text-[11px] text-[#A57E3F]">另含代購 NT$ {proxySum.toLocaleString()}</div>}
                    </div>
                    <button
                      onClick={goToPlacementStep}
                      className="inline-flex items-center gap-1 rounded-full bg-[#D68C84] hover:bg-[#BE7168] text-white text-sm font-medium px-4 py-2.5"
                    >
                      下一步：食材歸位 <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {loadingSlot !== 'receipt' && receiptStep === 'place' && (
                <div className="space-y-3">
                  <div className="text-xs text-[#6B5445] px-1">
                    智慧關鍵字已先幫每樣食材分好位置與保存天數，不對再點一下切換即可：
                  </div>
                  {lineItems
                    .filter((i) => i.isFood && !i.isProxyBuy)
                    .map((item) => {
                      const cfg = placementMap[item.id] || { include: true, zoneId: zones[0].id, days: 7 };
                      return (
                        <div key={item.id} className="cream-card rounded-2xl p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={cfg.include}
                                onChange={(e) =>
                                  setPlacementMap((prev) => ({
                                    ...prev,
                                    [item.id]: { ...cfg, include: e.target.checked },
                                  }))
                                }
                                className="accent-[#D68C84] w-4 h-4"
                              />
                              <span className="text-sm font-medium text-[#4A372B]">{item.name}</span>
                            </div>
                            <span className="text-xs text-[#8E7868]">約 {cfg.days} 天到期</span>
                          </div>
                          {cfg.include && (
                            <div className="flex flex-wrap gap-1.5 pl-6">
                              {zones.map((z) => (
                                <button
                                  key={z.id}
                                  onClick={() =>
                                    setPlacementMap((prev) => ({
                                      ...prev,
                                      [item.id]: { ...cfg, zoneId: z.id, days: z.defaultDays },
                                    }))
                                  }
                                  className={`px-2.5 py-1 rounded-full text-xs transition ${
                                    cfg.zoneId === z.id ? 'bg-[#D68C84] text-white font-medium' : 'bg-[#F2EAE0] text-[#6B5445]'
                                  }`}
                                >
                                  {z.shortName}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => setReceiptStep('review')}
                      className="px-4 py-2.5 rounded-full bg-[#F2EAE0] text-[#6B5445] text-sm font-medium"
                    >
                      上一步
                    </button>
                    <button
                      onClick={() => finalizeReceipt()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D68C84] hover:bg-[#BE7168] text-white text-sm font-medium py-2.5"
                    >
                      <Check className="w-4 h-4" />
                      完成記帳＋放進冰箱
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
