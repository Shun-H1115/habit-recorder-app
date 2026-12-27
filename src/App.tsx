import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  getCurrentUser,
  signOut,
  associateWebAuthnCredential,
} from "aws-amplify/auth";
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  X,
  Settings2,
  Fingerprint,
  LogOut,
  Pencil,
  MessageSquare,
  Cloud,
  Monitor,
  Leaf,
  CheckCheck,
} from "lucide-react";
import Auth from "./Auth";
import InstallApp from "./InstallApp";
import {
  COLORS,
  dateKey,
  parseDate,
  addDays,
  monthDays,
  gradient,
  streak,
  demoJournal,
  validDate,
  type Journal,
  type Habit,
  type Entry,
} from "./domain";
import { loadJournal, saveHabit, saveDay, writeLocal } from "./storage";

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="閉じる">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function HabitForm({
  habit,
  onSave,
  busy,
}: {
  habit?: Habit;
  onSave: (h: Habit) => void;
  busy: boolean;
}) {
  const [name, setName] = useState(habit?.name ?? "");
  const [color, setColor] = useState(habit?.color ?? COLORS[0]);
  const [archived, setArchived] = useState(habit?.archived ?? false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          id: habit?.id ?? crypto.randomUUID(),
          name: name.trim(),
          color,
          archived,
        });
      }}
      className="habit-form"
    >
      <p className="muted">毎日少しずつ続けたいことを、ひとつ。</p>
      <label>
        習慣の名前
        <input
          autoFocus
          required
          maxLength={40}
          value={name}
          placeholder="例：英語を20分学ぶ"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>カレンダーの色</label>
      <div className="color-picker">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`色 ${c}`}
            aria-pressed={color === c}
            className={color === c ? "selected" : ""}
            style={{ background: c }}
            onClick={() => setColor(c)}
          >
            {color === c && <Check size={20} />}
          </button>
        ))}
        <label className="custom-color" title="自由な色を選ぶ">
          <input
            type="color"
            aria-label="カスタムカラー"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        </label>
      </div>
      <div className="habit-preview">
        <span className="color-dot" style={{ background: color }} />
        {name || "新しい習慣"}
        <span>プレビュー</span>
      </div>
      {habit && (
        <label className="archive-toggle">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
            disabled={busy}
          />
          この習慣を休止する（記録は残ります）
        </label>
      )}
      <button className="primary" disabled={busy || !name.trim()}>
        {busy ? "保存中…" : habit ? "変更を保存" : "習慣を追加"}
      </button>
    </form>
  );
}

