// Every table, enum and constraint. Functions, triggers and views live in the
// custom migrations under drizzle/ (see 0001_rules.sql); the views are declared
// here with `.existing()` so queries can read them.
//
// Constraint names follow Postgres's own defaults (`<table>_<column>_fkey`,
// `_key`, `_check`): the domain modules recognise some refusals by name.

import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  pgView,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const COLORS = sql.raw(
  "('slate', 'red', 'orange', 'amber', 'yellow', 'green', 'teal', 'cyan', 'blue', 'violet', 'purple', 'pink')",
);
const ICONS = sql.raw(
  "('tag', 'house', 'zap', 'heart-pulse', 'graduation-cap', 'repeat', 'shield', 'landmark', 'credit-card', 'shopping-cart', 'utensils', 'car', 'bus', 'fuel', 'plane', 'pill', 'party-popper', 'gamepad-2', 'film', 'music', 'coffee', 'wrench', 'wifi', 'smartphone', 'shirt', 'scissors', 'dumbbell', 'book-open', 'baby', 'paw-print', 'gift', 'sprout', 'briefcase', 'piggy-bank', 'ellipsis')",
);

const createdAt = () => timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull().defaultNow();
/** Centavos. Read as a JS number: amounts stay far below 2^53. */
const centavos = (name: string) => bigint(name, { mode: "number" });

// Auth (Better Auth) ----------------------------------------------------------
// The tables Better Auth's Drizzle adapter reads, keyed by its field names.
// Ids are uuids the database generates (`generateId: "uuid"`), so every column
// that refers to a Partner stays a uuid.

const authTimestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const user = pgTable("user", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique("user_email_key"),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  ...authTimestamps,
});

export const session = pgTable(
  "session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique("session_token_key"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id").notNull(),
    ...authTimestamps,
  },
  (t) => [
    foreignKey({ name: "session_user_id_fkey", columns: [t.userId], foreignColumns: [user.id] }).onDelete(
      "cascade",
    ),
    index("session_user_id_idx").on(t.userId),
  ],
);

export const account = pgTable(
  "account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...authTimestamps,
  },
  (t) => [
    foreignKey({ name: "account_user_id_fkey", columns: [t.userId], foreignColumns: [user.id] }).onDelete(
      "cascade",
    ),
    index("account_user_id_idx").on(t.userId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...authTimestamps,
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/**
 * Failed sign-ins by client IP, for the throttle in src/lib/auth/throttle.ts.
 * Better Auth's own limiter only covers its HTTP handler, which isn't mounted.
 */
export const signInAttempts = pgTable(
  "sign_in_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ip: text("ip").notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sign_in_attempts_ip_idx").on(t.ip, t.attemptedAt)],
);

// Partners -------------------------------------------------------------------

/** The two Partners: every account is one. */
export const partners = pgTable(
  "partners",
  {
    userId: uuid("user_id").primaryKey(),
    displayName: text("display_name").notNull(),
    createdAt: createdAt(),
    // Each Partner has one of two fixed colours, never the other's. The keys
    // match the `--avatar-*` tokens in src/app/globals.css. A Partner added
    // without one gets the colour not yet taken (trigger).
    avatarColor: text("avatar_color")
      .notNull()
      .unique("partners_avatar_color_key")
      .$type<"teal" | "amber">(),
  },
  (t) => [
    foreignKey({ name: "partners_user_id_fkey", columns: [t.userId], foreignColumns: [user.id] }).onDelete(
      "cascade",
    ),
    check("partners_display_name_check", sql`btrim(${t.displayName}) <> ''`),
    check("partners_avatar_color_check", sql`${t.avatarColor} in ('teal', 'amber')`),
  ],
);

// Categories -----------------------------------------------------------------

export const categoryKind = pgEnum("category_kind", ["fixed", "variable"]);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    kind: categoryKind("kind").notNull(),
    // The one Category Card bills are recorded under (ADR-0002).
    isCardBill: boolean("is_card_bill").notNull().default(false),
    // Categories are archived, never deleted, so their history stays intact.
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "string" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    // The same keys are listed in src/lib/categories/appearance.ts.
    color: text("color").notNull().default("slate"),
    icon: text("icon").notNull().default("tag"),
  },
  (t) => [
    check("categories_name_check", sql`${t.name} <> ''`),
    check("categories_color_check", sql`${t.color} in ${COLORS}`),
    check("categories_icon_check", sql`${t.icon} in ${ICONS}`),
    // Active names are unique, ignoring case. Names are stored trimmed.
    uniqueIndex("categories_active_name_key")
      .on(sql`lower(${t.name})`)
      .where(sql`archived_at is null`),
    // At most one Card bill Category.
    uniqueIndex("categories_one_card_bill_key").on(t.isCardBill).where(sql`is_card_bill`),
  ],
);

// Opening balance ------------------------------------------------------------

