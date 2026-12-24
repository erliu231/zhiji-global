import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";

export const sources = sqliteTable("source_cache", {
  id: text("id").primaryKey(),
  checked: integer("checked").notNull(),
  payload: text("payload").notNull(),
});

export const marks = sqliteTable(
  "marks",
  {
    user: text("user_id").notNull(),
    kind: text("kind").notNull(),
    key: text("item").notNull(),
  },
  (t) => [primaryKey({ columns: [t.user, t.kind, t.key] })],
);

export const morningBriefs = sqliteTable("morning_briefs", {
  date: text("date").primaryKey(),
  lead: text("lead").notNull(),
  items: text("items").notNull(),
  updated: integer("updated").notNull(),
});
