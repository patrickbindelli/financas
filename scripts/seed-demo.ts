// Local development only. Never run against production.
//
//   pnpm db:seed:demo           # fills an empty ledger
//   pnpm db:seed:demo --reset   # wipes the ledger first, then fills it
//
// Simulated finances for Ana and Bruno (run `pnpm db:seed` first): an Opening
// balance at the start of the Period two before the Current one, so two full
// past Periods plus the Current Period up to today, with salaries, bills, a
// Card bill, day-to-day Expenses, a refund, Reserves with Contributions, a
// Withdrawal and yields, and a Plan with Budgets for every Period from the
// first through the next one. In the Current Period, bills due from today on
// stay pending and Condomínio is Late, so the Plan and Cash windows have
// something to show. Dates follow today, so running it again later gives a
// fresh two months. Amounts come from a fixed random seed.
//
// `--reset` truncates Budgets, Planned items, Balance adjustments,
// Transactions, Reserves and the Opening balance. Accounts and Categories stay.

import { inArray, sql } from "drizzle-orm";

import * as schema from "../src/db/schema";
import {
  type CalendarDate,
  dayBefore,
  lastDayOf,
  type Period,
  periodOf,
  shiftPeriod,
  today as todayInSaoPaulo,
} from "../src/lib/dates/dates";

import { openDatabase } from "./db";

const ANA = "00000000-0000-4000-8000-00000000000a";
const BRUNO = "00000000-0000-4000-8000-00000000000b";

/** R$ to centavos. */
const brl = (reais: number) => Math.round(reais * 100);

// A small seeded PRNG (mulberry32), so every run draws the same amounts.
let state = 20261211;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (min: number, max: number) => min + random() * (max - min);
const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)];
/** An amount in centavos between two R$ values, to the centavo. */
const amountBetween = (min: number, max: number) => brl(Math.round(between(min, max) * 100) / 100);

const TODAY = todayInSaoPaulo();
const CURRENT = periodOf(TODAY);
const FIRST = shiftPeriod(CURRENT, -2);
/** Every Period with a Plan: the two past ones, the Current one and the next. */
const PERIODS = [FIRST, shiftPeriod(CURRENT, -1), CURRENT, shiftPeriod(CURRENT, 1)];

/** A Period's first day: the last day of the month before the one it's named after. */
const firstDayOf = (period: Period) => dayBefore(period);

/** Day `day` of the month a Period is named after; 0 is the Period's first day. */
function dayIn(period: Period, day: number): CalendarDate {
  if (day === 0) return firstDayOf(period);
  return `${period.slice(0, 8)}${String(day).padStart(2, "0")}`;
}

/** Every day of a Period, from its first to its last. */
function daysOf(period: Period): CalendarDate[] {
  const days: CalendarDate[] = [];
  const last = lastDayOf(period);
  for (let d = firstDayOf(period); d <= last; ) {
    days.push(d);
    const [y, m, day] = d.split("-").map(Number);
    d = new Date(Date.UTC(y, m - 1, day + 1)).toISOString().slice(0, 10);
  }
  return days;
}

// The Plan's template --------------------------------------------------------

type Template =
  | { key: string; kind: "income"; name: string; earner: string; day: number; amount: number }
  | {
      key: string;
      kind: "bill";
      name: string;
      category: string;
      day: number;
      amount: number;
      /** What the paid bill comes to, when it varies from the plan. */
      actual?: () => number;
      /** Left unpaid in the Current Period, to show a Late bill. */
      lateNow?: boolean;
    }
  | { key: string; kind: "contribution"; reserve: string; day: number; amount: number };

const PLAN: Template[] = [
  { key: "sal-ana", kind: "income", name: "Salário Ana", earner: ANA, day: 0, amount: brl(8900) },
  { key: "sal-bruno", kind: "income", name: "Salário Bruno", earner: BRUNO, day: 5, amount: brl(6800) },
  { key: "aluguel", kind: "bill", name: "Aluguel", category: "Moradia", day: 5, amount: brl(2800) },
  {
    key: "condominio",
    kind: "bill",
    name: "Condomínio",
    category: "Moradia",
    day: 10,
    amount: brl(650),
    lateNow: true,
  },
  {
    key: "cartao",
    kind: "bill",
    name: "Fatura do cartão",
    category: "Cartão de crédito",
    day: 7,
    amount: brl(3000),
    actual: () => amountBetween(2650, 3400),
  },
  { key: "saude", kind: "bill", name: "Plano de saúde", category: "Saúde", day: 8, amount: brl(980) },
  { key: "ingles", kind: "bill", name: "Curso de inglês", category: "Educação", day: 10, amount: brl(420) },
  {
    key: "luz",
    kind: "bill",
    name: "Conta de luz",
    category: "Contas da casa",
    day: 12,
    amount: brl(230),
    actual: () => amountBetween(195, 275),
  },
  { key: "internet", kind: "bill", name: "Internet", category: "Contas da casa", day: 15, amount: brl(119.9) },
  {
    key: "streaming",
    kind: "bill",
    name: "Streaming",
    category: "Assinaturas",
    day: 18,
    amount: brl(55.9),
  },
  { key: "seguro", kind: "bill", name: "Seguro do carro", category: "Seguros", day: 20, amount: brl(310) },
  { key: "emergencia", kind: "contribution", reserve: "Reserva de emergência", day: 6, amount: brl(1000) },
  { key: "viagem", kind: "contribution", reserve: "Viagem", day: 6, amount: brl(600) },
];

