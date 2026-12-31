import React, { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { HouseholdSnapshot } from '../types/models';
import { testGeminiApiKey } from '../services/visionService';

interface SettingsViewProps {
  snapshot: HouseholdSnapshot;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onUpdateHouseholdName: (name: string) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJson: (raw: string) => void;
  onResetDemo: () => void;
  onBack: () => void;
}

const WEEKDAYS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

export const SettingsView: React.FC<SettingsViewProps> = ({
  snapshot,
  apiKey,
  onSaveApiKey,
  onUpdateHouseholdName,
  onExportJson,
  onExportCsv,
  onImportJson,
  onResetDemo,
  onBack,
}) => {
  const [nameDraft, setNameDraft] = useState(snapshot.household.name);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [savedHint, setSavedHint] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const flash = (msg: string) => {
    setSavedHint(msg);
    setTimeout(() => setSavedHint(''), 2500);
  };

  const handleTestKey = async () => {
    const candidate = keyDraft.trim();
    if (!candidate) {
      setKeyStatus({ ok: false, message: '請先貼上 Gemini API Key 再測試' });
      return;
    }
    setTestingKey(true);
    setKeyStatus(null);
    const res = await testGeminiApiKey(candidate);
    setTestingKey(false);
    setKeyStatus(res);
    if (res.ok && candidate !== apiKey) {
      onSaveApiKey(candidate);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result));
        flash('備份檔案已成功匯入！');
      } catch (err) {
        flash(err instanceof Error ? err.message : '匯入失敗');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="font-serif text-[22px] font-semibold text-[#4A372B]">家庭空間與設定</h1>
          <p className="text-xs text-[#8E7868]">五大居家模組皆已啟用，免 Key 即可試用</p>
        </div>
        <button
          onClick={onBack}
          className="px-3 py-1.5 rounded-full bg-[#F2EAE0] text-xs font-medium text-[#6B5445]"
        >
          返回
        </button>
      </div>

      {savedHint && (
        <div className="rounded-2xl bg-[#EEF4EF] border border-[#D4E2D6] px-4 py-2.5 text-xs text-[#56725C] flex items-center gap-1.5">
          <Check className="w-4 h-4" />
          {savedHint}
        </div>
      )}

      {/* Household Profile */}
      <section className="cream-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center gap-2 font-serif text-sm font-semibold text-[#4A372B]">
          <Users className="w-4 h-4 text-[#D68C84]" />
          家庭空間資訊
        </div>
        <div className="flex gap-2">
          <input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            className="flex-1 rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-2 text-sm text-[#4A372B]"
          />
          <button
            onClick={() => {
              onUpdateHouseholdName(nameDraft.trim() || '我們的小家');
              flash('已更新家庭名稱');
            }}
            className="px-4 py-2 rounded-xl bg-[#D68C84] text-white text-xs font-medium"
          >
            儲存
          </button>
        </div>
        <div className="flex items-center justify-between text-xs text-[#8E7868] pt-1">
          <span>成員：{snapshot.household.members.join('、')} · {snapshot.children.length} 位小朋友</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#F2EAE0] text-[#6B5445]">
            代號 {snapshot.household.inviteCode}
          </span>
        </div>
      </section>

      {/* Optional Family Self-Paste Gemini API Key */}
      <section className="cream-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-serif text-sm font-semibold text-[#4A372B]">
            <KeyRound className="w-4 h-4 text-[#D68C84]" />
            AI 拍照辨識（選填 Key）
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
              apiKey
                ? 'bg-[#EEF4EF] text-[#5F7C65]'
                : 'bg-[#FBF5E6] text-[#9A7437]'
            }`}
          >
            {apiKey ? '已啟用實拍 AI' : '免 Key 試用中'}
          </span>
        </div>
        <p className="text-xs text-[#8E7868] leading-relaxed">
          不填就能完整試用全部功能！需要「實拍收據、食物與保存期限自動辨識」時，家人各自貼上 Gemini API Key 即可；金鑰僅存在這台裝置的瀏覽器，不會包含在 JSON 備份檔中。
        </p>
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            value={keyDraft}
            onChange={(e) => {
              setKeyDraft(e.target.value);
              setKeyStatus(null);
            }}
            placeholder="貼上 Gemini API Key（AIza...）"
            className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] pl-3 pr-10 py-2 text-xs text-[#4A372B]"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            aria-label={showKey ? '隱藏金鑰' : '顯示金鑰'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E7868] hover:text-[#4A372B]"
          >
            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              const trimmed = keyDraft.trim();
              onSaveApiKey(trimmed);
              flash(trimmed ? '已在本機儲存 Gemini API Key' : '已清除 API Key，切回免 Key 試用模式');
            }}
            className="flex-1 py-2 rounded-xl bg-[#D68C84] text-white text-xs font-medium"
          >
            儲存金鑰
          </button>
          <button
            onClick={handleTestKey}
            disabled={testingKey}
            className="px-3.5 py-2 rounded-xl bg-[#EEF4EF] text-[#56725C] text-xs font-medium inline-flex items-center gap-1 disabled:opacity-60"
          >
            {testingKey && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            測試連線
          </button>
          {apiKey && (
            <button
              onClick={() => {
                setKeyDraft('');
                setKeyStatus(null);
                onSaveApiKey('');
                flash('已清除本機金鑰');
              }}
              className="px-3 py-2 rounded-xl bg-[#FAF0EE] text-[#B8665E] text-xs font-medium"
            >
              清除
            </button>
          )}
        </div>
        {keyStatus && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] ${
              keyStatus.ok
                ? 'bg-[#EEF4EF] text-[#56725C] border border-[#D4E2D6]'
                : 'bg-[#FAF0EE] text-[#B8665E] border border-[#EBC7C2]'
            }`}
          >
            {keyStatus.message}
          </div>
        )}
      </section>

      {/* Storage Mode & Backup */}
      <section className="cream-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-serif text-sm font-semibold text-[#4A372B]">
            <HardDrive className="w-4 h-4 text-[#7E9A84]" />
            資料儲存：本機快取
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#EEF4EF] text-[#5F7C65] text-[11px] font-medium">
            免登入即用
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onExportJson}
            className="py-2 rounded-xl bg-[#F2EAE0] hover:bg-[#EAE0D5] text-xs font-medium text-[#6B5445] inline-flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> 匯出完整備份 (JSON)
          </button>
          <button
            onClick={onExportCsv}
            className="py-2 rounded-xl bg-[#F2EAE0] hover:bg-[#EAE0D5] text-xs font-medium text-[#6B5445] inline-flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> 匯出收支表 (CSV)
          </button>
          <button
            onClick={() => importRef.current?.click()}
            className="py-2 rounded-xl bg-[#FAF6F1] border border-[#E6DACD] text-xs font-medium text-[#6B5445] inline-flex items-center justify-center gap-1"
          >
            <Upload className="w-3.5 h-3.5" /> 匯入備份還原
          </button>
          <button
            onClick={() => {
              onResetDemo();
              flash('已重設為示範資料');
            }}
            className="py-2 rounded-xl bg-[#FAF0EE] text-xs font-medium text-[#B8665E] inline-flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> 重設示範資料
          </button>
          <input ref={importRef} type="file" accept="application/json" className="hidden" onChange={handleFileImport} />
        </div>

        <div className="rounded-2xl bg-[#FAF6F1] border border-dashed border-[#DFC9B6] p-3 flex items-start gap-2.5 text-xs text-[#6B5445]">
          <Cloud className="w-4 h-4 text-[#D68C84] shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-[#4A372B]">下一步：啟用雲端雙人即時同步</div>
            <div className="text-[11px] text-[#8E7868] mt-0.5">
              試用滿意後可一鍵切換至雲端同步，爸爸媽媽手機與客廳平板即時共用資料，本機資料也能直接帶上雲端。
            </div>
          </div>
        </div>
      </section>

      {/* All 5 Active Modules Status */}
      <section className="cream-card rounded-[24px] p-4 space-y-2">
        <div className="flex items-center gap-2 font-serif text-sm font-semibold text-[#4A372B] mb-1">
          <Sparkles className="w-4 h-4 text-[#D68C84]" />
          已啟用五大居家模組
        </div>
        {[
          '① 食材存放位置地圖 ＋ 效期紅綠燈 ＋ 雙格連拍',
          '② 全賣場收據拆帳 ＋ 現金／銀行／信用卡簡單收支',
          `③ 小朋友 7 日點數存摺（動態 Tab・每${WEEKDAYS[snapshot.household.weeklySettlementDay]}結算累積）`,
          '④ 抄字懲罰欠帳追蹤（分次核銷＋首頁置頂提醒）',
          '⑤ 家庭活動日曆 ＋ 小孩上下課與安親班接送課表',
        ].map((line) => (
          <div
            key={line}
            className="flex items-center justify-between rounded-2xl bg-[#EEF4EF]/65 px-3.5 py-2 text-xs text-[#4A372B]"
          >
            <span>{line}</span>
            <span className="px-2 py-0.5 rounded-full bg-[#7E9A84] text-white text-[10px] shrink-0 ml-2">
              使用中
            </span>
          </div>
        ))}
      </section>
    </div>
  );
};
