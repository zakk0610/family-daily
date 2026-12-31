import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  ClassSlotKind,
  FamilyEvent,
  FamilyEventKind,
  HouseholdSnapshot,
  WeeklyClassSlot,
} from '../types/models';

interface CalendarViewProps {
  snapshot: HouseholdSnapshot;
  onAddEvent: (ev: Omit<FamilyEvent, 'id'>) => void;
  onDeleteEvent: (id: string) => void;
  onAddScheduleSlot: (slot: Omit<WeeklyClassSlot, 'id'>) => void;
  onDeleteScheduleSlot: (id: string) => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const SLOT_KIND_META: Record<ClassSlotKind, { label: string; bg: string; text: string }> = {
  school: { label: '學校上下課', bg: '#F2EAE0', text: '#6B5445' },
  afterschool: { label: '安親班', bg: '#EEF4EF', text: '#56725C' },
  talent: { label: '才藝／美語', bg: '#FAF0EE', text: '#B8665E' },
  pickup: { label: '接送提醒', bg: '#FBF5E6', text: '#9A7437' },
};

const EVENT_KIND_META: Record<FamilyEventKind, { label: string; bg: string; text: string }> = {
  override: { label: '臨時接送異動', bg: '#D68C84', text: '#FFFFFF' },
  family: { label: '家庭活動', bg: '#7E9A84', text: '#FFFFFF' },
  school_notice: { label: '學校通知', bg: '#D4AE6E', text: '#FFFFFF' },
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  snapshot,
  onAddEvent,
  onDeleteEvent,
  onAddScheduleSlot,
  onDeleteScheduleSlot,
}) => {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const [subTab, setSubTab] = useState<'calendar' | 'schedule'>('calendar');
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-11
  const [selectedIso, setSelectedIso] = useState(todayIso);

  // Add event form
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [evKind, setEvKind] = useState<FamilyEventKind>('family');
  const [evTitle, setEvTitle] = useState('');
  const [evTime, setEvTime] = useState('17:30');
  const [evChildId, setEvChildId] = useState('');
  const [evAssignee, setEvAssignee] = useState('媽媽接');

  // Weekly schedule editor state
  const [scheduleChildId, setScheduleChildId] = useState(snapshot.children[0]?.id || '');
  const [scheduleDay, setScheduleDay] = useState(today.getDay() === 0 ? 1 : today.getDay());
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [slotKind, setSlotKind] = useState<ClassSlotKind>('afterschool');
  const [slotStart, setSlotStart] = useState('12:00');
  const [slotEnd, setSlotEnd] = useState('18:30');
  const [slotTitle, setSlotTitle] = useState('');
  const [slotAssignee, setSlotAssignee] = useState('安親班接 → 媽媽18:30接');

  const childMap = useMemo(() => {
    const m: Record<string, { name: string; color: string }> = {};
    snapshot.children.forEach((c) => {
      m[c.id] = { name: c.name, color: c.color };
    });
    return m;
  }, [snapshot.children]);

  const calendarDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startPad = first.getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startPad; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ iso: `${viewYear}-${pad(viewMonth + 1)}-${pad(d)}`, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, FamilyEvent[]> = {};
    snapshot.familyEvents.forEach((ev) => {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    });
    return map;
  }, [snapshot.familyEvents]);

  const selectedDayOfWeek = useMemo(() => {
    const [y, m, d] = selectedIso.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1).getDay();
  }, [selectedIso]);

  const selectedDayEvents = useMemo(
    () => (eventsByDate[selectedIso] || []).sort((a, b) => (a.time || '').localeCompare(b.time || '')),
    [eventsByDate, selectedIso]
  );

  const selectedDayClasses = useMemo(
    () =>
      snapshot.weeklySchedules
        .filter((s) => s.dayOfWeek === selectedDayOfWeek)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [snapshot.weeklySchedules, selectedDayOfWeek]
  );

  const activeChildSlots = useMemo(
    () =>
      snapshot.weeklySchedules
        .filter((s) => s.childId === (scheduleChildId || snapshot.children[0]?.id) && s.dayOfWeek === scheduleDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [snapshot.weeklySchedules, scheduleChildId, snapshot.children, scheduleDay]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleCreateEvent = () => {
    if (!evTitle.trim()) return;
    onAddEvent({
      date: selectedIso,
      time: evTime || undefined,
      title: evTitle.trim(),
      kind: evKind,
      childId: evChildId || undefined,
      assignee: evAssignee.trim() || undefined,
    });
    setEvTitle('');
    setShowAddEvent(false);
  };

  const handleCreateSlot = () => {
    const cid = scheduleChildId || snapshot.children[0]?.id;
    if (!cid || !slotTitle.trim()) return;
    onAddScheduleSlot({
      childId: cid,
      dayOfWeek: scheduleDay,
      startTime: slotStart,
      endTime: slotEnd || undefined,
      title: slotTitle.trim(),
      kind: slotKind,
      assignee: slotAssignee.trim() || undefined,
    });
    setSlotTitle('');
    setShowAddSlot(false);
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="font-serif text-[22px] font-semibold text-[#4A372B]">家庭與安親日曆</h1>
          <p className="text-xs text-[#8E7868]">固定上下課課表與臨時改期分層，接送不漏接</p>
        </div>
        <button
          onClick={() => {
            if (subTab === 'calendar') setShowAddEvent((v) => !v);
            else setShowAddSlot((v) => !v);
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#D68C84] text-white text-xs font-medium shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" /> {subTab === 'calendar' ? '加活動/異動' : '加課表時段'}
        </button>
      </div>

      {/* 2 Clean Layers Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl cream-pill-tray">
        <button
          onClick={() => setSubTab('calendar')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
            subTab === 'calendar' ? 'bg-[#FFFDFB] text-[#4A372B] shadow-sm' : 'text-[#7E6553]'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5 text-[#D68C84]" />
          月曆活動與異動
        </button>
        <button
          onClick={() => setSubTab('schedule')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
            subTab === 'schedule' ? 'bg-[#FFFDFB] text-[#4A372B] shadow-sm' : 'text-[#7E6553]'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 text-[#7E9A84]" />
          上下課與安親課表
        </button>
      </div>

      {/* SUB-TAB 1: MONTHLY CALENDAR + SELECTED DAY COMBINED VIEW */}
      {subTab === 'calendar' && (
        <div className="space-y-3.5">
          {showAddEvent && (
            <div className="cream-card rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#4A372B]">
                新增至 {selectedIso}（週{WEEKDAYS[selectedDayOfWeek]}）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['family', 'override', 'school_notice'] as FamilyEventKind[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setEvKind(k)}
                    className={`py-1.5 rounded-xl text-xs font-medium transition ${
                      evKind === k ? 'text-white' : 'bg-[#F2EAE0] text-[#6B5445]'
                    }`}
                    style={evKind === k ? { backgroundColor: EVENT_KIND_META[k].bg } : undefined}
                  >
                    {EVENT_KIND_META[k].label}
                  </button>
                ))}
              </div>
              <input
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder={
                  evKind === 'override'
                    ? '例：今天安親班請假、改16:00提早接'
                    : '例：週末公園野餐、學校運動會'
                }
                className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="time"
                  value={evTime}
                  onChange={(e) => setEvTime(e.target.value)}
                  className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2 py-1.5 text-xs"
                />
                <select
                  value={evChildId}
                  onChange={(e) => setEvChildId(e.target.value)}
                  className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2 py-1.5 text-xs"
                >
                  <option value="">全家共同</option>
                  {snapshot.children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  value={evAssignee}
                  onChange={(e) => setEvAssignee(e.target.value)}
                  placeholder="誰接送"
                  className="rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-xs"
                />
              </div>
              <button
                onClick={handleCreateEvent}
                className="w-full py-2 rounded-full bg-[#D68C84] text-white text-xs font-medium"
              >
                加入家庭日曆
              </button>
            </div>
          )}

          {/* Clean Mini Monthly Grid (Only shows event/override dots — never cluttered by recurring classes!) */}
          <section className="cream-card rounded-[24px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <button
                onClick={() => shiftMonth(-1)}
                className="w-8 h-8 rounded-full bg-[#F2EAE0] text-[#6B5445] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="font-serif text-base font-semibold text-[#4A372B]">
                {viewYear} 年 {viewMonth + 1} 月
              </div>
              <button
                onClick={() => shiftMonth(1)}
                className="w-8 h-8 rounded-full bg-[#F2EAE0] text-[#6B5445] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[11px] text-[#8E7868]">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso) return <div key={idx} />;
                const evs = eventsByDate[cell.iso] || [];
                const hasOverride = evs.some((e) => e.kind === 'override');
                const hasFamily = evs.some((e) => e.kind !== 'override');
                const isSelected = cell.iso === selectedIso;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    onClick={() => setSelectedIso(cell.iso!)}
                    className={`h-10 rounded-xl flex flex-col items-center justify-center relative transition ${
                      isSelected
                        ? 'bg-[#D68C84] text-white font-semibold shadow-sm'
                        : isToday
                          ? 'bg-[#F4EDE4] text-[#4A372B] font-semibold border border-[#D68C84]'
                          : 'hover:bg-[#F5EEE6] text-[#4A372B]'
                    }`}
                  >
                    <span className="text-xs leading-none">{cell.day}</span>
                    {(hasOverride || hasFamily) && (
                      <div className="flex gap-0.5 mt-1">
                        {hasOverride && (
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-[#D68C84]'}`} />
                        )}
                        {hasFamily && (
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white/80' : 'bg-[#7E9A84]'}`} />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Combined Schedule */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-serif text-base font-semibold text-[#4A372B]">
                {selectedIso.slice(5)}（週{WEEKDAYS[selectedDayOfWeek]}）行程與接送
              </h2>
              {selectedIso !== todayIso && (
                <button
                  onClick={() => {
                    setSelectedIso(todayIso);
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                  }}
                  className="text-xs text-[#B8665E] font-medium"
                >
                  回今天
                </button>
              )}
            </div>

            {/* Overrides & Single-day Events first */}
            {selectedDayEvents.map((ev) => {
              const meta = EVENT_KIND_META[ev.kind];
              return (
                <div
                  key={ev.id}
                  className={`cream-card rounded-2xl p-3.5 flex items-start justify-between gap-2 ${
                    ev.kind === 'override' ? 'border-[#D68C84] bg-[#FAF0EE]/50' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                        style={{ backgroundColor: meta.bg, color: meta.text }}
                      >
                        {ev.kind === 'override' && <AlertCircle className="w-3 h-3 inline mr-0.5 -mt-0.5" />}
                        {meta.label}
                      </span>
                      {ev.childId && childMap[ev.childId] && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] text-white font-medium"
                          style={{ backgroundColor: childMap[ev.childId].color }}
                        >
                          {childMap[ev.childId].name}
                        </span>
                      )}
                      {ev.time && (
                        <span className="text-xs font-semibold text-[#6B5445]">{ev.time}</span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-[#4A372B]">{ev.title}</div>
                    {ev.assignee && (
                      <div className="text-[11px] text-[#5F7C65] inline-flex items-center gap-1">
                        <UserCheck className="w-3 h-3" /> {ev.assignee}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => onDeleteEvent(ev.id)}
                    className="p-1.5 text-[#AE9A8B] hover:text-[#B8665E]"
                    aria-label="刪除活動"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}

            {/* Fixed School & After-School Routine for this weekday */}
            <div className="cream-card rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#6B5445]">
                  週{WEEKDAYS[selectedDayOfWeek]} 固定上下課與安親班
                </span>
                <button
                  onClick={() => {
                    setScheduleDay(selectedDayOfWeek);
                    setSubTab('schedule');
                  }}
                  className="text-[11px] text-[#B8665E] underline"
                >
                  編輯課表
                </button>
              </div>
              {selectedDayClasses.length === 0 ? (
                <div className="text-xs text-[#8E7868] py-2 text-center">
                  週{WEEKDAYS[selectedDayOfWeek]} 沒有排固定課程，好好放假休息！
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedDayClasses.map((slot) => {
                    const meta = SLOT_KIND_META[slot.kind];
                    const kid = childMap[slot.childId];
                    return (
                      <div
                        key={slot.id}
                        className="rounded-xl bg-[#FAF6F1] border border-[#EDE3D8] px-3 py-2.5 flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-serif font-bold text-[#4A372B] inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[#D68C84]" />
                              {slot.startTime}
                              {slot.endTime ? `–${slot.endTime}` : ''}
                            </span>
                            {kid && (
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] text-white font-medium"
                                style={{ backgroundColor: kid.color }}
                              >
                                {kid.name}
                              </span>
                            )}
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                              style={{ backgroundColor: meta.bg, color: meta.text }}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div className="text-sm font-medium text-[#4A372B]">{slot.title}</div>
                          {slot.assignee && (
                            <div className="text-[11px] text-[#6B5445]">接送：{slot.assignee}</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: FIXED SCHOOL & AFTER-SCHOOL WEEKLY SCHEDULE EDITOR */}
      {subTab === 'schedule' && (
        <div className="space-y-3.5">
          {/* Kid Tab Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {snapshot.children.map((kid) => {
              const active = (scheduleChildId || snapshot.children[0]?.id) === kid.id;
              return (
                <button
                  key={kid.id}
                  onClick={() => setScheduleChildId(kid.id)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                    active ? 'text-white shadow-sm' : 'bg-[#FFFDFB] border border-[#E6DACD] text-[#6B5445]'
                  }`}
                  style={active ? { backgroundColor: kid.color } : undefined}
                >
                  {kid.name}
                  {kid.gradeLabel ? ` (${kid.gradeLabel})` : ''}
                </button>
              );
            })}
          </div>

          {/* Mon-Sun Weekday Strip */}
          <div className="grid grid-cols-7 gap-1 p-1 rounded-2xl cream-pill-tray">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button
                key={d}
                onClick={() => setScheduleDay(d)}
                className={`py-2 rounded-xl text-xs font-medium transition ${
                  scheduleDay === d ? 'bg-[#D68C84] text-white shadow-sm' : 'text-[#6B5445]'
                }`}
              >
                週{WEEKDAYS[d]}
              </button>
            ))}
          </div>

          {showAddSlot && (
            <div className="cream-card rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#4A372B]">
                新增週{WEEKDAYS[scheduleDay]}固定時段（半天課／全天課／安親班／才藝班）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['school', 'afterschool', 'talent', 'pickup'] as ClassSlotKind[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setSlotKind(k)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      slotKind === k ? 'bg-[#4A372B] text-[#FAF6F1]' : 'bg-[#F2EAE0] text-[#6B5445]'
                    }`}
                  >
                    {SLOT_KIND_META[k].label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-[#8E7868]">開始時間</label>
                  <input
                    type="time"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#8E7868]">結束時間</label>
                  <input
                    type="time"
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <input
                value={slotTitle}
                onChange={(e) => setSlotTitle(e.target.value)}
                placeholder="項目（例：國小半天課、快樂安親班、美語班）"
                className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
              />
              <input
                value={slotAssignee}
                onChange={(e) => setSlotAssignee(e.target.value)}
                placeholder="接送安排（例：安親班校門口接 → 媽媽18:30接）"
                className="w-full rounded-xl bg-[#FAF6F1] border border-[#E6DACD] px-3 py-1.5 text-sm"
              />
              <button
                onClick={handleCreateSlot}
                className="w-full py-2 rounded-full bg-[#D68C84] text-white text-xs font-medium"
              >
                儲存至週{WEEKDAYS[scheduleDay]}課表
              </button>
            </div>
          )}

          <div className="space-y-2">
            {activeChildSlots.length === 0 ? (
              <div className="cream-card rounded-3xl p-7 text-center text-xs text-[#8E7868]">
                週{WEEKDAYS[scheduleDay]}還沒有排固定課表，點右上角「+ 加課表時段」設定吧！
              </div>
            ) : (
              activeChildSlots.map((slot) => {
                const meta = SLOT_KIND_META[slot.kind];
                return (
                  <div
                    key={slot.id}
                    className="cream-card rounded-2xl p-3.5 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-sm font-bold text-[#4A372B]">
                          {slot.startTime}
                          {slot.endTime ? ` – ${slot.endTime}` : ''}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                          style={{ backgroundColor: meta.bg, color: meta.text }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#4A372B]">{slot.title}</div>
                      {slot.assignee && (
                        <div className="text-xs text-[#6B5445]">接送安排：{slot.assignee}</div>
                      )}
                    </div>
                    <button
                      onClick={() => onDeleteScheduleSlot(slot.id)}
                      className="p-1.5 text-[#AE9A8B] hover:text-[#B8665E]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