const BUDGETS: Record<string, number> = {
  Mercado: brl(2200),
  "Alimentação fora": brl(600),
  Transporte: brl(500),
  Farmácia: brl(200),
  Lazer: brl(400),
  "Casa e manutenção": brl(300),
  Outros: brl(200),
};

const RESERVES = [
  { name: "Reserva de emergência", color: "blue", icon: "shield", startingBalance: brl(25000) },
  { name: "Caixinha", color: "green", icon: "piggy-bank", startingBalance: brl(1200) },
  { name: "Viagem", color: "cyan", icon: "plane", startingBalance: 0 },
] as const;

// Day-to-day spending ---------------------------------------------------------

type Spend = { category: string; times: number; min: number; max: number; descriptions: string[] };

const SPENDING: Spend[] = [
  { category: "Alimentação fora", times: 6, min: 28, max: 190, descriptions: ["iFood", "Padaria", "Almoço no trabalho", "Pizzaria", "Restaurante japonês"] },
  { category: "Transporte", times: 7, min: 18, max: 260, descriptions: ["Uber", "Combustível", "Estacionamento", "99"] },
  { category: "Farmácia", times: 2, min: 25, max: 120, descriptions: ["Drogasil", "Farmácia São João"] },
  { category: "Lazer", times: 3, min: 40, max: 220, descriptions: ["Cinema", "Show", "Passeio no parque", "Livraria"] },
  { category: "Casa e manutenção", times: 1, min: 60, max: 280, descriptions: ["Leroy Merlin", "Conserto da torneira", "Produtos de limpeza"] },
  { category: "Outros", times: 1, min: 30, max: 150, descriptions: ["Presente de aniversário", "Correios", "Papelaria"] },
];

// Seeding -------------------------------------------------------------------

type Db = ReturnType<typeof openDatabase>["db"];
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type NewTransaction = typeof schema.transactions.$inferInsert;

