import { CategoryChip, ReserveChip } from "@/components/category-chip";
import { WhoseAvatar } from "@/components/partner-avatar";
import { SignedAmount } from "@/components/signed-amount";
import { describeTransaction, spenderOf } from "@/lib/transactions/display";
import type { Partner, Spender, Transaction } from "@/lib/transactions/transactions";

/** Whose a listed Transaction is: Contributions and Withdrawals are the couple's. */
function whoseIs(t: Transaction): Spender | null {
  switch (t.kind) {
    case "income":
      return t.earner;
    case "expense":
      return spenderOf(t);
    case "contribution":
    case "withdrawal":
      return "couple";
  }
}

/** What a listed Transaction shows: whose it is, what it was, and the amount. */
export function TransactionSummary({
  transaction: t,
  partners,
}: {
  transaction: Transaction;
  partners: Partner[];
}) {
  const who = whoseIs(t);
  const chipClass = "self-start sm:self-auto";
  return (
    <>
      {who && <WhoseAvatar who={who} partners={partners} />}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
        <span className="truncate font-medium">{describeTransaction(t)}</span>
        {t.category ? (
          <CategoryChip category={t.category} archived={t.category.archived} className={chipClass} />
        ) : t.reserve ? (
          <ReserveChip reserve={t.reserve} archived={t.reserve.archived} className={chipClass} />
        ) : (
          <span className="text-xs text-muted-foreground">Receita</span>
        )}
      </span>
      <SignedAmount amount={t.amount} kind={t.kind} className="shrink-0 font-medium" />
    </>
  );
}
