import { sql } from "drizzle-orm";
import {
  index,
  uniqueIndex,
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

export const topics = sqliteTable(
  "topics",
  {
    id: text("id").primaryKey(),
    author: text("author").notNull(),
    byline: text("byline").notNull(),
    kind: text("kind").notNull(),
    product: text("product").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    stars: integer("stars"),
    stage: text("stage").notNull().default("open"),
    created: integer("created").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [
    index("topics_newest").on(t.created),
    index("topics_by_user").on(t.author, t.created),
    uniqueIndex("one_review")
      .on(t.author, t.product)
      .where(sql`stars IS NOT NULL`),
  ],
);

export const replies = sqliteTable(
  "replies",
  {
    id: text("id").primaryKey(),
    topic: text("topic")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    author: text("author").notNull(),
    byline: text("byline").notNull(),
    body: text("body").notNull(),
    created: integer("created").notNull(),
  },
  (t) => [
    index("replies_by_topic").on(t.topic, t.created),
    index("replies_by_user").on(t.author, t.created),
  ],
);

export const votes = sqliteTable(
  "votes",
  {
    topic: text("topic")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    author: text("author").notNull(),
  },
  (t) => [primaryKey({ columns: [t.topic, t.author] })],
);

export const reports = sqliteTable(
  "reports",
  {
    topic: text("topic")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    author: text("author").notNull(),
  },
  (t) => [primaryKey({ columns: [t.topic, t.author] })],
);

export const betaInvites = sqliteTable("beta_invites", {
  id: text("id").primaryKey(),
  digest: text("digest").notNull().unique(),
  label: text("label").notNull(),
  slots: integer("slots").notNull(),
  issued: integer("issued").notNull(),
  expires: integer("expires").notNull(),
  revoked: integer("revoked"),
});

export const betaPasses = sqliteTable(
  "beta_passes",
  {
    digest: text("digest").primaryKey(),
    invite: text("invite")
      .notNull()
      .references(() => betaInvites.id),
    user: text("user_id").notNull().unique(),
    created: integer("created").notNull(),
  },
  (t) => [index("beta_passes_by_invite").on(t.invite)],
);

export const sourceHealth = sqliteTable("source_health", {
  id: text("id").primaryKey(),
  attempted: integer("attempted").notNull(),
  succeeded: integer("succeeded").notNull(),
  failures: integer("failures").notNull(),
});

export const boardHistory = sqliteTable(
  "board_history",
  {
    source: text("source").notNull(),
    day: text("day").notNull(),
    updated: integer("updated").notNull(),
    positions: text("positions").notNull(),
  },
  (t) => [primaryKey({ columns: [t.source, t.day] })],
);

export const checkWindows = sqliteTable("check_windows", {
  part: text("part").primaryKey(),
  started: integer("started").notNull(),
});

export const linkedSeats = sqliteTable("linked_seats", {
  account: text("account").primaryKey(),
  member: text("member").notNull().unique().references(() => betaPasses.user, { onDelete: "cascade" }),
});
