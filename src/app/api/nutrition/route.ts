import { estimateNutritionDetailed, mealType, normalizeName } from "@/app/nutrition";
import { estimateMealFromText } from "@/lib/ai-nutrition";

export async function POST(req: Request) {
  const {
    name,
    portion = 1,
    time = "12:00",
    preferAiTitle = false,
  } = await req.json();
  if (typeof name !== "string" || !name.trim())
    return Response.json({ error: "Add the dish name or ingredients." }, { status: 400 });
  const portionValue = Number(portion);
  if (!Number.isFinite(portionValue) || portionValue < 0.1 || portionValue > 10)
    return Response.json({ error: "Invalid portion size." }, { status: 400 });

  const trimmed = name.trim().slice(0, 300);
  const ai = await estimateMealFromText(trimmed, time);
  if (ai) {
    return Response.json({
      name: preferAiTitle ? ai.name : trimmed.slice(0, 90),
      portion: portionValue,
      meal: ai.meal,
      kcal: Math.max(1, Math.min(20000, Math.round(ai.kcal * portionValue))),
      protein: Math.max(0, Math.min(1000, Math.round(ai.protein * portionValue))),
      carbs: Math.max(0, Math.min(2000, Math.round(ai.carbs * portionValue))),
      fat: Math.max(0, Math.min(1000, Math.round(ai.fat * portionValue))),
      notes: ai.notes,
      confidence: "ai",
      source: "ai",
    });
  }

  const local = estimateNutritionDetailed(trimmed, portionValue);
  return Response.json({
    name: trimmed.slice(0, 90),
    portion: portionValue,
    meal: mealType(trimmed, time),
    kcal: local.kcal,
    protein: local.protein,
    carbs: local.carbs,
    fat: local.fat,
    notes: local.notes,
    confidence: normalizeName(trimmed) && local.kcal > 0 ? "estimated" : "manual",
    source: "local",
  });
}
