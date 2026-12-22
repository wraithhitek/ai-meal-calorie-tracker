import { estimateNutrition, mealType, normalizeName } from "@/app/nutrition";

const estimate = (name: string, portion: number, time: string) => {
  const [kcal, protein, carbs, fat] = estimateNutrition(name, portion);
  return {
    name: name.slice(0, 90),
    portion,
    meal: mealType(name, time),
    kcal,
    protein,
    carbs,
    fat,
    confidence: normalizeName(name) ? "estimated" : "manual",
  };
};

export async function POST(req: Request) {
  const { name, portion = 1, time = "12:00" } = await req.json();
  if (typeof name !== "string" || !name.trim())
    return Response.json({ error: "Add the dish name or ingredients." }, { status: 400 });
  const portionValue = Number(portion);
  if (!Number.isFinite(portionValue) || portionValue < 0.1 || portionValue > 10)
    return Response.json({ error: "Invalid portion size." }, { status: 400 });
  return Response.json(estimate(name.trim(), portionValue, time));
}
