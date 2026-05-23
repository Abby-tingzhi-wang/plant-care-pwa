'use client';

import { useState, useEffect, useCallback } from 'react';

// ─── Types ───
interface Plant {
  id: string;
  nickname: string;
  speciesCn: string;
  speciesEn: string;
  waterDays: number;
  fertDays: number;
  lastWatered: string | null;
  lastFertilized: string | null;
  lastRepotted: string | null;
  status: string;
  light: string;
  potSize: number;
  photo: string | null;
}

interface CareTask {
  task_en: string;
  task_cn: string;
  priority: string;
  reason_en: string;
  reason_cn: string;
  done: boolean;
}

interface CareLog {
  id: string;
  title: string;
  date: string | null;
  tasksCompleted: string;
  tasksPending: string;
  actions: string[];
  allDone: boolean;
}

// ─── Constants ───
const TIPS: Record<string, { cn: string; en: string }> = {
  monstera: { cn: '龟背竹的气生根不要剪掉，可以引导插入土中，帮助植株吸收更多水分和养分。', en: "Don't cut Monstera's aerial roots — guide them into soil for better nutrient absorption." },
  pothos: { cn: '绿萝喜欢湿润但怕积水，浇水前用手指插入土壤2cm，干了再浇。', en: 'Pothos likes moisture but hates waterlogging. Check soil 2cm deep before watering.' },
  snake: { cn: '虎尾兰是最耐旱的室内植物之一，宁可少浇水也不要过度浇水。', en: 'Snake plants are drought-tolerant. Better to underwater than overwater.' },
  ficus: { cn: '橡皮树不喜欢频繁移动位置，找到合适的光照点后就固定放置。', en: "Ficus doesn't like being moved. Find the right spot and keep it there." },
  default: { cn: '大多数室内植物喜欢明亮的散射光，避免长时间直射阳光灼伤叶片。', en: 'Most houseplants prefer bright indirect light. Avoid prolonged direct sun.' },
};

const PLANT_ICONS = ['🌿', '🪴', '🌱', '🍀', '🌺'];
const PLANT_COLORS = ['#eaf3de', '#faeeda', '#e6f1fb', '#fbeaf0', '#eeedfe'];

// ─── Helpers ───
function getDaysUntil(lastDate: string | null, frequency: number): number {
  if (!lastDate) return 0;
  const next = new Date(new Date(lastDate).getTime() + frequency * 86400000);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.ceil((next.getTime() - today.getTime()) / 86400000);
}

function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
}

function getDailyTip(plants: Plant[]): { cn: string; en: string; about: string } {
  let key = 'default';
  let about = '';
  if (plants.length > 0) {
    const p = plants[new Date().getDate() % plants.length];
    about = p.speciesEn || p.speciesCn;
    const s = (p.speciesEn || '').toLowerCase();
    if (s.includes('monstera')) key = 'monstera';
    else if (s.includes('pothos')) key = 'pothos';
    else if (s.includes('snake') || s.includes('sansevieria')) key = 'snake';
    else if (s.includes('ficus') || s.includes('rubber')) key = 'ficus';
  }
  return { ...TIPS[key], about };
}

