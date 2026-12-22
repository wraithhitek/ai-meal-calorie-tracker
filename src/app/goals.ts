// Energy calculations: Mifflin-St Jeor BMR -> TDEE (maintenance) -> goal.
// Adjustments follow the standard 7,700 kcal per kg body-weight rule, so a
// 0.5 kg/week change is a ~550 kcal daily deficit or surplus.

export type Sex = "male" | "female";
export type GoalType = "lose" | "maintain" | "gain";
export type Activity = "sedentary" | "light" | "moderate" | "very" | "extra";

export const activityFactors: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

export const activityLabels: Record<Activity, string> = {
  sedentary: "Sedentary — desk job, little exercise",
  light: "Lightly active — exercise 1–3 days/week",
  moderate: "Moderately active — exercise 3–5 days/week",
  very: "Very active — hard training 6–7 days/week",
  extra: "Extra active — physical job + hard training",
};

export const goalLabels: Record<GoalType, string> = {
  lose: "Lose weight",
  maintain: "Maintain weight",
  gain: "Gain weight",
};

export const rates = [0.25, 0.5, 0.75];

export type Profile = {
  sex: Sex;
  age: number;
  height: number;
  weight: number;
  activity: Activity;
  goalType: GoalType;
  rate: number;
  targetWeight: number | null;
};

export type Plan = {
  bmr: number;
  maintenance: number;
  target: number;
  perDay: number; // positive = deficit, negative = surplus
  weeklyChange: number; // kg per week, signed
  weeks: number | null;
  endDate: string | null;
};

export function computePlan(p: Profile): Plan {
  const base = 10 * p.weight + 6.25 * p.height - 5 * p.age;
  const bmr = Math.round(base + (p.sex === "male" ? 5 : -161));
  const maintenance = Math.max(
    900,
    Math.round(bmr * activityFactors[p.activity]),
  );
  const perDay =
    p.goalType === "maintain"
      ? 0
      : Math.round((p.rate * 7700) / 7) * (p.goalType === "lose" ? 1 : -1);
  const floor = p.sex === "female" ? 1200 : 1500;
  const target =
    p.goalType === "lose"
      ? Math.max(floor, maintenance - perDay)
      : maintenance - perDay;
  const weeklyChange =
    p.goalType === "maintain"
      ? 0
      : Number((((maintenance - target) * 7) / 7700).toFixed(2));
  let weeks: number | null = null;
  if (p.goalType !== "maintain" && p.targetWeight && p.rate > 0) {
    const delta = Math.abs(p.targetWeight - p.weight);
    if (delta > 0.01) weeks = Number((delta / p.rate).toFixed(1));
  }
  const endDate = weeks
    ? new Date(Date.now() + weeks * 7 * 86400000).toISOString().slice(0, 10)
    : null;
  return { bmr, maintenance, target, perDay, weeklyChange, weeks, endDate };
}

export function validProfile(p: Partial<Profile>): p is Profile {
  const oneOf = <T extends string>(v: unknown, list: T[]): v is T =>
    typeof v === "string" && (list as string[]).includes(v);
  return (
    oneOf(p.sex, ["male", "female"] as Sex[]) &&
    Number.isInteger(p.age) &&
    (p.age as number) >= 13 &&
    (p.age as number) <= 100 &&
    Number.isInteger(p.height) &&
    (p.height as number) >= 100 &&
    (p.height as number) <= 250 &&
    Number.isInteger(p.weight) &&
    (p.weight as number) >= 25 &&
    (p.weight as number) <= 300 &&
    oneOf(p.activity, Object.keys(activityFactors) as Activity[]) &&
    oneOf(p.goalType, ["lose", "maintain", "gain"] as GoalType[]) &&
    Number.isFinite(p.rate) &&
    rates.includes(p.rate as number) &&
    (p.targetWeight == null ||
      (Number.isInteger(p.targetWeight) &&
        (p.targetWeight as number) >= 25 &&
        (p.targetWeight as number) <= 300))
  );
}
