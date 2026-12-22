import { db } from "@/db";
import { meals, goals } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
async function user() {
  const jar = await cookies();
  let id = jar.get("diary")?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = crypto.randomUUID();
    jar.set("diary", id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 31536000,
      path: "/",
    });
  }
  return id;
}
async function load(owner: string) {
  return Response.json(
    {
      meals: await db
        .select()
        .from(meals)
        .where(eq(meals.owner, owner))
        .orderBy(desc(meals.day), meals.time),
      goals: await db
        .select()
        .from(goals)
        .where(eq(goals.owner, owner))
        .orderBy(desc(goals.day)),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function GET() {
  return load(await user());
}
export async function POST(req: Request) {
  const owner = await user(),
    b = await req.json();
  const bad = () => new Response("Invalid entry", { status: 400 });
  const valid = (x: number, min = 0) =>
    Number.isInteger(x) && x >= min && x <= 20000;
  if (b.action === "delete") {
    await db
      .delete(meals)
      .where(and(eq(meals.owner, owner), eq(meals.id, b.id)));
    return load(owner);
  }
  const {
    day,
    maintenance,
    target,
    time,
    name,
    photo,
    kind,
    kcal,
    protein,
    carbs,
    fat,
  } = b;
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return bad();
  if (b.action === "goal") {
    if (!valid(maintenance, 1) || !valid(target, 1)) return bad();
    await db
      .insert(goals)
      .values({ owner, day, maintenance, target })
      .onConflictDoUpdate({
        target: [goals.owner, goals.day],
        set: { maintenance, target },
      });
  } else {
    if (
      !valid(kcal, 1) ||
      ![protein, carbs, fat].every((v) => valid(v)) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !["Breakfast", "Lunch", "Dinner", "Snack"].includes(kind) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 90 ||
      typeof photo !== "string" ||
      photo.length > 1900000 ||
      (photo && !photo.startsWith("data:image/jpeg;base64,"))
    )
      return bad();
    const entry = { day, time, name, photo, kind, kcal, protein, carbs, fat };
    if (b.id)
      await db
        .update(meals)
        .set(entry)
        .where(and(eq(meals.owner, owner), eq(meals.id, b.id)));
    else
      await db
        .insert(meals)
        .values({ ...entry, owner, id: crypto.randomUUID() });
  }
  return load(owner);
}
