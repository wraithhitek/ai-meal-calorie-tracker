import { db } from "@/db";
import { profiles, goals } from "@/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { computePlan, validProfile, type Profile } from "@/app/goals";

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

export async function GET() {
  const owner = await user();
  const [row] = await db.select().from(profiles).where(eq(profiles.owner, owner));
  return Response.json(
    { profile: row ?? null, plan: row ? computePlan(row as Profile) : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const owner = await user();
  const body = await req.json();
  const profile = body?.profile;
  const day = body?.day;
  if (!validProfile(profile) || !/^\d{4}-\d\d-\d\d$/.test(day ?? ""))
    return Response.json({ error: "Check the profile fields." }, { status: 400 });
  const row = {
    owner,
    sex: profile.sex,
    age: profile.age,
    height: profile.height,
    weight: profile.weight,
    activity: profile.activity,
    goalType: profile.goalType,
    rate: profile.rate,
    targetWeight: profile.targetWeight ?? null,
  };
  await db
    .insert(profiles)
    .values(row)
    .onConflictDoUpdate({
      target: profiles.owner,
      set: { ...row, targetWeight: row.targetWeight },
    });
  const plan = computePlan(row);
  // The calculated plan becomes today's maintenance and daily goal.
  await db
    .insert(goals)
    .values({ owner, day, maintenance: plan.maintenance, target: plan.target })
    .onConflictDoUpdate({
      target: [goals.owner, goals.day],
      set: { maintenance: plan.maintenance, target: plan.target },
    });
  return Response.json({ profile: row, plan });
}