async function seed(tx: Tx) {
  // Past Periods' Plans and the links to them are history the app built while
  // they were current. Plan writes there need the escape hatch the tests use,
  // and links need the link trigger off until the end of `seed`. A rollback
  // turns it back on too, since DDL is transactional. Every other rule still
  // applies.
  await tx.execute(sql`select set_config('app.skip_plan_window', 'on', true)`);
  await tx.execute(sql`alter table public.transactions disable trigger transactions_plan_link`);

  const categoryRows = await tx
    .select({ id: schema.categories.id, name: schema.categories.name })
    .from(schema.categories);
  const category = (name: string) => {
    const row = categoryRows.find((c) => c.name === name);
    if (!row) throw new Error(`No Category named ${name}: were the default Categories renamed?`);
    return row.id;
  };

  await tx.insert(schema.openingBalance).values({ amount: brl(8400), date: firstDayOf(FIRST) });

  const reserveRows = await tx
    .insert(schema.reserves)
    .values(RESERVES.map((r) => ({ ...r })))
    .returning({ id: schema.reserves.id, name: schema.reserves.name });
  const reserve = (name: string) => reserveRows.find((r) => r.name === name)!.id;

  const transactions: NewTransaction[] = [];
  const recorder = () => (random() < 0.55 ? ANA : BRUNO);

  // The Plan, each Period's items copied from the one before.
  let previousItems = new Map<string, string>();
  let previousBudgets = new Map<string, string>();
  for (const period of PERIODS) {
    const items = new Map<string, string>();
    for (const item of PLAN) {
      const date = dayIn(period, item.day);
      const [row] = await tx
        .insert(schema.plannedItems)
        .values({
          period,
          kind: item.kind,
          name: item.kind === "contribution" ? null : item.name,
          amount: item.amount,
          date,
          earnerId: item.kind === "income" ? item.earner : null,
          categoryId: item.kind === "bill" ? category(item.category) : null,
          reserveId: item.kind === "contribution" ? reserve(item.reserve) : null,
          copiedFrom: previousItems.get(item.key) ?? null,
        })
        .returning({ id: schema.plannedItems.id });
      items.set(item.key, row.id);

      // Fulfilled on its date, except from today on and the Late bill this Period.
      if (date >= TODAY) continue;
      if (item.kind === "bill" && item.lateNow && period === CURRENT) continue;

      const base = { date, period, plannedItemId: row.id, createdBy: recorder() };
      if (item.kind === "income") {
        transactions.push({ ...base, kind: "income", amount: item.amount, earnerId: item.earner, spenderId: null, description: item.name, createdBy: item.earner });
      } else if (item.kind === "bill") {
        transactions.push({ ...base, kind: "expense", amount: item.actual?.() ?? item.amount, categoryId: category(item.category), spenderId: null, description: item.name });
      } else {
        transactions.push({ ...base, kind: "contribution", amount: item.amount, reserveId: reserve(item.reserve), spenderId: null });
      }
    }
    previousItems = items;

    const budgets = new Map<string, string>();
    for (const [name, amount] of Object.entries(BUDGETS)) {
      const [row] = await tx
        .insert(schema.budgets)
        .values({ period, categoryId: category(name), amount, copiedFrom: previousBudgets.get(name) ?? null })
        .returning({ id: schema.budgets.id });
      budgets.set(name, row.id);
    }
    previousBudgets = budgets;
  }

  // Day-to-day Expenses in each Period up to today, attributed to whoever
  // recorded them, groceries sometimes to the couple.
  for (const period of PERIODS.slice(0, 3)) {
    const days = daysOf(period).filter((d) => d <= TODAY);
    if (days.length === 0) continue;
    const share = days.length / daysOf(period).length;

    for (const day of [2, 9, 16, 23].map((d) => dayIn(period, d))) {
      if (day > TODAY) continue;
      const who = recorder();
      transactions.push({
        kind: "expense",
        amount: amountBetween(320, 640),
        date: day,
        period,
        categoryId: category("Mercado"),
        description: pick(["Supermercado", "Feira", "Atacadão", "Hortifruti"]),
        createdBy: who,
        spenderId: random() < 0.6 ? null : who,
      });
    }

    for (const spend of SPENDING) {
      const times = Math.max(spend.times > 1 ? 1 : 0, Math.round(spend.times * share));
      for (let i = 0; i < times; i++) {
        const who = recorder();
        transactions.push({
          kind: "expense",
          amount: amountBetween(spend.min, spend.max),
          date: pick(days),
          period,
          categoryId: category(spend.category),
          description: pick(spend.descriptions),
          createdBy: who,
          spenderId: who,
        });
      }
    }
  }

  // One-offs in the Period before the Current one: a freelance job, a refund,
  // and a Withdrawal from the Caixinha for a repair.
  const last = shiftPeriod(CURRENT, -1);
  transactions.push(
    { kind: "income", amount: brl(1500), date: dayIn(last, 14), period: last, earnerId: BRUNO, description: "Freela de design", createdBy: BRUNO, spenderId: null },
    { kind: "expense", amount: -brl(89.9), date: dayIn(last, 17), period: last, categoryId: category("Mercado"), description: "Devolução Atacadão", createdBy: ANA, spenderId: ANA },
    { kind: "withdrawal", amount: brl(400), date: dayIn(last, 19), period: last, reserveId: reserve("Caixinha"), createdBy: ANA, spenderId: null },
    { kind: "expense", amount: brl(385), date: dayIn(last, 19), period: last, categoryId: category("Casa e manutenção"), description: "Conserto da máquina de lavar", createdBy: ANA, spenderId: null },
  );

  transactions.sort((a, b) => a.date.localeCompare(b.date));
  await tx.insert(schema.transactions).values(transactions);

  // A month's yield on the emergency Reserve and the trip Reserve, at the end
  // of each past Period.
  for (const period of PERIODS.slice(0, 2)) {
    await tx.insert(schema.balanceAdjustments).values([
      { reserveId: reserve("Reserva de emergência"), amount: amountBetween(215, 245), date: lastDayOf(period), createdBy: ANA },
      { reserveId: reserve("Viagem"), amount: amountBetween(4, 9), date: lastDayOf(period), createdBy: BRUNO },
    ]);
  }

  await tx.execute(sql`alter table public.transactions enable trigger transactions_plan_link`);
  return { transactions: transactions.length };
}

async function main() {
  const reset = process.argv.includes("--reset");
  const { db, close } = openDatabase();
  try {
    const partners = await db
      .select({ id: schema.partners.userId })
      .from(schema.partners)
      .where(inArray(schema.partners.userId, [ANA, BRUNO]));
    if (partners.length !== 2) throw new Error("Ana and Bruno don't exist yet: run `pnpm db:seed` first.");

    if (reset) {
      await db.execute(
        sql`truncate public.budgets, public.planned_items, public.balance_adjustments, public.transactions, public.reserves, public.opening_balance`,
      );
    } else {
      const [{ count }] = await db.execute<{ count: number }>(
        sql`select (select count(*) from public.opening_balance) + (select count(*) from public.transactions)
          + (select count(*) from public.reserves) + (select count(*) from public.planned_items) as count`,
      ).then((r) => r.rows);
      if (Number(count) > 0) {
        console.log("The ledger already has data; left as it is. Run with --reset to replace it.");
        return;
      }
    }

    const result = await db.transaction(seed);
    console.log(
      `Seeded ${PERIODS.length - 1} Periods from ${firstDayOf(FIRST)} to ${TODAY}: ` +
        `${result.transactions} Transactions, ${RESERVES.length} Reserves, Plans and Budgets through ${PERIODS.at(-1)}.`,
    );
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
