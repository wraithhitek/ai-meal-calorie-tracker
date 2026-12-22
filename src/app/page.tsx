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
  ScanBarcode,
  FileText,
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
import {
  dataUrlToBlob,
  detectBarcodeInSource,
  resizeMealImage,
} from "../lib/barcode-client";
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
    [stagedPhoto, setStagedPhoto] = useState<{
      dataUrl: string;
      blob: Blob;
    } | null>(null),
    [analyzeMode, setAnalyzeMode] = useState<"auto" | "meal" | "label">("auto"),
    [barcodeMode, setBarcodeMode] = useState(false),
    [barcodeText, setBarcodeText] = useState(""),
    [scannerStatus, setScannerStatus] = useState(""),
    [refineNote, setRefineNote] = useState(""),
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
    dialog = useRef<HTMLDialogElement>(null),
    mealPhotoInput = useRef<HTMLInputElement>(null),
    labelPhotoInput = useRef<HTMLInputElement>(null),
    barcodePhotoInput = useRef<HTMLInputElement>(null),
    videoRef = useRef<HTMLVideoElement>(null),
    streamRef = useRef<MediaStream | null>(null);
  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }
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
    if (mode !== "add") {
      stopStream();
      setBarcodeMode(false);
      setStagedPhoto(null);
    }
    setRefineNote("");
    setMenu(false);
    setError("");
    setModal(mode);
  }
  function add() {
    stopStream();
    setMeal(empty(day));
    setDraft("");
    setStagedPhoto(null);
    setAnalyzeMode("auto");
    setBarcodeMode(false);
    setBarcodeText("");
    setScannerStatus("");
    setRefineNote("");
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
  async function estimateNow(
    p = portion,
    name = meal.name,
    at = meal.time,
    preferAiTitle = false,
  ) {
    if (!name.trim()) return;
    setEstimating(true);
    try {
      const r = await fetch("/api/nutrition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, portion: 1, time: at, preferAiTitle }),
      });
      if (!r.ok) throw Error();
      const n = await r.json();
      const base = {
        kcal: n.kcal,
        protein: n.protein,
        carbs: n.carbs,
        fat: n.fat,
      };
      const resolvedName =
        preferAiTitle && typeof n.name === "string" && n.name.trim()
          ? n.name.trim().slice(0, 90)
          : name;
      baseEstimate.current = base;
      lastEstimated.current = resolvedName;
      setEstimateMeta({ notes: n.notes, source: n.source });
      setMeal((m) => ({
        ...m,
        name: resolvedName,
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
  function applyAnalyzedPayload(
    analyzed: {
      name?: string;
      meal?: string;
      kcal?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      notes?: string;
      source?: string;
    },
    photo: string,
    at: string,
  ) {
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
      time: at,
      kind: analyzed.meal || m.kind,
      ...base,
    }));
  }
  async function stagePhotoFile(
    file: File,
    mode?: "auto" | "meal" | "label",
  ) {
    setBusy(true);
    setError("");
    try {
      const prepared = await resizeMealImage(file);
      stopStream();
      setBarcodeMode(false);
      setStagedPhoto(prepared);
      if (mode) setAnalyzeMode(mode);
    } catch {
      setError("Could not read that image. Try a JPEG or PNG photo.");
    } finally {
      setBusy(false);
    }
  }
  async function runPhotoAnalysis(opts: {
    blob: Blob;
    dataUrl: string;
    time: string;
    caption?: string;
    currentName?: string;
    notesHint?: string;
    mode?: "auto" | "meal" | "label";
  }) {
    setBusy(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("image", opts.blob, "meal.jpg");
      formData.append("time", opts.time);
      formData.append("mode", opts.mode ?? analyzeMode);
      if (opts.caption?.trim()) formData.append("caption", opts.caption.trim());
      if (opts.currentName?.trim())
        formData.append("currentName", opts.currentName.trim());
      if (opts.notesHint?.trim())
        formData.append("notesHint", opts.notesHint.trim());

      const r = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      if (!r.ok) throw Error();
      const analyzed = await r.json();
      if (Array.isArray(analyzed)) {
        const guess = foods[analyzed[0]].name;
        setMeal((m) => ({
          ...m,
          photo: opts.dataUrl,
          name: guess,
          time: opts.time,
        }));
        setPortion(1);
        setEstimateMeta({});
        baseEstimate.current = null;
        await estimateNow(1, guess, opts.time);
      } else {
        applyAnalyzedPayload(analyzed, opts.dataUrl, opts.time);
      }
      setStagedPhoto(null);
      setDraft("");
      setRefineNote("");
      setModal("meal");
    } catch {
      setError(
        "Unable to analyze this image. Try a clearer photo or describe the meal.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function analyzeStagedPhoto() {
    if (!stagedPhoto) return;
    const nowTime = new Date().toTimeString().slice(0, 5);
    await runPhotoAnalysis({
      blob: stagedPhoto.blob,
      dataUrl: stagedPhoto.dataUrl,
      time: nowTime,
      caption: draft,
      mode: analyzeMode,
    });
  }
  async function refinePhotoEstimate() {
    if (!meal.photo || !refineNote.trim()) return;
    const blob = meal.photo.startsWith("data:")
      ? dataUrlToBlob(meal.photo)
      : await (await fetch(meal.photo)).blob();
    await runPhotoAnalysis({
      blob,
      dataUrl: meal.photo,
      time: meal.time,
      caption: refineNote,
      currentName: meal.name,
      notesHint: estimateMeta.notes,
      mode: analyzeMode,
    });
  }
  async function lookupBarcode(rawCode: string) {
    const clean = rawCode.replace(/[\s-]+/g, "");
    if (!clean) return;
    setBusy(true);
    setError("");
    try {
      const nowTime = new Date().toTimeString().slice(0, 5);
      const r = await fetch("/api/barcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, time: nowTime }),
      });
      const payload = await r.json();
      if (!r.ok) {
        setError(payload?.error || "Barcode lookup failed.");
        return;
      }
      stopStream();
      setBarcodeMode(false);
      setBarcodeText("");
      applyAnalyzedPayload(payload, "", nowTime);
      setModal("meal");
    } catch {
      setError(
        "Barcode lookup failed. Try snapping a photo of the Nutrition Facts label.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function scanBarcodeFile(file: File) {
    setBusy(true);
    setError("");
    try {
      const bitmap = await createImageBitmap(file);
      let code: string | null = null;
      try {
        code = await detectBarcodeInSource(bitmap);
      } finally {
        bitmap.close();
      }
      if (code) {
        await lookupBarcode(code);
        return;
      }
      const prepared = await resizeMealImage(file);
      stopStream();
      setBarcodeMode(false);
      setStagedPhoto(prepared);
      setAnalyzeMode("label");
      setError(
        "Couldn't detect barcode bars in that photo — switched to Nutrition label photo so AI can read the text instead.",
      );
    } catch {
      setError("Could not inspect that image. Try typing the barcode digits.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!barcodeMode || modal !== "add") {
      stopStream();
      return;
    }
    let cancelled = false;
    let timer: number | undefined;
    let busyDetect = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerStatus(
          "Live camera isn't available here — upload a barcode photo or enter digits below.",
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setScannerStatus("Point your camera at the product barcode");
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        timer = window.setInterval(async () => {
          if (cancelled || busyDetect || !video || video.readyState < 2) return;
          busyDetect = true;
          try {
            const code = await detectBarcodeInSource(video);
            if (code && !cancelled) {
              window.clearInterval(timer);
              stopStream();
              setBarcodeMode(false);
              await lookupBarcode(code);
            }
          } finally {
            busyDetect = false;
          }
        }, 300);
      } catch {
        if (!cancelled) {
          setScannerStatus(
            "Camera access blocked or unavailable — upload a barcode photo or enter digits below.",
          );
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearInterval(timer);
      stopStream();
    };
  }, [barcodeMode, modal]);
  async function estimateDraft() {
    if (!draft.trim()) return;
    const rawText = draft.trim(),
      shortTitle = rawText.slice(0, 90),
      entry = { ...empty(day), name: shortTitle };
    setMeal(entry);
    setPortion(1);
    setEstimateMeta({});
    baseEstimate.current = null;
    lastEstimated.current = shortTitle;
    setModal("meal");
    await estimateNow(1, rawText, entry.time, true);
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
                  add();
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
            <input
              ref={mealPhotoInput}
              hidden
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0]) stagePhotoFile(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={labelPhotoInput}
              hidden
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0])
                  stagePhotoFile(e.target.files[0], "label");
                e.target.value = "";
              }}
            />
            <input
              ref={barcodePhotoInput}
              hidden
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0]) scanBarcodeFile(e.target.files[0]);
                e.target.value = "";
              }}
            />
            {barcodeMode ? (
              <div className="scannerWrap">
                <div className="scannerBox">
                  <video ref={videoRef} playsInline muted />
                  <div className="scanGuide" />
                </div>
                <span className="scanTip">
                  {busy
                    ? "Looking up barcode…"
                    : scannerStatus || "Starting camera…"}
                </span>
                <div className="nameFirst">
                  <div className="row">
                    <input
                      value={barcodeText}
                      inputMode="numeric"
                      maxLength={20}
                      placeholder="Or enter barcode digits (e.g. 8901058852421)"
                      onChange={(e) => setBarcodeText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          lookupBarcode(barcodeText);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="primary"
                      disabled={busy || !barcodeText.trim()}
                      onClick={() => lookupBarcode(barcodeText)}
                    >
                      Look up
                    </button>
                  </div>
                </div>
                <div className="quickModes">
                  <button
                    type="button"
                    className="modeBtn"
                    disabled={busy}
                    onClick={() => barcodePhotoInput.current?.click()}
                  >
                    <Upload size={16} />
                    Scan photo
                  </button>
                  <button
                    type="button"
                    className="modeBtn"
                    disabled={busy}
                    onClick={() => {
                      stopStream();
                      setBarcodeMode(false);
                      setError("");
                    }}
                  >
                    <X size={16} />
                    Back
                  </button>
                </div>
              </div>
            ) : stagedPhoto ? (
              <div className="stagedBox">
                <img
                  className="preview"
                  src={stagedPhoto.dataUrl}
                  alt="Selected meal"
                />
                <div className="stagedActions">
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() => mealPhotoInput.current?.click()}
                  >
                    Change photo
                  </button>
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() => setStagedPhoto(null)}
                  >
                    Remove photo
                  </button>
                </div>
                <div className="seg three">
                  {(
                    [
                      ["auto", "Auto"],
                      ["meal", "Meal"],
                      ["label", "Nutrition label"],
                    ] as const
                  ).map(([mKey, mLabel]) => (
                    <button
                      key={mKey}
                      type="button"
                      className={analyzeMode === mKey ? "on" : ""}
                      onClick={() => setAnalyzeMode(mKey)}
                    >
                      {mLabel}
                    </button>
                  ))}
                </div>
                <div className="nameFirst">
                  <span>Add optional note for AI (photo + caption)</span>
                  <input
                    value={draft}
                    maxLength={250}
                    placeholder={
                      analyzeMode === "label"
                        ? "e.g. ate 2 servings, or 45g from this pack"
                        : "e.g. 4 rotis with ghee, half bowl left, paneer not tofu"
                    }
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        analyzeStagedPhoto();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="primary"
                    disabled={busy}
                    onClick={analyzeStagedPhoto}
                  >
                    <Sparkles />
                    {busy ? "Analyzing photo…" : "Analyze with AI"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="upload"
                  disabled={busy}
                  onClick={() => {
                    setAnalyzeMode("auto");
                    mealPhotoInput.current?.click();
                  }}
                >
                  <Upload size={30} />
                  {busy ? "Analyzing photo…" : "Add a meal or label photo"}
                  <small>
                    Add an optional note next — works for plates & labels
                  </small>
                </button>
                <div className="quickModes">
                  <button
                    type="button"
                    className="modeBtn"
                    disabled={busy}
                    onClick={() => labelPhotoInput.current?.click()}
                  >
                    <FileText size={16} />
                    Nutrition label
                  </button>
                  <button
                    type="button"
                    className="modeBtn"
                    disabled={busy}
                    onClick={() => {
                      setError("");
                      setScannerStatus("Starting camera…");
                      setBarcodeMode(true);
                    }}
                  >
                    <ScanBarcode size={16} />
                    Scan barcode
                  </button>
                </div>
                <div className="nameFirst">
                  <span>…or describe what you ate</span>
                  <div className="row">
                    <input
                      value={draft}
                      maxLength={250}
                      placeholder="e.g. 4 roti and aloo ki sabzi ek katori"
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          estimateDraft();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="primary"
                      disabled={busy || !draft.trim()}
                      onClick={estimateDraft}
                    >
                      <Sparkles />
                      Estimate
                    </button>
                  </div>
                  <small>
                    Calories and macros are worked out from the dish, photo,
                    nutrition label, or barcode.
                  </small>
                </div>
              </>
            )}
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
              <>
                <img className="preview" src={meal.photo} alt="Meal" />
                <div className="refineBox">
                  <small>Refine this photo with a note</small>
                  <div className="refineRow">
                    <input
                      value={refineNote}
                      maxLength={250}
                      placeholder="e.g. 2 tbsp ghee, ate half, 50g serving"
                      onChange={(e) => setRefineNote(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          refinePhotoEstimate();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="primary"
                      disabled={busy || estimating || !refineNote.trim()}
                      onClick={refinePhotoEstimate}
                    >
                      <Sparkles size={15} />
                      {busy ? "Refining…" : "Refine"}
                    </button>
                  </div>
                </div>
              </>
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
                <span
                  className={
                    estimateMeta.source === "barcode"
                      ? "badge barcode"
                      : "badge"
                  }
                >
                  {estimating ? (
                    "Estimating…"
                  ) : (
                    <>
                      <Check size={14} />
                      {estimateMeta.source === "ai"
                        ? "AI estimate"
                        : estimateMeta.source === "barcode"
                          ? "Barcode lookup"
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