/** What the shared account held when the couple started. One row at most. */
export const openingBalance = pgTable(
  "opening_balance",
  {
    id: boolean("id").primaryKey().default(true),
    amount: centavos("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [check("opening_balance_id_check", sql`${t.id}`)],
);

// Reserves -------------------------------------------------------------------

export const reserves = pgTable(
  "reserves",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    // The same keys as `categories`.
    color: text("color").notNull().default("slate"),
    icon: text("icon").notNull().default("piggy-bank"),
    // Centavos held before the app tracked the Reserve, counted as held since
    // the Opening balance date. Not a Contribution.
    startingBalance: centavos("starting_balance").notNull().default(0),
    // Reserves are archived once empty, never deleted.
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "string" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("reserves_name_check", sql`${t.name} <> ''`),
    check("reserves_color_check", sql`${t.color} in ${COLORS}`),
    check("reserves_icon_check", sql`${t.icon} in ${ICONS}`),
    check("reserves_starting_balance_check", sql`${t.startingBalance} >= 0`),
    uniqueIndex("reserves_active_name_key")
      .on(sql`lower(${t.name})`)
      .where(sql`archived_at is null`),
  ],
);

// The Plan -------------------------------------------------------------------

export const plannedItemKind = pgEnum("planned_item_kind", ["income", "bill", "contribution"]);

export const plannedItems = pgTable(
  "planned_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // First day of the month the Period is named after, as on `transactions`.
    period: date("period", { mode: "string" }).notNull(),
    kind: plannedItemKind("kind").notNull(),
    // A contribution has none: it is shown under its Reserve's name.
    name: text("name"),
    // Centavos. Always positive, whatever the kind.
    amount: centavos("amount").notNull(),
    // The Due date of a bill, or the Expected date of an income or contribution.
    date: date("date", { mode: "string" }).notNull(),
    earnerId: uuid("earner_id"),
    categoryId: uuid("category_id"),
    reserveId: uuid("reserve_id"),
    // The item in the previous Period this one was copied from. Unique, so an
    // item is copied once while its copy exists.
    copiedFrom: uuid("copied_from").unique("planned_items_copied_from_key"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      name: "planned_items_earner_id_fkey",
      columns: [t.earnerId],
      foreignColumns: [partners.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "planned_items_category_id_fkey",
      columns: [t.categoryId],
      foreignColumns: [categories.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "planned_items_reserve_id_fkey",
      columns: [t.reserveId],
      foreignColumns: [reserves.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "planned_items_copied_from_fkey",
      columns: [t.copiedFrom],
      foreignColumns: [t.id],
    }).onDelete("set null"),
    check("planned_items_period_check", sql`extract(day from ${t.period}) = 1`),
    check("planned_items_name_check", sql`${t.name} is null or btrim(${t.name}) <> ''`),
    check("planned_items_amount_check", sql`${t.amount} > 0`),
    check(
      "planned_items_income_shape",
      sql`${t.kind} <> 'income' or (${t.name} is not null and ${t.earnerId} is not null and ${t.categoryId} is null and ${t.reserveId} is null)`,
    ),
    check(
      "planned_items_bill_shape",
      sql`${t.kind} <> 'bill' or (${t.name} is not null and ${t.categoryId} is not null and ${t.earnerId} is null and ${t.reserveId} is null)`,
    ),
    check(
      "planned_items_contribution_shape",
      sql`${t.kind} <> 'contribution' or (${t.reserveId} is not null and ${t.name} is null and ${t.earnerId} is null and ${t.categoryId} is null)`,
    ),
    index("planned_items_period_idx").on(t.period, t.date),
    // One Planned contribution per Reserve in a Plan.
    uniqueIndex("planned_items_one_contribution_per_reserve")
      .on(t.period, t.reserveId)
      .where(sql`kind = 'contribution'`),
  ],
);

/**
 * A Budget: the amount a Plan sets for day-to-day spending in one Variable
 * Category. Not a Planned item: it has no name, date or link, and what it has
 * spent is worked out on read.
 */
export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // First day of the month the Period is named after, as on `planned_items`.
    period: date("period", { mode: "string" }).notNull(),
    categoryId: uuid("category_id").notNull(),
    // Centavos. Always positive.
    amount: centavos("amount").notNull(),
    // The Budget in the previous Period this one was copied from. Unique, so a
    // Budget is copied once while its copy exists.
    copiedFrom: uuid("copied_from").unique("budgets_copied_from_key"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      name: "budgets_category_id_fkey",
      columns: [t.categoryId],
      foreignColumns: [categories.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "budgets_copied_from_fkey",
      columns: [t.copiedFrom],
      foreignColumns: [t.id],
    }).onDelete("set null"),
    check("budgets_period_check", sql`extract(day from ${t.period}) = 1`),
    check("budgets_amount_check", sql`${t.amount} > 0`),
    // One Budget per Category in a Plan.
    uniqueIndex("budgets_one_per_category").on(t.period, t.categoryId),
  ],
);

// Transactions ---------------------------------------------------------------

export const transactionKind = pgEnum("transaction_kind", [
  "income",
  "expense",
  "contribution",
  "withdrawal",
]);

/**
 * Placeholder for "no Spender sent": the trigger replaces it with the default
 * Spender. Null already means the couple.
 */
