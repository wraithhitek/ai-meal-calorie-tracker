"use client";
import { useEffect, useState, useRef } from "react";
import {
  Leaf,
  Scan,
  LayoutDashboard,
  History,
  Target,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Camera,
  Flame,
  Utensils,
  Scale,
  Beef,
  Wheat,
  Droplet,
  Sunrise,
  Sun,
  Moon,
  Apple,
  Ellipsis,
  Clock3,
  ArrowRight,
  X,
  Pencil,
  Upload,
  Trash2,
  Plus,
  UserRound,
  Check,
  Info,
  Sparkles,
} from "lucide-react";
import { foods } from "./food";
import {
  computePlan,
  activityLabels,
  rates,
  type Profile,
  type Sex,
  type GoalType,
} from "./goals";
type Meal = (typeof foods)[number] & {
  id: string;
  kind: string;
  time: string;
  day: string;
  photo: string;
};
type Goal = { day: string; maintenance: number; target: number };
type Diary = { meals: Meal[]; goals: Goal[] };
const types = ["Breakfast", "Lunch", "Dinner", "Snack"],
  icons = [Sunrise, Sun, Moon, Apple],
  num = (n: number) => n.toLocaleString("en-US");
function iso(d = new Date()) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function dateStr(day: string) {
  return new Date(day + "T12:00").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
function empty(day: string): Meal {
  const h = new Date().getHours();
  return {
    id: "",
    day,
    kind: types[h < 11 ? 0 : h < 15 ? 1 : h < 17 ? 3 : 2],
    time: new Date().toTimeString().slice(0, 5),
    name: "",
    photo: "",
    protein: 0,
    carbs: 0,
    fat: 0,
    kcal: 0,
  };
}
const defaults = { target: 2000, maintenance: 2350, day: "" };
const nav = ["Dashboard", "History", "Goals", "Profile"];
const nutrients = ["protein", "carbs", "fat"] as const;
const labels = ["Protein", "Carbs", "Fat"];
function totals(list: Meal[]) {
  return list.reduce(
    (t, m) => ({
      protein: t.protein + m.protein,
      carbs: t.carbs + m.carbs,
      fat: t.fat + m.fat,
      kcal: t.kcal + m.kcal,
    }),
    { protein: 0, carbs: 0, fat: 0, kcal: 0 },
  );
}
export default function Page() {
  const [today, setToday] = useState(""),
    [day, setDay] = useState(""),
    [tab, setTab] = useState(0),
    [data, setData] = useState<Diary>({ meals: [], goals: [] }),
    [loaded, setLoaded] = useState(false),
    [modal, setModal] = useState(""),
    [menu, setMenu] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [meal, setMeal] = useState<Meal>(empty("")),
    [form, setForm] = useState(defaults),
    [portion, setPortion] = useState(1),
    [estimating, setEstimating] = useState(false),
    [estimateMeta, setEstimateMeta] = useState<{ notes?: string; source?: string }>({}),
    [draft, setDraft] = useState(""),
    [profile, setProfile] = useState<Profile | null>(null),
    [pf, setPf] = useState<Profile>({
      sex: "male",
      age: 28,
      height: 172,
      weight: 72,
      activity: "light",
      goalType: "maintain",
      rate: 0.5,
      targetWeight: null,
    });
  const lastEstimated = useRef("");
  const baseEstimate = useRef<{
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  } | null>(null);
  const picker = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const now = iso();
    setToday(now);
    setDay(now);
    fetch("/api/diary")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoaded(true);
      })
      .catch(() => setError("Unable to load your diary. Please refresh."));
    fetch("/api/profile")
      .then((r) => r.json())
      .then((j) => {
        if (j.profile) {
          setProfile(j.profile);
          setPf(j.profile);
        }
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  const demo = loaded && !data.meals.length && !data.goals.length;
  const sampleDefs = [
    { pic: "toast", name: "Avocado egg toast", kind: "Breakfast", time: "08:30" },
    { pic: "bowl", name: "Chicken quinoa bowl", kind: "Lunch", time: "12:45" },
    { pic: "thali", name: "Vegetable thali", kind: "Dinner", time: "18:30" },
  ];
  const samples = sampleDefs.map((s, i) => ({
    ...empty(today),
    ...(foods.find((f) => f.name === s.name) ?? foods[i]),
    id: "sample" + i,
    kind: s.kind,
    time: s.time,
    photo: `/${s.pic}.jpg`,
  }));
  const plan = profile ? computePlan(profile) : null;
  const preview = pf.age > 0 && pf.height > 0 && pf.weight > 0 ? computePlan(pf) : null;
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: pf, day: today }),
      });
      if (!r.ok) throw Error();
      const j = await r.json();
      setProfile(j.profile);
      setPf(j.profile);
      setData(await (await fetch("/api/diary")).json());
    } catch {
      setError("Could not save the profile. Check the values and try again.");
    } finally {
      setBusy(false);
    }
  }
  const list = (demo ? samples : data.meals).filter((m) => m.day === day),
    sum = totals(list);
  const goalAt = (d: string) => data.goals.find((g) => g.day <= d) || defaults;
  const goal = goalAt(day),
    current = goalAt(today),
    left = goal.target - sum.kcal,
    limits = [
      Math.round(goal.target * 0.075),
      Math.round(goal.target * 0.1),
      Math.round(goal.target / 30),
    ];
  function move(delta: number) {
    const d = new Date(day + "T12:00");
    d.setDate(d.getDate() + delta);
    setDay(iso(d));
  }
  function open(mode: string) {
    setMenu(false);
    setError("");
    setModal(mode);
  }
  function add() {
    setMeal(empty(day));
    setDraft("");
    setPortion(1);
    setEstimateMeta({});
    baseEstimate.current = null;
    lastEstimated.current = "";
    open("add");
  }
  function editGoal() {
    setForm({ ...current, day: today });
    open("goal");
  }
  async function save(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error();
      setData(await r.json());
      setModal("");
    } catch {
      setError("Could not save. Check the values and try again.");
    } finally {
      setBusy(false);
    }
  }
  function applyScaled(
    base: { kcal: number; protein: number; carbs: number; fat: number },
    p: number,
  ) {
    setMeal((m) => ({
      ...m,
      kcal: Math.max(base.kcal > 0 ? 1 : 0, Math.round(base.kcal * p)),
      protein: Math.max(0, Math.round(base.protein * p)),
      carbs: Math.max(0, Math.round(base.carbs * p)),
      fat: Math.max(0, Math.round(base.fat * p)),
    }));
  }
  function scaleServings(p: number) {
    setPortion(p);
    if (baseEstimate.current && meal.name === lastEstimated.current) {
      applyScaled(baseEstimate.current, p);
    } else {
      estimateNow(p);
    }
  }
  async function estimateNow(p = portion, name = meal.name, at = meal.time) {
    if (!name.trim()) return;
    setEstimating(true);
    try {
      const r = await fetch("/api/nutrition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, portion: 1, time: at }),
      });
      if (!r.ok) throw Error();
      const n = await r.json();
      const base = {
        kcal: n.kcal,
        protein: n.protein,
        carbs: n.carbs,
        fat: n.fat,
      };
      baseEstimate.current = base;
      lastEstimated.current = name;
      setEstimateMeta({ notes: n.notes, source: n.source });
      setMeal((m) => ({
        ...m,
        kcal: Math.max(base.kcal > 0 ? 1 : 0, Math.round(base.kcal * p)),
        protein: Math.max(0, Math.round(base.protein * p)),
        carbs: Math.max(0, Math.round(base.carbs * p)),
        fat: Math.max(0, Math.round(base.fat * p)),
        kind: n.meal,
      }));
    } catch {
      setError(
        "Couldn’t estimate that dish yet. Try listing its ingredients, e.g. “rice, chicken, cheese”.",
      );
    } finally {
      setEstimating(false);
    }
  }
  useEffect(() => {
    if (modal !== "meal" || !meal.name.trim()) return;
    if (meal.name === lastEstimated.current) return;
    const t = setTimeout(() => estimateNow(), 450);
    return () => clearTimeout(t);
  }, [meal.name, modal]);
  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const bitmap = await createImageBitmap(file);
      const c = document.createElement("canvas"),
        ratio = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
      c.width = bitmap.width * ratio;
      c.height = bitmap.height * ratio;
      c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
      bitmap.close();
      const photo = c.toDataURL("image/jpeg", 0.84);
      const nowTime = new Date().toTimeString().slice(0, 5);
      setMeal((m) => ({ ...m, photo, time: nowTime }));
      const r = await fetch(
        `/api/analyze?time=${encodeURIComponent(nowTime)}`,
        {
          method: "POST",
          body: await (await fetch(photo)).blob(),
        },
      );
      if (!r.ok) throw Error();
      const analyzed = await r.json();
      if (Array.isArray(analyzed)) {
        const guess = foods[analyzed[0]].name;
        setMeal((m) => ({ ...m, photo, name: guess, time: nowTime }));
        setPortion(1);
        setEstimateMeta({});
        baseEstimate.current = null;
        await estimateNow(1, guess, nowTime);
      } else {
        const base = {
          kcal: Number(analyzed.kcal) || 0,
          protein: Number(analyzed.protein) || 0,
          carbs: Number(analyzed.carbs) || 0,
          fat: Number(analyzed.fat) || 0,
        };
        const detectedName = String(analyzed.name || "Analyzed meal").slice(0, 90);
        baseEstimate.current = base;
        lastEstimated.current = detectedName;
        setPortion(1);
        setEstimateMeta({
          notes: analyzed.notes,
          source: analyzed.source,
        });
        setMeal((m) => ({
          ...m,
          photo,
          name: detectedName,
          time: nowTime,
          kind: analyzed.meal || m.kind,
          ...base,
        }));
      }
      setModal("meal");
    } catch {
      setError(
        "Unable to analyze this image. Try a JPEG or describe the dish by name.",
      );
      setModal("meal");
    } finally {
      setBusy(false);
    }
  }
  async function estimateDraft() {
    if (!draft.trim()) return;
    const name = draft.trim(),
      entry = { ...empty(day), name };
    setMeal(entry);
    setPortion(1);
    setEstimateMeta({});
    baseEstimate.current = null;
    lastEstimated.current = name;
    setModal("meal");
    await estimateNow(1, name, entry.time);
  }
  const header = (
    <header>
      <div className="shell top">
        <button
          className="brand"
          onClick={() => {
            setTab(0);
            setDay(today);
          }}
        >
          <span>
            <Scan size={38} />
            <Leaf size={21} />
          </span>
          NutriLens
        </button>
        <nav>
          {nav.map((n, i) => {
            const Icon = [LayoutDashboard, History, Target, UserRound][i];
            return (
              <button
                key={n}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  setTab(i);
                  setDay(today);
                  setMenu(false);
                }}
              >
                <Icon size={18} />
                {n}
              </button>
            );
          })}
        </nav>
        <div className="account">
          <button aria-label="Diary options" onClick={() => setMenu(!menu)}>
            <span className="avatar">
              <UserRound size={21} />
            </span>
            <ChevronDown size={16} />
          </button>
          {menu && (
            <>
              <div className="cover" onClick={() => setMenu(false)} />
              <section className="dropdown">
                <strong>My diary</strong>
                <small>Saved for this browser</small>
                <button onClick={editGoal}>
                  <Target />
                  Set calorie goal
                </button>
                <button onClick={() => open("about")}>
                  <Info />
                  About photo estimates
                </button>
              </section>
            </>
          )}
        </div>
      </div>
    </header>
  );
  return (
    <>
      {header}
      <main className="shell">
        {!modal && error && <p className="error">{error}</p>}
        {!loaded ? (
          <p>Loading diary…</p>
        ) : tab === 0 ? (
          <>
            <div className="intro row">
              <h1>Daily overview</h1>
              <div className="tools">
                <div className="date">
                  <button aria-label="Previous day" onClick={() => move(-1)}>
                    <ChevronLeft />
                  </button>
                  <button
                    className="dateText"
                    onClick={() => picker.current?.showPicker()}
                  >
                    <CalendarDays />
                    {day === today ? "Today, " : ""}
                    {dateStr(day)}
                    <input
                      tabIndex={-1}
                      ref={picker}
                      type="date"
                      value={day}
                      max={today}
                      onChange={(e) => {
                        if (e.target.value && e.target.value <= today)
                          setDay(e.target.value);
                      }}
                    />
                  </button>
                  <button
                    aria-label="Next day"
                    onClick={() => move(1)}
                    disabled={day >= today}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <button className="primary" onClick={add}>
                  <Camera />
                  Log meal
                </button>
              </div>
            </div>
            <div className="panels">
              <section className="calories">
                <div className="row">
                  <h2>Daily calories</h2>
                  <button
                    className="goalTag"
                    onClick={day === today ? editGoal : () => setTab(2)}
                  >
                    {goal.target === goal.maintenance
                      ? "Maintain weight"
                      : goal.target < goal.maintenance
                        ? "Weight loss"
                        : "Weight gain"}
                    <Pencil size={14} />
                  </button>
                </div>
                <div className="meter">
                  <div className="ring">
                    <svg viewBox="0 0 200 200">
                      <circle cx="100" cy="100" r="91" />
                      <circle
                        cx="100"
                        cy="100"
                        r="91"
                        pathLength="100"
                        strokeDasharray={`${Math.min(100, (sum.kcal / goal.target) * 100)} 100`}
                        style={{
                          opacity: sum.kcal ? 1 : 0,
                          stroke: left < 0 ? "#db8443" : undefined,
                        }}
                      />
                    </svg>
                    <Flame fill="currentColor" size={29} />
                    <b>{num(Math.abs(left))}</b>
                    <small>kcal {left < 0 ? "over" : "remaining"}</small>
                  </div>
                  <div className="stats">
                    {[Utensils, Target, Scale].map((Icon, i) => (
                      <div key={i}>
                        <span>
                          <Icon size={21} />
                        </span>
                        <div>
                          <small>
                            {["Consumed", "Daily goal", "Maintenance"][i]}
                          </small>
                          <strong>
                            {num([sum.kcal, goal.target, goal.maintenance][i])}{" "}
                            <small>kcal</small>
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
              <section className="macros">
                <h2>Macronutrients</h2>
                {nutrients.map((k, i) => {
                  const Icon = [Beef, Wheat, Droplet][i];
                  return (
                    <div className={"macro m" + i} key={k}>
                      <div className="row">
                        <strong>
                          <Icon size={20} />
                          {labels[i]}
                        </strong>
                        <span>
                          <b>{sum[k]}g</b> / {limits[i]}g
                        </span>
                      </div>
                      <div className="track">
                        <div
                          style={{
                            width:
                              Math.min(100, (sum[k] / limits[i]) * 100) + "%",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>
            <div className="row mealsHead">
              <h2>
                {day === today ? "Today’s meals" : "Meals"}{" "}
                <span>{list.length}</span>
              </h2>
              <button className="link" onClick={() => setTab(1)}>
                View history <ArrowRight size={17} />
              </button>
            </div>
            <div className="grid">
              {list.map((m) => {
                const Icon = icons[types.indexOf(m.kind)];
                return (
                  <button
                    className="card"
                    key={m.id}
                    onClick={() => {
                      setMeal(m);
                      setPortion(1);
                      setEstimateMeta({});
                      baseEstimate.current = {
                        kcal: m.kcal,
                        protein: m.protein,
                        carbs: m.carbs,
                        fat: m.fat,
                      };
                      lastEstimated.current = m.name;
                      open(demo ? "sample" : "meal");
                    }}
                  >
                    <div className="photo">
                      {m.photo ? (
                        <img src={m.photo} alt="" />
                      ) : (
                        <Utensils size={44} />
                      )}
                      <span>
                        <Icon size={16} />
                        {m.kind}
                      </span>
                    </div>
                    <div className="caption">
                      <div className="row">
                        <h3>{m.name}</h3>
                        <Ellipsis size={21} />
                      </div>
                      <div className="row">
                        <strong>
                          <Flame size={18} />
                          {num(m.kcal)} kcal
                        </strong>
                        <small>
                          <Clock3 size={16} />
                          {new Date(m.day + "T" + m.time).toLocaleTimeString(
                            "en-US",
                            { hour: "numeric", minute: "2-digit" },
                          )}
                        </small>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            {!list.length && (
              <section className="empty">
                No meals logged for this day.
                <button className="link" onClick={add}>
                  <Plus />
                  Log a meal
                </button>
              </section>
            )}
            {demo && day === today && (
              <div className="demo">
                Example day · Replaced when you log a meal or set a goal.{" "}
                <button
                  onClick={() =>
                    save({ ...defaults, day: today, action: "goal" })
                  }
                >
                  Clear examples
                </button>
              </div>
            )}
          </>
        ) : tab === 1 ? (
          <>
            <div className="intro row">
              <h1>Meal history</h1>
              <button
                className="primary"
                onClick={() => {
                  setTab(0);
                  setDay(today);
                  setMeal(empty(today));
                  setDraft("");
                  setPortion(1);
                  setEstimateMeta({});
                  baseEstimate.current = null;
                  lastEstimated.current = "";
                  open("add");
                }}
              >
                <Camera />
                Log meal
              </button>
            </div>
            {!data.meals.length ? (
              <section className="empty">
                Your saved meals will appear here. Example meals aren’t
                recorded.
              </section>
            ) : (
              Array.from(new Set(data.meals.map((m) => m.day))).map((d) => {
                const entries = data.meals.filter((m) => m.day === d);
                return (
                  <button
                    key={d}
                    className="history row"
                    onClick={() => {
                      setTab(0);
                      setDay(d);
                    }}
                  >
                    <div>
                      <h3>{dateStr(d)}</h3>
                      <small>{entries.map((m) => m.name).join(" · ")}</small>
                    </div>
                    <strong>
                      {num(totals(entries).kcal)} / {num(goalAt(d).target)} kcal{" "}
                      <ChevronRight />
                    </strong>
                  </button>
                );
              })
            )}
          </>
        ) : tab === 2 ? (
          <>
            <div className="intro row">
              <h1>Calorie goals</h1>
              <button className="primary" onClick={editGoal}>
                <Pencil />
                Edit goal
              </button>
            </div>
            <section className="calories">
              <h2>Daily goal · {num(current.target)} kcal</h2>
              <p>Maintenance: {num(current.maintenance)} kcal per day</p>
              <strong>
                {current.target === current.maintenance
                  ? "Maintain weight"
                  : `${num(Math.abs(current.target - current.maintenance))} kcal daily ${current.target < current.maintenance ? "deficit" : "surplus"}`}
              </strong>
            </section>
            {plan && (
              <section className="calories">
                <div className="row">
                  <h2>From your profile</h2>
                  <button className="link" onClick={() => setTab(3)}>
                    Edit profile <Pencil size={15} />
                  </button>
                </div>
                <p>
                  Maintenance {num(plan.maintenance)} kcal · daily goal{" "}
                  {num(plan.target)} kcal (
                  {plan.perDay > 0
                    ? `${num(plan.perDay)} kcal deficit`
                    : plan.perDay < 0
                      ? `${num(-plan.perDay)} kcal surplus`
                      : "maintain"}
                  )
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    save({
                      action: "goal",
                      day: today,
                      maintenance: plan.maintenance,
                      target: plan.target,
                    })
                  }
                >
                  <Target />
                  Apply to today
                </button>
              </section>
            )}
            <h2 className="mealsHead">Goal history</h2>
            {data.goals.length ? (
              data.goals.map((g) => (
                <section key={g.day} className="history row">
                  <b>{dateStr(g.day)}</b>
                  <span>
                    Maintenance: {num(g.maintenance)} kcal · Goal:{" "}
                    {num(g.target)} kcal
                  </span>
                </section>
              ))
            ) : (
              <p>Default values shown. Save your goal to start your record.</p>
            )}
          </>
        ) : (
          <>
            <div className="intro row">
              <h1>Your profile</h1>
              {profile && (
                <span className="badge">
                  <Check size={14} />
                  Saved in this browser
                </span>
              )}
            </div>
            <div className="panels">
              <section className="calories">
                <div className="row">
                  <h2>Calculated for you</h2>
                  <span className="badge">
                    {profile ? "From your profile" : "Live preview"}
                  </span>
                </div>
                <div className="planGrid">
                  {[
                    ["BMR at rest", preview?.bmr],
                    ["Maintenance", preview?.maintenance],
                    ["Daily goal", preview?.target],
                  ].map(([label, value]) => (
                    <div key={label as string}>
                      <small>{label as string}</small>
                      <strong>
                        {value ? num(value as number) : "—"}
                        <small>kcal</small>
                      </strong>
                    </div>
                  ))}
                </div>
                <p className="planNote">
                  {preview
                    ? pf.goalType === "maintain"
                      ? "Maintenance calories keep your weight steady."
                      : pf.goalType === "lose"
                        ? `${num(preview.perDay)} kcal daily deficit ≈ ${Math.abs(preview.weeklyChange)} kg per week (7,700 kcal ≈ 1 kg body weight).`
                        : `${num(-preview.perDay)} kcal daily surplus ≈ ${Math.abs(preview.weeklyChange)} kg per week.`
                    : "Fill in your details to see the calculation."}
                </p>
                {preview?.endDate && pf.targetWeight && (
                  <p className="planNote">
                    At {pf.rate} kg/week you should reach {pf.targetWeight} kg
                    around {dateStr(preview.endDate)}.
                  </p>
                )}
              </section>
              <section className="macros formula">
                <h2>How it’s worked out</h2>
                <div className="frow">
                  <span>Mifflin-St Jeor BMR</span>
                  <b>{preview ? num(preview.bmr) : "—"} kcal</b>
                </div>
                <div className="fnote">
                  10 × {pf.weight}kg + 6.25 × {pf.height}cm − 5 × {pf.age}{" "}
                  {pf.sex === "male" ? "+ 5" : "− 161"}
                </div>
                <div className="frow">
                  <span>× activity · {pf.activity}</span>
                  <b>{preview ? num(preview.maintenance) : "—"} kcal</b>
                </div>
                <div className="frow">
                  <span>
                    {pf.goalType === "lose"
                      ? "Deficit"
                      : pf.goalType === "gain"
                        ? "Surplus"
                        : "Adjustment"}{" "}
                    ({pf.rate} kg/week)
                  </span>
                  <b>
                    {preview ? num(Math.abs(preview.perDay)) : "—"} kcal/day
                  </b>
                </div>
                <div className="frow total">
                  <span>Daily calorie goal</span>
                  <b>{preview ? num(preview.target) : "—"} kcal</b>
                </div>
              </section>
            </div>
            <form className="profileForm" onSubmit={saveProfile}>
              <h2>Your details</h2>
              <div className="seg">
                {(["male", "female"] as Sex[]).map((s) => (
                  <button
                    type="button"
                    key={s}
                    className={pf.sex === s ? "on" : ""}
                    onClick={() => setPf({ ...pf, sex: s })}
                  >
                    {s === "male" ? "Male" : "Female"}
                  </button>
                ))}
              </div>
              <div className="fields three">
                <label>
                  Age
                  <input
                    type="number"
                    min={13}
                    max={100}
                    value={pf.age || ""}
                    onChange={(e) => setPf({ ...pf, age: +e.target.value || 0 })}
                  />
                </label>
                <label>
                  Height (cm)
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={pf.height || ""}
                    onChange={(e) =>
                      setPf({ ...pf, height: +e.target.value || 0 })
                    }
                  />
                </label>
                <label>
                  Weight (kg)
                  <input
                    type="number"
                    min={25}
                    max={300}
                    value={pf.weight || ""}
                    onChange={(e) =>
                      setPf({ ...pf, weight: +e.target.value || 0 })
                    }
                  />
                </label>
              </div>
              <label>
                Activity level
                <select
                  value={pf.activity}
                  onChange={(e) =>
                    setPf({
                      ...pf,
                      activity: e.target.value as Profile["activity"],
                    })
                  }
                >
                  {Object.entries(activityLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <div className="seg three">
                {(["lose", "maintain", "gain"] as GoalType[]).map((g) => (
                  <button
                    type="button"
                    key={g}
                    className={pf.goalType === g ? "on" : ""}
                    onClick={() => setPf({ ...pf, goalType: g })}
                  >
                    {g === "lose"
                      ? "Lose weight"
                      : g === "gain"
                        ? "Gain weight"
                        : "Maintain"}
                  </button>
                ))}
              </div>
              {pf.goalType !== "maintain" && (
                <div className="fields">
                  <label>
                    Pace per week
                    <select
                      value={pf.rate}
                      onChange={(e) => setPf({ ...pf, rate: +e.target.value })}
                    >
                      {rates.map((r) => (
                        <option key={r} value={r}>
                          {r} kg / week
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Target weight (optional)
                    <input
                      type="number"
                      min={25}
                      max={300}
                      placeholder="kg"
                      value={pf.targetWeight ?? ""}
                      onChange={(e) =>
                        setPf({
                          ...pf,
                          targetWeight: e.target.value ? +e.target.value : null,
                        })
                      }
                    />
                  </label>
                </div>
              )}
              <button className="primary" disabled={busy}>
                <Check />
                {profile ? "Update profile & goal" : "Save profile & set my goal"}
              </button>
              <small>
                No signup or login — your profile stays in this browser. Photo
                and name-based calorie estimates work with or without a profile.
              </small>
            </form>
          </>
        )}
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) open("");
        }}
      >
        <div className="row">
          <h2>
            {
              {
                add: "Log meal",
                goal: "Set calorie goal",
                sample: "Example meal",
                meal: meal.id ? "Edit meal" : "Review meal",
                delete: "Delete meal?",
                about: "Photo estimates",
              }[modal]
            }
          </h2>
          <button aria-label="Close" disabled={busy} onClick={() => open("")}>
            <X />
          </button>
        </div>
        {modal === "about" && (
          <p>
            Photos are analyzed to identify the dish, then calories and
            macros are estimated from a typical serving and the dish’s
            ingredients. Entering a name works the same way: the app works out
            the numbers from what you describe. Estimates support your own
            judgment — they are not measurements. Records are linked to this
            browser by a cookie.
          </p>
        )}
        {modal === "goal" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save({ ...form, action: "goal" });
            }}
          >
            <p>
              Maintenance is the daily energy intake that keeps your weight
              stable. Set a lower goal to lose weight or a higher one to gain.
            </p>
            {(["maintenance", "target"] as const).map((k, i) => (
              <label key={k}>
                {i ? "Daily calorie goal" : "Maintenance calories"} (kcal)
                <input
                  type="number"
                  required
                  min={1}
                  max={20000}
                  value={form[k] || ""}
                  onChange={(e) => setForm({ ...form, [k]: +e.target.value })}
                />
              </label>
            ))}
            <small>
              Applies from today. Macro targets use 30% protein, 40% carbs and
              30% fat.
            </small>
            <button className="primary" disabled={busy}>
              Save goal
            </button>
          </form>
        )}
        {modal === "add" && (
          <>
            <label className="upload">
              <Upload size={30} />
              {busy ? "Analyzing photo…" : "Add a meal photo"}
              <small>Dish, calories and meal type are detected for you</small>
              <input
                hidden
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => {
                  if (e.target.files?.[0]) upload(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <div className="nameFirst">
              <span>…or just tell it what you ate</span>
              <div className="row">
                <input
                  value={draft}
                  maxLength={90}
                  placeholder="e.g. 2 eggs on sourdough toast"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      estimateDraft();
                    }
                  }}
                />
                <button
                  className="primary"
                  disabled={busy || !draft.trim()}
                  onClick={estimateDraft}
                >
                  <Sparkles />
                  Estimate
                </button>
              </div>
              <small>
                Calories and macros are worked out from the dish or its
                ingredients — no numbers to enter.
              </small>
            </div>
          </>
        )}
        {modal === "sample" && (
          <>
            <img className="preview" src={meal.photo} alt="" />
            <h3>
              {meal.name} · {meal.kcal} kcal
            </h3>
            <p>
              {meal.protein}g protein · {meal.carbs}g carbs · {meal.fat}g fat
            </p>
            <small>This example isn’t saved in your diary.</small>
            <button className="primary wide" onClick={add}>
              <Camera />
              Log your meal
            </button>
          </>
        )}
        {modal === "delete" && (
          <>
            <p>Remove {meal.name} from your diary? This cannot be undone.</p>
            <button
              className="primary danger wide"
              disabled={busy}
              onClick={() => save({ action: "delete", id: meal.id })}
            >
              Delete meal
            </button>
          </>
        )}
        {modal === "meal" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(meal);
            }}
          >
            {meal.photo && (
              <img className="preview" src={meal.photo} alt="Meal" />
            )}
            <label>
              Meal name or ingredients
              <input
                required
                maxLength={90}
                value={meal.name}
                placeholder="e.g. Grilled salmon with vegetables"
                onChange={(e) => setMeal({ ...meal, name: e.target.value })}
              />
              <small>
                {estimating
                  ? "Estimating calories and macros…"
                  : meal.kcal
                    ? "Estimate updates by itself as you change the name."
                    : "Couldn’t estimate yet — try listing ingredients: “rice, chicken, cheese”."}
              </small>
            </label>
            <div className="fields">
              <label>
                Servings
                <select
                  value={portion}
                  onChange={(e) => scaleServings(+e.target.value)}
                >
                  {[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                Meal type
                <select
                  value={meal.kind}
                  onChange={(e) => setMeal({ ...meal, kind: e.target.value })}
                >
                  {types.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Time
                <input
                  required
                  type="time"
                  value={meal.time}
                  onChange={(e) => setMeal({ ...meal, time: e.target.value })}
                />
              </label>
            </div>
            <div className="estimate">
              <div className="row">
                <strong>
                  <Flame size={20} />
                  <input
                    aria-label="Calories (kcal)"
                    className="kcalInput"
                    type="number"
                    min={1}
                    max={20000}
                    value={meal.kcal || ""}
                    onChange={(e) => {
                      baseEstimate.current = null;
                      setMeal({ ...meal, kcal: Math.max(0, +e.target.value || 0) });
                    }}
                  />
                  <small>kcal</small>
                </strong>
                <span className="badge">
                  {estimating ? (
                    "Estimating…"
                  ) : (
                    <>
                      <Check size={14} />
                      {estimateMeta.source === "ai"
                        ? "AI estimate"
                        : "Auto estimate"}
                    </>
                  )}
                </span>
              </div>
              <div className="chips">
                {nutrients.map((k, i) => (
                  <span key={k}>
                    <i className={"dot d" + i} />
                    {labels[i]}
                    <input
                      aria-label={`${labels[i]} (grams)`}
                      className="macroInput"
                      type="number"
                      min={0}
                      max={2000}
                      value={meal[k]}
                      onChange={(e) => {
                        baseEstimate.current = null;
                        setMeal({
                          ...meal,
                          [k]: Math.max(0, Math.round(+e.target.value || 0)),
                        });
                      }}
                    />
                    <b>g</b>
                  </span>
                ))}
              </div>
              <small>
                {estimateMeta.notes
                  ? estimateMeta.notes
                  : "Estimated from description — click any number to adjust before saving."}
              </small>
            </div>
            <button
              className="primary"
              disabled={busy || estimating || !meal.kcal}
            >
              <Check />
              Save meal
            </button>
            {meal.id && (
              <button
                className="remove"
                type="button"
                onClick={() => open("delete")}
              >
                <Trash2 />
                Delete meal
              </button>
            )}
          </form>
        )}
        {error && <p className="error">{error}</p>}
      </dialog>
    </>
  );
}