// ─── Main App ───
export default function PlantCareApp() {
  const [screen, setScreen] = useState<'home' | 'weekly' | 'calendar'>('home');
  const [plants, setPlants] = useState<Plant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [weeklyPlantIndex, setWeeklyPlantIndex] = useState(0);
  const [weeklyTasks, setWeeklyTasks] = useState<CareTask[]>([]);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [allTasksDone, setAllTasksDone] = useState(false);
  const [careLogs, setCareLogs] = useState<CareLog[]>([]);

  // Form state
  const [fNickname, setFNickname] = useState('');
  const [fSpeciesCn, setFSpeciesCn] = useState('');
  const [fSpeciesEn, setFSpeciesEn] = useState('');
  const [fLight, setFLight] = useState('Bright Indirect 明亮散射');
  const [fPot, setFPot] = useState('');
  const [addingPlant, setAddingPlant] = useState(false);

  // Load plants
  const loadPlants = useCallback(async () => {
    try {
      const res = await fetch('/api/plants');
      const data = await res.json();
      if (data.plants) setPlants(data.plants);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => { loadPlants(); }, [loadPlants]);

  // ─── Add Plant ───
  async function addPlant() {
    if (!fNickname) return alert('请输入小名 Please enter a nickname');
    if (!fSpeciesEn && !fSpeciesCn) return alert('请输入品种 Please enter species');
    setAddingPlant(true);

    try {
      // AI determines frequency
      const freqRes = await fetch('/api/ai-plan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speciesEn: fSpeciesEn, speciesCn: fSpeciesCn, light: fLight, potSize: parseInt(fPot) || 0 }),
      });
      const freq = await freqRes.json();

      // Create in Notion
      await fetch('/api/plants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: fNickname, speciesCn: fSpeciesCn, speciesEn: fSpeciesEn,
          waterDays: freq.water_days || 7, fertDays: freq.fert_days || 30,
          light: fLight, potSize: parseInt(fPot) || 0,
        }),
      });

      setShowModal(false);
      setFNickname(''); setFSpeciesCn(''); setFSpeciesEn(''); setFPot('');
      await loadPlants();
    } catch (e) { alert('添加失败 Error adding plant'); }
    setAddingPlant(false);
  }

  // ─── Generate AI Plan ───
  async function generatePlan() {
    const plant = plants[weeklyPlantIndex];
    if (!plant) return;
    setGeneratingPlan(true);
    setWeeklyTasks([]);
    setAllTasksDone(false);

    try {
      // Fetch care history
      const logsRes = await fetch(`/api/care-log?plantId=${plant.id}`);
      const logsData = await logsRes.json();

      const planRes = await fetch('/api/ai-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plant, careHistory: logsData.logs || [] }),
      });
      const planData = await planRes.json();
      setWeeklyTasks((planData.tasks || []).map((t: any) => ({ ...t, done: false })));
    } catch (e) {
      setWeeklyTasks([
        { task_en: 'Check soil moisture', task_cn: '检查土壤湿度', priority: 'high', reason_en: 'Always check before watering', reason_cn: '浇水前必查', done: false },
        { task_en: 'Rotate pot 90°', task_cn: '转盆90°', priority: 'medium', reason_en: 'Even light', reason_cn: '均匀光照', done: false },
      ]);
    }
    setGeneratingPlan(false);
  }

  function toggleTask(index: number) {
    const updated = [...weeklyTasks];
    updated[index].done = !updated[index].done;
    setWeeklyTasks(updated);

    if (updated.every(t => t.done)) {
      setAllTasksDone(true);
      // Save to Notion
      const plant = plants[weeklyPlantIndex];
      const today = new Date().toISOString().split('T')[0];
      fetch('/api/care-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${plant.nickname} - ${today}`,
          plantId: plant.id,
          date: today,
          aiSuggestions: updated.map(t => t.task_en + ' ' + t.task_cn).join('; '),
          tasksCompleted: updated.filter(t => t.done).map(t => t.task_en).join('; '),
          tasksPending: updated.filter(t => !t.done).map(t => t.task_en).join('; '),
          allDone: true,
        }),
      }).catch(console.error);
    } else {
      setAllTasksDone(false);
    }
  }

  // ─── Calendar helpers ───
  function getMonthEvents(year: number, month: number) {
    const events: { day: number; type: string; label: string }[] = [];
    plants.forEach(p => {
      if (p.lastWatered && p.waterDays) {
        let next = new Date(p.lastWatered);
        while (next.getMonth() < month || next.getFullYear() < year) next = new Date(next.getTime() + p.waterDays * 86400000);
        while (next.getMonth() === month && next.getFullYear() === year) {
          events.push({ day: next.getDate(), type: 'water', label: `💧 Water 浇水 ${p.nickname}` });
          next = new Date(next.getTime() + p.waterDays * 86400000);
        }
      }
      if (p.lastFertilized && p.fertDays && p.fertDays > 0) {
        let next = new Date(p.lastFertilized);
        while (next.getMonth() < month || next.getFullYear() < year) next = new Date(next.getTime() + p.fertDays * 86400000);
        if (next.getMonth() === month && next.getFullYear() === year) {
          events.push({ day: next.getDate(), type: 'fertilize', label: `🌱 Fertilize 施肥 ${p.nickname}` });
        }
      }
    });
    return events;
  }

  const tip = getDailyTip(plants);
  const now = new Date();
  const calEvents = getMonthEvents(now.getFullYear(), now.getMonth());

  // ─── Styles ───
  const s = {
    app: { maxWidth: 480, margin: '0 auto', padding: 16, minHeight: '100vh' } as const,
    nav: { display: 'flex' as const, gap: 4, borderBottom: '1px solid #e8e6e0', paddingBottom: 12, marginBottom: 20 },
    navBtn: (active: boolean) => ({ padding: '8px 14px', border: 'none', background: active ? '#e6f1fb' : 'transparent', color: active ? '#185fa5' : '#666', borderRadius: 8, fontSize: 13, fontWeight: active ? 500 : 400, cursor: 'pointer' as const }),
    card: { background: '#fff', border: '0.5px solid rgba(0,0,0,0.1)', borderRadius: 12, padding: 16, marginBottom: 12 },
    badge: (color: string) => ({ fontSize: 11, padding: '2px 8px', borderRadius: 6, display: 'inline-block', marginRight: 4, marginBottom: 4, background: color === 'green' ? '#eaf3de' : color === 'yellow' ? '#faeeda' : color === 'red' ? '#fcebeb' : '#e6f1fb', color: color === 'green' ? '#3b6d11' : color === 'yellow' ? '#854f0b' : color === 'red' ? '#a32d2d' : '#185fa5' }),
    taskItem: (done: boolean) => ({ display: 'flex' as const, alignItems: 'center' as const, gap: 10, padding: '10px 12px', background: '#f9f9f7', borderRadius: 8, marginBottom: 6, cursor: 'pointer' as const, textDecoration: done ? 'line-through' : 'none', color: done ? '#b4b2a9' : '#1a1a1a' }),
    modal: { position: 'fixed' as const, inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center' as const, justifyContent: 'center' as const, zIndex: 100 },
    modalInner: { background: '#fff', borderRadius: 14, padding: 24, width: '90%', maxWidth: 400, maxHeight: '80vh', overflowY: 'auto' as const },
    input: { width: '100%', padding: '8px 12px', border: '0.5px solid rgba(0,0,0,0.15)', borderRadius: 8, fontSize: 13, outline: 'none', marginBottom: 14, boxSizing: 'border-box' as const },
    btnPrimary: { width: '100%', padding: 10, background: '#534ab7', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' as const },
  };

  // ─── RENDER ───
  return (
    <div style={s.app}>
      {/* Nav */}
      <nav style={s.nav}>
        <button style={s.navBtn(screen === 'home')} onClick={() => setScreen('home')}>🏠 Home 主页</button>
        <button style={s.navBtn(screen === 'weekly')} onClick={() => { setScreen('weekly'); setWeeklyTasks([]); setAllTasksDone(false); }}>📷 Weekly 周检</button>
        <button style={s.navBtn(screen === 'calendar')} onClick={() => setScreen('calendar')}>📅 Calendar 日历</button>
      </nav>

      {/* ═══ HOME ═══ */}
      {screen === 'home' && (
        <>
          {/* Daily Tip */}
          <div style={{ background: '#eeedfe', borderRadius: 12, padding: '14px 16px', marginBottom: 16, display: 'flex', gap: 12 }}>
            <span style={{ fontSize: 20 }}>💡</span>
            <div>
              <p style={{ fontSize: 13, color: '#3c3489', margin: 0, lineHeight: 1.6 }}>{tip.cn}</p>
              <p style={{ fontSize: 12, color: '#534ab7', margin: '4px 0 0', lineHeight: 1.5 }}>{tip.en}</p>
              <p style={{ fontSize: 11, color: '#7f77dd', margin: '6px 0 0' }}>Daily tip 每日小知识{tip.about ? ` · ${tip.about}` : ''}</p>
            </div>
          </div>

          {loading ? (
            <p style={{ textAlign: 'center', color: '#888', padding: 40 }}>Loading 加载中...</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {plants.map((p, i) => {
                const dw = getDaysUntil(p.lastWatered, p.waterDays);
                const statusColor = p.status.includes('Healthy') ? 'green' : p.status.includes('Critical') ? 'red' : 'yellow';
                return (
                  <div key={p.id} style={{ ...s.card, cursor: 'pointer', position: 'relative' }} onClick={() => { setWeeklyPlantIndex(i); setScreen('weekly'); setWeeklyTasks([]); setAllTasksDone(false); }}>
                    {dw <= 1 && <span style={{ position: 'absolute', top: 8, right: 8, fontSize: 10, padding: '2px 6px', borderRadius: 6, background: '#faeeda', color: '#854f0b' }}>{dw <= 0 ? '今天浇水!' : '明天浇水'}</span>}
                    <div style={{ width: '100%', height: 80, background: PLANT_COLORS[i % 5], borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, marginBottom: 10 }}>
                      {p.photo ? <img src={p.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} /> : PLANT_ICONS[i % 5]}
                    </div>
                    <p style={{ fontWeight: 500, fontSize: 15, margin: '0 0 2px' }}>{p.nickname}</p>
                    <p style={{ fontSize: 12, color: '#888', margin: '0 0 8px' }}>{p.speciesEn}{p.speciesEn && p.speciesCn ? ' · ' : ''}{p.speciesCn}</p>
                    <span style={s.badge('blue')}>💧 Every {p.waterDays}d 每{p.waterDays}天</span>
                    <span style={s.badge(statusColor)}>{p.status}</span>
                  </div>
                );
              })}
              {/* Add card */}
              <div style={{ ...s.card, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 180, cursor: 'pointer', border: '1.5px dashed #d3d1c7' }} onClick={() => setShowModal(true)}>
                <div style={{ textAlign: 'center', color: '#888' }}>
                  <div style={{ fontSize: 24 }}>+</div>
                  <div style={{ fontSize: 12 }}>Add plant 添加植物</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ═══ WEEKLY CHECK ═══ */}
      {screen === 'weekly' && (
        <>
          {plants.length === 0 ? (
            <div style={{ ...s.card, textAlign: 'center', padding: 40 }}>
              <p style={{ color: '#888' }}>No plants yet 还没有植物</p>
            </div>
          ) : (
            <>
              <div style={s.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 48, height: 48, background: PLANT_COLORS[weeklyPlantIndex % 5], borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
                    {PLANT_ICONS[weeklyPlantIndex % 5]}
                  </div>
                  <div>
                    <p style={{ fontWeight: 500, fontSize: 15, margin: 0 }}>{plants[weeklyPlantIndex].nickname}</p>
                    <p style={{ fontSize: 12, color: '#888', margin: '2px 0 0' }}>
                      {plants[weeklyPlantIndex].speciesEn} {plants[weeklyPlantIndex].speciesCn} · Week of {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>

                <button
                  onClick={generatePlan}
                  disabled={generatingPlan}
                  style={{ ...s.btnPrimary, background: '#e6f1fb', color: '#185fa5', opacity: generatingPlan ? 0.5 : 1 }}
                >
                  {generatingPlan ? '⏳ Analyzing 分析中...' : '✨ Generate care plan 生成养护计划'}
                </button>
              </div>

              {/* AI Plan */}
              {weeklyTasks.length > 0 && (
                <div style={s.card}>
                  <p style={{ fontSize: 13, fontWeight: 500, color: '#534ab7', margin: '0 0 4px' }}>✨ AI care plan for {plants[weeklyPlantIndex].nickname}</p>
                  <p style={{ fontSize: 11, color: '#888', margin: '0 0 12px' }}>
                    Last watered 上次浇水: {daysSince(plants[weeklyPlantIndex].lastWatered) ?? '?'}d ago · Last fertilized 上次施肥: {daysSince(plants[weeklyPlantIndex].lastFertilized) ?? '?'}d ago
                  </p>

                  {weeklyTasks.map((t, i) => (
                    <div key={i} style={s.taskItem(t.done)} onClick={() => toggleTask(i)}>
                      <div style={{ width: 18, height: 18, border: `1.5px solid ${t.done ? '#534ab7' : '#b4b2a9'}`, borderRadius: 4, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: t.done ? '#eeedfe' : 'transparent', fontSize: 11 }}>
                        {t.done ? '✓' : ''}
                      </div>
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: 13 }}>{t.task_en} {t.task_cn}</span>
                        <p style={{ fontSize: 11, color: '#888', margin: '2px 0 0' }}>{t.reason_en} {t.reason_cn}</p>
                      </div>
                      {t.priority === 'high' && <span style={{ ...s.badge('red'), flexShrink: 0 }}>!</span>}
                    </div>
                  ))}

                  {allTasksDone && (
                    <div style={{ textAlign: 'center', padding: 24, background: '#eaf3de', borderRadius: 10, marginTop: 16 }}>
                      <div style={{ fontSize: 40 }}>🌟</div>
                      <p style={{ fontSize: 14, fontWeight: 500, color: '#3b6d11', margin: '6px 0 0' }}>
                        All done! {plants[weeklyPlantIndex].nickname} is thriving! {plants[weeklyPlantIndex].nickname}很健康!
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Next plant button */}
              {weeklyPlantIndex < plants.length - 1 && (
                <button onClick={() => { setWeeklyPlantIndex(weeklyPlantIndex + 1); setWeeklyTasks([]); setAllTasksDone(false); }}
                  style={{ display: 'block', margin: '16px auto', padding: '10px 24px', background: 'transparent', border: '0.5px solid rgba(0,0,0,0.15)', borderRadius: 8, fontSize: 13, cursor: 'pointer' }}>
                  Next 下一个: {plants[weeklyPlantIndex + 1].nickname} →
                </button>
              )}
            </>
          )}
        </>
      )}

      {/* ═══ CALENDAR ═══ */}
      {screen === 'calendar' && (
        <div style={s.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
            <span style={{ fontSize: 15, fontWeight: 500 }}>
              {now.toLocaleDateString('en-US', { month: 'long' })} {now.getFullYear()}
            </span>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#378ADD' }}></span>Water 浇水</span>
            <span style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#639922' }}></span>Fertilize 施肥</span>
          </div>

          {/* Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} style={{ fontSize: 11, color: '#888', padding: 4 }}>{d}</div>
            ))}
            {Array.from({ length: new Date(now.getFullYear(), now.getMonth(), 1).getDay() }).map((_, i) => (
              <div key={`e${i}`} style={{ padding: 6 }}></div>
            ))}
            {Array.from({ length: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() }).map((_, i) => {
              const day = i + 1;
              const isToday = day === now.getDate();
              const dayEvents = calEvents.filter(e => e.day === day);
              return (
                <div key={day} style={{ padding: '8px 2px 14px', fontSize: 12, borderRadius: 6, background: isToday ? '#e6f1fb' : 'transparent', fontWeight: isToday ? 500 : 400, position: 'relative' }}>
                  {day}
                  {dayEvents.length > 0 && (
                    <div style={{ position: 'absolute', bottom: 3, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 2 }}>
                      {[...new Set(dayEvents.map(e => e.type === 'water' ? '#378ADD' : '#639922'))].map((c, ci) => (
                        <div key={ci} style={{ width: 4, height: 4, borderRadius: '50%', background: c }}></div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Upcoming events */}
          <div style={{ borderTop: '0.5px solid rgba(0,0,0,0.08)', marginTop: 14, paddingTop: 12 }}>
            {calEvents.filter(e => e.day >= now.getDate()).sort((a, b) => a.day - b.day).slice(0, 6).map((e, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 12 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: e.type === 'water' ? '#378ADD' : '#639922', flexShrink: 0 }}></div>
                <span>{e.label} — {now.toLocaleDateString('en-US', { month: 'short' })} {e.day}</span>
              </div>
            ))}
            {calEvents.filter(e => e.day >= now.getDate()).length === 0 && (
              <p style={{ fontSize: 12, color: '#888' }}>No upcoming events this month 本月无更多事项</p>
            )}
          </div>
        </div>
      )}

      {/* ═══ ADD PLANT MODAL ═══ */}
      {showModal && (
        <div style={s.modal as any} onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div style={s.modalInner}>
            <h3 style={{ fontSize: 16, fontWeight: 500, marginBottom: 16 }}>Add plant 添加植物</h3>

            <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>Nickname 小名 (Chinese 中文)</label>
            <input style={s.input} value={fNickname} onChange={e => setFNickname(e.target.value)} placeholder="e.g. 墨墨" />

            <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>Species 品种 (Chinese 中文)</label>
            <input style={s.input} value={fSpeciesCn} onChange={e => setFSpeciesCn(e.target.value)} placeholder="e.g. 龟背竹" />

            <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>Species 品种 (English)</label>
            <input style={s.input} value={fSpeciesEn} onChange={e => setFSpeciesEn(e.target.value)} placeholder="e.g. Monstera deliciosa" />

            <p style={{ fontSize: 11, color: '#888', marginBottom: 14, lineHeight: 1.5 }}>
              💡 Watering & fertilizing frequency will be determined scientifically based on species and season.<br />
              浇水和施肥频率将根据品种和季节科学判定。
            </p>

            <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>Light 光照</label>
            <select style={{ ...s.input, background: '#fff' }} value={fLight} onChange={e => setFLight(e.target.value)}>
              <option value="Bright Indirect 明亮散射">Bright indirect 明亮散射</option>
              <option value="Low Light 耐阴">Low light 耐阴</option>
              <option value="Direct Sun 直射">Direct sun 直射</option>
            </select>

            <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>Pot size 盆径 (inches)</label>
            <input style={s.input} type="number" value={fPot} onChange={e => setFPot(e.target.value)} placeholder="6" />

            <button style={{ ...s.btnPrimary, opacity: addingPlant ? 0.5 : 1 }} onClick={addPlant} disabled={addingPlant}>
              {addingPlant ? '🔬 Analyzing 分析中...' : 'Add 添加'}
            </button>
            <button onClick={() => setShowModal(false)} style={{ ...s.btnPrimary, background: 'transparent', color: '#666', border: '0.5px solid rgba(0,0,0,0.15)', marginTop: 8 }}>
              Cancel 取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