export default function App({ cloud }: { cloud: boolean }) {
  const [authenticated, setAuthenticated] = useState(!cloud);
  const [authLoading, setAuthLoading] = useState(cloud);
  const [journal, setJournal] = useState<Journal>({ habits: [], days: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [selected, setSelected] = useState(today);
  const [anchor, setAnchor] = useState(today.slice(0, 7));
  const [monthCount, setMonthCount] = useState(3);
  const [draft, setDraft] = useState<Entry[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [filter, setFilter] = useState("all");
  const [tab, setTab] = useState<"calendar" | "insights">("calendar");
  const [modal, setModal] = useState<"habit" | "settings" | null>(null);
  const [editing, setEditing] = useState<Habit>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);
  const calendarTop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey(new Date())), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (cloud)
      getCurrentUser()
        .then(() => setAuthenticated(true))
        .catch(() => setAuthenticated(false))
        .finally(() => setAuthLoading(false));
  }, [cloud]);
  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    loadJournal(cloud)
      .then((j) => {
        if (!cancelled) {
          setJournal(j);
          setDraft(j.days.find((d) => d.date === selected)?.entries ?? []);
          setDirty(false);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e.message);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authenticated, cloud, reload]);
  useEffect(() => {
    if (!sentinel.current || loading || tab !== "calendar") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setMonthCount((n) => n + 3);
      },
      { rootMargin: "150px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [loading, tab, anchor]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  const active = journal.habits.filter((h) => !h.archived);
  const dayMap = new Map(journal.days.map((d) => [d.date, d]));
  const colorsFor = (key: string) =>
    (dayMap.get(key)?.entries ?? [])
      .filter((e) => filter === "all" || e.habitId === filter)
      .map((e) => journal.habits.find((h) => h.id === e.habitId)?.color ?? "")
      .filter(Boolean);
  function guarded(action: () => void) {
    if (busy) return;
    if (dirty) setPending(() => action);
    else action();
  }
  function selectDate(key: string) {
    if (!validDate(key) || key > today) return;
    guarded(() => {
      setSelected(key);
      setDraft(dayMap.get(key)?.entries ?? []);
      setDirty(false);
      setError("");
    });
  }
  function jump(key: string) {
    if (!validDate(key) || key > today) return;
    guarded(() => {
      setAnchor(key.slice(0, 7));
      setMonthCount(3);
      setSelected(key);
      setDraft(dayMap.get(key)?.entries ?? []);
      setDirty(false);
      calendarTop.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }
  function toggle(id: string) {
    setDraft((d) =>
      d.some((e) => e.habitId === id)
        ? d.filter((e) => e.habitId !== id)
        : [...d, { habitId: id, note: "" }],
    );
    setDirty(true);
  }
  async function commitDay(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setJournal(
        await saveDay(cloud, { date: selected, entries: draft }, journal),
      );
      setDirty(false);
      setNotice("記録を保存しました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存できませんでした。");
    } finally {
      setBusy(false);
    }
  }
  async function commitHabit(h: Habit) {
    setBusy(true);
    setError("");
    try {
      setJournal(await saveHabit(cloud, h, journal));
      setModal(null);
      setNotice("習慣を保存しました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存できませんでした。");
    } finally {
      setBusy(false);
    }
  }
  const studied = journal.days.filter(
    (d) => d.entries.length && d.date <= today,
  );
  const monthStudied = studied.filter((d) =>
    d.date.startsWith(today.slice(0, 7)),
  ).length;
  const weekStart = addDays(today, -((parseDate(today).getDay() + 6) % 7));
  const weekDays = studied.filter((d) => d.date >= weekStart).length;
  const selectedDate = parseDate(selected);
  const recent = Array.from({ length: 91 }, (_, i) => addDays(today, i - 90));
  if (authLoading)
    return (
      <div className="loading-screen">
        iroha<span>準備しています…</span>
      </div>
    );
  if (!authenticated) return <Auth onSignedIn={() => setAuthenticated(true)} />;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setTab("calendar");
          }}
        >
          <span className="brand-icon">
            <ChartNoAxesColumnIncreasing size={23} />
          </span>
          iroha<span className="brand-period">.</span>
        </a>
        <p className="brand-caption">学びを、日々の彩りに。</p>
        <div className="nav-label">MY JOURNAL</div>
        <nav>
          <button
            className={tab === "calendar" ? "nav-item active" : "nav-item"}
            onClick={() => setTab("calendar")}
          >
            <CalendarDays size={19} />
            カレンダー
          </button>
          <button
            className={tab === "insights" ? "nav-item active" : "nav-item"}
            onClick={() => setTab("insights")}
          >
            <ChartNoAxesColumnIncreasing size={19} />
            ふりかえり
          </button>
        </nav>
        <div className="sidebar-habits">
          <div className="nav-label">
            MY HABITS
            <button
              className="icon-button"
              aria-label="習慣を追加"
              onClick={() => {
                setEditing(undefined);
                setModal("habit");
              }}
            >
              <Plus size={16} />
            </button>
          </div>
          {active.map((h) => (
            <button
              className={`habit-nav ${filter === h.id ? "chosen" : ""}`}
              key={h.id}
              onClick={() => {
                setFilter(filter === h.id ? "all" : h.id);
                setTab("calendar");
              }}
            >
              <span className="color-dot" style={{ background: h.color }} />
              {h.name}
            </button>
          ))}
          {!active.length && (
            <p className="sidebar-empty">
              小さな習慣から、
              <br />
              はじめてみましょう。
            </p>
          )}
          <button
            className="add-habit"
            onClick={() => {
              setEditing(undefined);
              setModal("habit");
            }}
          >
            <Plus size={16} />
            習慣を追加
          </button>
        </div>
        <div className="sidebar-bottom">
          <div className="side-quote">
            <Leaf size={21} />
            <p>
              小さな一歩が、
              <br />
              大きな変化になる。
            </p>
            <span>A LITTLE, EVERY DAY.</span>
          </div>
          <button className="nav-item" onClick={() => setModal("settings")}>
            <Settings2 size={18} />
            設定
          </button>
          <div className="profile">
            <span className="avatar">me</span>
            <div>
              マイ・ジャーナル
              <small>
                {cloud ? "プライベートアカウント" : "ローカルプレビュー"}
              </small>
            </div>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <span>
            マイ・ジャーナル <span className="breadcrumb">/</span>{" "}
            {tab === "calendar" ? "カレンダー" : "ふりかえり"}
          </span>
          <span className="sync-status">
            {cloud ? <Cloud size={15} /> : <Monitor size={15} />}{" "}
            {cloud ? "クラウド保存" : "このブラウザーに保存"}
          </span>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">MAKE ROOM FOR GROWTH</p>
              <h1>
                {tab === "calendar"
                  ? "学びを重ねる、毎日。"
                  : "積み重ねた日々を、眺めよう。"}
              </h1>
              <p className="muted">
                {tab === "calendar"
                  ? "完璧じゃなくていい。今日の一歩に、色をつけよう。"
                  : "小さな達成も、振り返れば大きな足あとに。"}
              </p>
            </div>
            <button
              className="primary record-today"
              onClick={() => {
                setTab("calendar");
                jump(today);
              }}
            >
              <Plus size={17} />
              今日を記録
            </button>
          </div>
          {!cloud && (
            <div className="preview-banner">
              <span>
                ローカルモード <span>· AWS接続前のプレビューです</span>
              </span>
              {journal.habits.length === 0 && (
                <button
                  onClick={() => {
                    try {
                      const j = demoJournal(today);
                      writeLocal(j);
                      setJournal(j);
                      setNotice("サンプルの習慣と記録を追加しました");
                    } catch {
                      setError("サンプルを保存できませんでした。");
                    }
                  }}
                >
                  サンプルを試す
                </button>
              )}
            </div>
          )}
          {error && (
            <div role="alert" className="error-banner">
              {error}
              {loadError && (
                <button
                  onClick={() => {
                    setError("");
                    setReload((n) => n + 1);
                  }}
                >
                  再読み込み
                </button>
              )}
              <button aria-label="エラーを閉じる" onClick={() => setError("")}>
                <X size={15} />
              </button>
            </div>
          )}
          <div className="stats">
            <div className="stat">
              <span className="stat-icon blue">
                <CalendarDays size={21} />
              </span>
              <div>
                <span>今月の学習日数</span>
                <p>
                  {monthStudied}
                  <small>日</small>
                </p>
              </div>
              <span className="stat-foot">
                {parseDate(today).getMonth() + 1}月の積み重ね
              </span>
            </div>
            <div className="stat">
              <span className="stat-icon orange">
                <Flame size={21} />
              </span>
              <div>
                <span>現在の連続記録</span>
                <p>
                  {streak(journal.days, today)}
                  <small>日</small>
                </p>
              </div>
              <span className="stat-foot">自分のペースで</span>
            </div>
            <div className="stat">
              <span className="stat-icon teal">
                <CheckCheck size={21} />
              </span>
              <div>
                <span>これまでの学習</span>
                <p>
                  {studied.length}
                  <small>日</small>
                </p>
              </div>
              <span className="stat-foot">すべての一歩に意味がある</span>
            </div>
          </div>
          {loading ? (
            <div className="loading-panel">記録を読み込んでいます…</div>
          ) : loadError ? (
            <div className="empty-state">
              記録を読み込めるまで、編集はできません。
            </div>
          ) : tab === "calendar" ? (
            <div className="workspace">
              <section className="calendar-panel" ref={calendarTop}>
                <div className="calendar-toolbar">
                  <div>
                    <CalendarDays size={18} />
                    <h2>学習カレンダー</h2>
                  </div>
                  <div>
                    <label className="jump-date">
                      日付へ
                      <input
                        type="date"
                        aria-label="日付へ移動"
                        min="1900-01-01"
                        max={today}
                        value={selected}
                        onChange={(e) => jump(e.target.value)}
                      />
                    </label>
                    <button
                      className="outline small"
                      onClick={() => jump(today)}
                    >
                      今日
                    </button>
                  </div>
                </div>
                <div className="filter-row">
                  <button
                    className={filter === "all" ? "filter active" : "filter"}
                    onClick={() => setFilter("all")}
                  >
                    すべて
                  </button>
                  {journal.habits.map((h) => (
                    <button
                      key={h.id}
                      className={filter === h.id ? "filter active" : "filter"}
                      onClick={() => setFilter(h.id)}
                    >
                      <span
                        className="color-dot"
                        style={{ background: h.color }}
                      />
                      {h.name}
                      {h.archived ? "（休止）" : ""}
                    </button>
                  ))}
                </div>
                <div
                  className="calendar-scroll"
                  aria-label="過去へスクロールできるカレンダー"
                >
                  {Array.from({ length: monthCount }, (_, i) => {
                    const date = new Date(`${anchor}-01T12:00:00`);
                    date.setMonth(date.getMonth() - i);
                    const y = date.getFullYear(),
                      m = date.getMonth();
                    if (y < 1900) return null;
                    const { offset, count } = monthDays(y, m);
                    const learned = studied.filter((d) =>
                      d.date.startsWith(
                        `${y}-${String(m + 1).padStart(2, "0")}`,
                      ),
                    ).length;
                    return (
                      <section className="month" key={`${y}-${m}`}>
                        <div className="month-title">
                          <h3>
                            {m + 1}
                            <span>月</span>
                            <small>{y}</small>
                          </h3>
                          <span>{learned}日、学びました</span>
                        </div>
                        <div className="weekdays">
                          {["月", "火", "水", "木", "金", "土", "日"].map(
                            (w) => (
                              <span key={w}>{w}</span>
                            ),
                          )}
                        </div>
                        <div className="month-grid">
                          {Array.from({ length: offset }, (_, j) => (
                            <div className="day-empty" key={`empty-${j}`} />
                          ))}
                          {Array.from({ length: count }, (_, j) => {
                            const key = `${y}-${String(m + 1).padStart(2, "0")}-${String(j + 1).padStart(2, "0")}`;
                            const colors = colorsFor(key);
                            const entries = dayMap.get(key)?.entries ?? [];
                            return (
                              <button
                                key={key}
                                disabled={key > today || busy}
                                aria-label={`${key}${entries.length ? ` ${entries.length}件達成` : ""}`}
                                aria-pressed={selected === key}
                                className={`day-cell ${colors.length ? "filled" : ""} ${key === selected ? "selected" : ""} ${key === today ? "today" : ""}`}
                                style={
                                  colors.length
                                    ? { background: gradient(colors) }
                                    : undefined
                                }
                                onClick={() => selectDate(key)}
                              >
                                <span className="day-number">{j + 1}</span>
                                {key === today && (
                                  <span className="today-label">今日</span>
                                )}
                                {colors.length > 0 && (
                                  <Check className="day-check" size={17} />
                                )}
                                <span className="day-bottom">
                                  {colors.length > 0 && (
                                    <span>{colors.length}つの達成</span>
                                  )}
                                  {entries.some((e) => e.note) && (
                                    <MessageSquare size={12} />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                  <div ref={sentinel} className="scroll-hint">
                    過去の記録へ、スクロール
                    <button
                      className="text-button"
                      onClick={() => setMonthCount((n) => n + 3)}
                    >
                      さらに過去を表示
                    </button>
                  </div>
                </div>
                <footer className="calendar-legend">
                  <span className="legend-gradient" />
                  色が重なる日は、がんばりが重なった日。
                  <span>日付を選んで記録</span>
                </footer>
              </section>
              <aside className="detail-column">
                <form className="day-panel" onSubmit={commitDay}>
                  <div className="day-panel-heading">
                    <span className="eyebrow">DAILY RECORD</span>
                    <div>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="前の日"
                        disabled={busy || selected === "1900-01-01"}
                        onClick={() => selectDate(addDays(selected, -1))}
                      >
                        <ChevronLeft size={17} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="次の日"
                        disabled={selected >= today || busy}
                        onClick={() => selectDate(addDays(selected, 1))}
                      >
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  </div>
                  <h2>
                    {selectedDate.getMonth() + 1}月{selectedDate.getDate()}日
                    <span>
                      （
                      {
                        ["日", "月", "火", "水", "木", "金", "土"][
                          selectedDate.getDay()
                        ]
                      }
                      ）
                    </span>
                    {selected === today && <small>今日</small>}
                  </h2>
                  <p className="muted">今日は、どんな一歩を踏み出した？</p>
                  <div className="daily-progress">
                    <span>
                      {draft.length} /{" "}
                      {active.length +
                        journal.habits.filter(
                          (h) =>
                            h.archived && draft.some((e) => e.habitId === h.id),
                        ).length}{" "}
                      の習慣を達成
                    </span>
                    <span>
                      {draft.length ? "いい調子！" : "ここから、一歩。"}
                    </span>
                  </div>
                  <div className="progress-track">
                    <span
                      style={{
                        width: `${active.length ? Math.min((draft.length / active.length) * 100, 100) : 0}%`,
                      }}
                    />
                  </div>
                  <div className="record-habits">
                    {journal.habits
                      .filter(
                        (h) =>
                          !h.archived || draft.some((e) => e.habitId === h.id),
                      )
                      .map((h) => {
                        const entry = draft.find((e) => e.habitId === h.id);
                        return (
                          <div
                            className={`record-habit ${entry ? "done" : ""}`}
                            key={h.id}
                          >
                            <label className="habit-check">
                              <input
                                type="checkbox"
                                checked={!!entry}
                                onChange={() => toggle(h.id)}
                                disabled={busy}
                              />
                              <span
                                className="checkbox"
                                style={
                                  entry
                                    ? {
                                        background: h.color,
                                        borderColor: h.color,
                                      }
                                    : undefined
                                }
                              >
                                {entry && <Check size={14} />}
                              </span>
                              <span>
                                {h.name}
                                {h.archived ? "（休止中）" : ""}
                              </span>
                              <span
                                className="color-dot"
                                style={{ background: h.color }}
                              />
                            </label>
                            {entry && (
                              <label className="note-input">
                                <MessageSquare size={13} />
                                <textarea
                                  aria-label={`${h.name}のメモ`}
                                  placeholder="学んだこと、気づいたこと…"
                                  maxLength={2000}
                                  value={entry.note}
                                  disabled={busy}
                                  onChange={(e) => {
                                    setDraft((d) =>
                                      d.map((item) =>
                                        item.habitId === h.id
                                          ? { ...item, note: e.target.value }
                                          : item,
                                      ),
                                    );
                                    setDirty(true);
                                  }}
                                />
                                <small>{entry.note.length}/2000</small>
                              </label>
                            )}
                          </div>
                        );
                      })}
                    {!active.length && (
                      <div className="empty-state">
                        <BookOpen size={28} />
                        <p>
                          最初の習慣を追加して、
                          <br />
                          学びの記録をはじめましょう。
                        </p>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            setEditing(undefined);
                            setModal("habit");
                          }}
                        >
                          習慣を追加
                        </button>
                      </div>
                    )}
                  </div>
                  <button
                    className="primary save-record"
                    disabled={busy || !dirty}
                  >
                    <Check size={17} />
                    {busy ? "保存しています…" : "記録を保存"}
                  </button>
                  <p className="save-hint">
                    {dirty
                      ? "未保存の変更があります"
                      : "過去の日付も、あとから記録できます。"}
                  </p>
                </form>
                <div className="week-card">
                  <span className="week-icon">
                    <Leaf size={20} />
                  </span>
                  <h3>今週も、少しずつ。</h3>
                  <p>
                    今週は <strong>{weekDays}日</strong> 学習しています。
                    <br />
                    あなたのペースを、大切に。
                  </p>
                  <div className="week-dots">
                    {Array.from({ length: 7 }, (_, i) => {
                      const key = addDays(weekStart, i);
                      return (
                        <span key={key}>
                          <span
                            className={
                              dayMap.get(key)?.entries.length ? "achieved" : ""
                            }
                          >
                            {dayMap.get(key)?.entries.length ? (
                              <Check size={13} />
                            ) : (
                              ""
                            )}
                          </span>
                          {["月", "火", "水", "木", "金", "土", "日"][i]}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            <section className="insights-panel">
              <div className="section-heading">
                <h2>学びの足あと</h2>
                <span>直近91日間</span>
              </div>
              <div className="activity-grid">
                {recent.map((key) => (
                  <button
                    key={key}
                    aria-label={`${key}の記録`}
                    title={key}
                    style={{
                      background: gradient(colorsFor(key)) || "#edf1f6",
                    }}
                    onClick={() => {
                      setTab("calendar");
                      jump(key);
                    }}
                  />
                ))}
              </div>
              <div className="section-heading">
                <h2>習慣ごとの積み重ね</h2>
                <span>全期間</span>
              </div>
              {journal.habits.map((h) => {
                const total = studied.filter((d) =>
                  d.entries.some((e) => e.habitId === h.id),
                ).length;
                return (
                  <div className="insight-habit" key={h.id}>
                    <span
                      className="color-dot"
                      style={{ background: h.color }}
                    />
                    <span>
                      {h.name}
                      {h.archived ? "（休止中）" : ""}
                    </span>
                    <div className="insight-track">
                      <span
                        style={{
                          width: `${studied.length ? (total / studied.length) * 100 : 0}%`,
                          background: h.color,
                        }}
                      />
                    </div>
                    <strong>
                      {total}
                      <small> 日</small>
                    </strong>
                  </div>
                );
              })}
              {!journal.habits.length && (
                <p className="empty-state">
                  習慣を追加すると、ここに足あとが増えていきます。
                </p>
              )}
            </section>
          )}
          <footer className="page-footer">
            Every little step counts.
            <span>iroha — your personal study journal</span>
          </footer>
        </div>
      </main>
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
      {modal === "habit" && (
        <Modal
          title={editing ? "習慣を編集" : "新しい習慣"}
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <HabitForm habit={editing} busy={busy} onSave={commitHabit} />
        </Modal>
      )}
      {modal === "settings" && (
        <Modal
          title="ジャーナルの設定"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          <div className="settings-content">
            <InstallApp />
            <h3>習慣を管理</h3>
            {journal.habits.map((h) => (
              <button
                className="manage-habit"
                key={h.id}
                onClick={() => {
                  setEditing(h);
                  setModal("habit");
                }}
              >
                <span className="color-dot" style={{ background: h.color }} />
                <span>
                  {h.name}
                  {h.archived ? "（休止中）" : ""}
                </span>
                <Pencil size={15} />
              </button>
            ))}
            <button
              className="text-button"
              onClick={() => {
                setEditing(undefined);
                setModal("habit");
              }}
            >
              <Plus size={16} />
              新しい習慣を追加
            </button>
            <hr />
            <h3>ログインと保存</h3>
            <p className="muted">
              {cloud
                ? "記録は自分だけがアクセスできるAWSのデータベースに保存されます。"
                : "現在はこのブラウザーに記録を保存しています。AWS接続後にパスキー認証とクラウド保存が使えます。"}
            </p>
            {cloud ? (
              <>
                <button
                  className="outline"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await associateWebAuthnCredential();
                      setNotice("パスキーを登録しました");
                    } catch {
                      setError(
                        "パスキーを登録できませんでした。HTTPS接続と端末の対応状況を確認してください。",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Fingerprint size={18} />
                  パスキーを登録
                </button>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() =>
                    guarded(() => {
                      void signOut()
                        .then(() => {
                          setAuthenticated(false);
                          setJournal({ habits: [], days: [] });
                          setDraft([]);
                          setModal(null);
                        })
                        .catch(() =>
                          setError(
                            "ログアウトできませんでした。再度お試しください。",
                          ),
                        );
                    })
                  }
                >
                  <LogOut size={16} />
                  ログアウト
                </button>
              </>
            ) : (
              <p className="settings-note">
                ローカルの記録はクラウドへ自動移行されません。
              </p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
      {pending && (
        <Modal title="未保存の記録があります" onClose={() => setPending(null)}>
          <p className="muted">移動すると、編集中の記録は保存されません。</p>
          <div className="dialog-actions">
            <button className="outline" onClick={() => setPending(null)}>
              編集を続ける
            </button>
            <button
              className="primary"
              onClick={() => {
                setDirty(false);
                pending();
                setPending(null);
              }}
            >
              変更を破棄して移動
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
