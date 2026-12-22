import { mealType } from "@/app/nutrition";

type Nutriments = Record<string, string | number | undefined>;

interface OpenFoodFactsProduct {
  product_name?: string;
  product_name_en?: string;
  generic_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: string | number;
  serving_quantity_unit?: string;
  quantity?: string;
  nutriments?: Nutriments;
}

interface OpenFoodFactsResponse {
  status?: number;
  product?: OpenFoodFactsProduct;
}

function asNum(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function roundMacro(value: number | null, scale = 1): number {
  if (value === null || value < 0) return 0;
  return Math.max(0, Math.min(2000, Math.round(value * scale)));
}

function extractKcal(n: Nutriments, suffix: "serving" | "100g"): number | null {
  const direct = asNum(n[`energy-kcal_${suffix}`]);
  if (direct !== null && direct >= 0) return direct;

  const kj = asNum(n[`energy-kj_${suffix}`]);
  if (kj !== null && kj >= 0) return kj / 4.184;

  const energy = asNum(n[`energy_${suffix}`]);
  const unit = String(n.energy_unit ?? "").toLowerCase();
  if (energy !== null && energy >= 0) {
    if (unit === "kcal") return energy;
    if (unit === "kj" || unit === "") return energy / 4.184;
  }
  return null;
}

function formatProductName(p: OpenFoodFactsProduct, code: string): string {
  const rawName = (p.product_name_en || p.product_name || p.generic_name || "").trim();
  const brand = (p.brands || "").split(",")[0]?.trim() || "";
  let combined = rawName || (brand ? `${brand} packaged food` : `Product ${code}`);
  if (brand && rawName && !rawName.toLowerCase().includes(brand.toLowerCase())) {
    const withBrand = `${brand} ${rawName}`;
    combined = withBrand.length <= 90 ? withBrand : rawName;
  }
  return combined.slice(0, 90);
}

async function lookupBarcode(rawCode: string, time: string) {
  const code = rawCode.replace(/[\s-]+/g, "");
  if (!/^\d{8,14}$/.test(code)) {
    return Response.json(
      { error: "Enter a valid 8–14 digit barcode (EAN-8, EAN-13, UPC-A)." },
      { status: 400 },
    );
  }

  let res: Response;
  try {
    const fields =
      "code,product_name,product_name_en,generic_name,brands,serving_size,serving_quantity,serving_quantity_unit,quantity,nutriments";
    res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`,
      {
        headers: {
          "User-Agent": "NutriLens/1.0 (+https://nutrilens-black-omega.vercel.app)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      },
    );
  } catch {
    return Response.json(
      { error: "Couldn't reach the barcode database right now. Try a photo of the Nutrition Facts label." },
      { status: 502 },
    );
  }

  if (res.status === 404) {
    return Response.json(
      { error: `Barcode ${code} wasn't found. Try snapping a photo of the Nutrition Facts label instead.` },
      { status: 404 },
    );
  }
  if (!res.ok) {
    return Response.json(
      { error: "Barcode lookup failed temporarily. Try snapping the Nutrition Facts label instead." },
      { status: 502 },
    );
  }

  const payload = (await res.json()) as OpenFoodFactsResponse;
  if (payload.status !== 1 || !payload.product) {
    return Response.json(
      { error: `Barcode ${code} wasn't found. Try snapping a photo of the Nutrition Facts label instead.` },
      { status: 404 },
    );
  }

  const product = payload.product;
  const name = formatProductName(product, code);
  const n = product.nutriments ?? {};
  const servingQty = asNum(product.serving_quantity);
  const servingUnit = String(product.serving_quantity_unit ?? "").toLowerCase();
  const canScaleFrom100g =
    servingQty !== null &&
    servingQty > 0 &&
    servingQty <= 2000 &&
    (!servingUnit || servingUnit === "g" || servingUnit === "ml");

  const kcalServingDirect = extractKcal(n, "serving");
  const kcal100g = extractKcal(n, "100g");

  if (kcalServingDirect !== null && kcalServingDirect > 0) {
    const labelSize = product.serving_size?.trim() || (servingQty ? `${servingQty}${servingUnit || "g"}` : "1 serving");
    return Response.json({
      name,
      portion: 1,
      meal: mealType(name, time),
      kcal: Math.max(1, Math.min(20000, Math.round(kcalServingDirect))),
      protein: roundMacro(asNum(n.proteins_serving)),
      carbs: roundMacro(asNum(n.carbohydrates_serving)),
      fat: roundMacro(asNum(n.fat_serving)),
      notes: `Barcode ${code} · 1 serving (${labelSize})`.slice(0, 160),
      basis: "serving",
      servingSize: labelSize,
      barcode: code,
      source: "barcode",
    });
  }

  if (kcal100g !== null && kcal100g > 0 && canScaleFrom100g && servingQty !== null) {
    const factor = servingQty / 100;
    const labelSize = product.serving_size?.trim() || `${servingQty}${servingUnit || "g"}`;
    return Response.json({
      name,
      portion: 1,
      meal: mealType(name, time),
      kcal: Math.max(1, Math.min(20000, Math.round(kcal100g * factor))),
      protein: roundMacro(asNum(n.proteins_100g), factor),
      carbs: roundMacro(asNum(n.carbohydrates_100g), factor),
      fat: roundMacro(asNum(n.fat_100g), factor),
      notes: `Barcode ${code} · 1 serving (${labelSize})`.slice(0, 160),
      basis: "serving",
      servingSize: labelSize,
      barcode: code,
      source: "barcode",
    });
  }

  if (kcal100g !== null && kcal100g > 0) {
    return Response.json({
      name,
      portion: 1,
      meal: mealType(name, time),
      kcal: Math.max(1, Math.min(20000, Math.round(kcal100g))),
      protein: roundMacro(asNum(n.proteins_100g)),
      carbs: roundMacro(asNum(n.carbohydrates_100g)),
      fat: roundMacro(asNum(n.fat_100g)),
      notes: `Barcode ${code} · Per 100g (adjust Servings for actual weight)`.slice(0, 160),
      basis: "100g",
      servingSize: "100g",
      barcode: code,
      source: "barcode",
    });
  }

  const kcalFallback = asNum(n["energy-kcal"]) ?? asNum(n["energy-kcal_value"]);
  if (kcalFallback !== null && kcalFallback > 0) {
    return Response.json({
      name,
      portion: 1,
      meal: mealType(name, time),
      kcal: Math.max(1, Math.min(20000, Math.round(kcalFallback))),
      protein: roundMacro(asNum(n.proteins)),
      carbs: roundMacro(asNum(n.carbohydrates)),
      fat: roundMacro(asNum(n.fat)),
      notes: `Barcode ${code} · Standard database serving`.slice(0, 160),
      basis: "100g",
      servingSize: product.serving_size?.trim() || "100g",
      barcode: code,
      source: "barcode",
    });
  }

  return Response.json(
    {
      error: `Found "${name}", but its nutrition panel isn't in Open Food Facts yet. Snap a photo of the Nutrition Facts label instead.`,
    },
    { status: 422 },
  );
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code") ?? "";
  const time = (url.searchParams.get("time") ?? "12:00").slice(0, 5);
  return lookupBarcode(code, time);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { code?: string; time?: string };
    return lookupBarcode(
      typeof body?.code === "string" ? body.code : "",
      typeof body?.time === "string" ? body.time.slice(0, 5) : "12:00",
    );
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
}
