import {
  pgTable,
  text,
  integer,
  real,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";

export const meals = pgTable(
  "meals",
  {
    id: text().primaryKey(),
    owner: text().notNull(),
    day: text().notNull(),
    time: text().notNull(),
    kind: text().notNull(),
    name: text().notNull(),
    photo: text().notNull(),
    kcal: integer().notNull(),
    protein: integer().notNull(),
    carbs: integer().notNull(),
    fat: integer().notNull(),
  },
  (t) => [index("meals_owner_day_time_idx").on(t.owner, t.day, t.time)],
);

export const goals = pgTable(
  "goals",
  {
    owner: text().notNull(),
    day: text().notNull(),
    maintenance: integer().notNull(),
    target: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.day] })],
);

export const profiles = pgTable("profiles", {
  owner: text().primaryKey(),
  sex: text().notNull(),
  age: integer().notNull(),
  height: integer().notNull(),
  weight: integer().notNull(),
  activity: text().notNull(),
  goalType: text().notNull(),
  rate: real().notNull(),
  targetWeight: integer(),
});