export const DEFAULT_SPENDER = "00000000-0000-0000-0000-000000000000";

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: transactionKind("kind").notNull(),
    // Centavos. Refunds are negative Expenses (ADR 0004).
    amount: centavos("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    // First day of the month the Period is named after. Filled in from `date`
    // by the guard trigger when null.
    period: date("period", { mode: "string" }).notNull(),
    description: text("description"),
    categoryId: uuid("category_id"),
    earnerId: uuid("earner_id"),
    // The Recorder. The guard trigger sets it to the acting Partner.
    createdBy: uuid("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    // The Partner an Expense is attributed to; null on an Expense means the
    // couple ("Casal"). Read it through `spenderOf` in src/lib/transactions.
    spenderId: uuid("spender_id").default(DEFAULT_SPENDER),
    reserveId: uuid("reserve_id"),
    // Unique, so the link is one-to-one. Deleting the Transaction ends the link
    // with it; deleting the item keeps the Transaction.
    plannedItemId: uuid("planned_item_id").unique("transactions_planned_item_id_key"),
  },
  (t) => [
    foreignKey({
      name: "transactions_category_id_fkey",
      columns: [t.categoryId],
      foreignColumns: [categories.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_earner_id_fkey",
      columns: [t.earnerId],
      foreignColumns: [partners.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_created_by_fkey",
      columns: [t.createdBy],
      foreignColumns: [partners.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_spender_id_fkey",
      columns: [t.spenderId],
      foreignColumns: [partners.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_reserve_id_fkey",
      columns: [t.reserveId],
      foreignColumns: [reserves.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_planned_item_id_fkey",
      columns: [t.plannedItemId],
      foreignColumns: [plannedItems.id],
    }).onDelete("set null"),
    check("transactions_period_check", sql`extract(day from ${t.period}) = 1`),
    check(
      "transactions_description_check",
      sql`${t.description} is null or btrim(${t.description}) <> ''`,
    ),
    check(
      "transactions_income_shape",
      sql`${t.kind} <> 'income' or (${t.earnerId} is not null and ${t.categoryId} is null and ${t.amount} > 0)`,
    ),
    check(
      "transactions_expense_shape",
      sql`${t.kind} <> 'expense' or (${t.categoryId} is not null and ${t.earnerId} is null and ${t.amount} <> 0)`,
    ),
    check("transactions_spender_only_on_expense", sql`${t.kind} = 'expense' or ${t.spenderId} is null`),
    check(
      "transactions_reserve_shape",
      sql`${t.kind} not in ('contribution', 'withdrawal') or (${t.reserveId} is not null and ${t.amount} > 0 and ${t.categoryId} is null and ${t.earnerId} is null and ${t.spenderId} is null)`,
    ),
    check(
      "transactions_reserve_only_on_moves",
      sql`${t.kind} in ('contribution', 'withdrawal') or ${t.reserveId} is null`,
    ),
    index("transactions_period_idx").on(t.period, t.date.desc()),
    index("transactions_category_idx").on(t.categoryId),
    index("transactions_reserve_idx").on(t.reserveId),
  ],
);

// Balance adjustments --------------------------------------------------------

/**
 * A dated correction for yields or losses. No Period, by design: it touches
 * neither the shared account nor any Leftover.
 */
export const balanceAdjustments = pgTable(
  "balance_adjustments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reserveId: uuid("reserve_id").notNull(),
    // Centavos: positive for a yield, negative for a loss.
    amount: centavos("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    // The Recorder. The guard trigger sets it to the acting Partner.
    createdBy: uuid("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      name: "balance_adjustments_reserve_id_fkey",
      columns: [t.reserveId],
      foreignColumns: [reserves.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "balance_adjustments_created_by_fkey",
      columns: [t.createdBy],
      foreignColumns: [partners.userId],
    }).onDelete("restrict"),
    check("balance_adjustments_amount_check", sql`${t.amount} <> 0`),
    index("balance_adjustments_reserve_idx").on(t.reserveId),
  ],
);

// Views (created in drizzle/0001_rules.sql) ----------------------------------

export const periodTotals = pgView("period_totals", {
  period: date("period", { mode: "string" }).notNull(),
  income: centavos("income").notNull(),
  expenses: centavos("expenses").notNull(),
  leftover: centavos("leftover").notNull(),
  reserves: centavos("reserves").notNull(),
}).existing();

export const expectedBalance = pgView("expected_balance", {
  amount: centavos("amount").notNull(),
}).existing();

export const categoryUse = pgView("category_use", {
  categoryId: uuid("category_id").notNull(),
  uses: integer("uses").notNull(),
}).existing();

export const categorySpending = pgView("category_spending", {
  period: date("period", { mode: "string" }).notNull(),
  categoryId: uuid("category_id").notNull(),
  amount: centavos("amount").notNull(),
}).existing();

export const descriptionSuggestions = pgView("description_suggestions", {
  description: text("description").notNull(),
  categoryId: uuid("category_id").notNull(),
  lastUsed: date("last_used", { mode: "string" }).notNull(),
}).existing();

export const reserveBalances = pgView("reserve_balances", {
  reserveId: uuid("reserve_id").notNull(),
  balance: centavos("balance").notNull(),
}).existing();
