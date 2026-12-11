import { Card } from "@/components/ui/card";
import type { CreditCard, Transaction } from "@shared/schema";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => dollars.format(cents / 100);

type Group = {
  category: string;
  spend: number;
  extra: number;
  betterCard?: string;
};

function summarize(transactions: Transaction[], cards: CreditCard[]) {
  const names = new Map(cards.map(card => [card.id, card.name]));
  const spending = new Map<string, Group>();
  const opportunities = new Map<string, Group>();

  for (const tx of transactions) {
    const amount = Math.round(tx.amount * 100);
    const group = spending.get(tx.category) ?? { category: tx.category, spend: 0, extra: 0 };
    group.spend += amount;
    spending.set(tx.category, group);

    if (!tx.optimalCardId || tx.optimalCardId === tx.cardId || tx.optimalRewards == null) continue;
    const betterCard = names.get(tx.optimalCardId);
    const extra = Math.round(tx.optimalRewards * 100) - Math.round(tx.rewardsEarned * 100);
    if (!betterCard || extra <= 0) continue;

    // Count only purchases that would have benefited from this card.
    const key = JSON.stringify([tx.category, tx.optimalCardId]);
    const switchGroup = opportunities.get(key) ?? { category: tx.category, betterCard, spend: 0, extra: 0 };
    switchGroup.spend += amount;
    switchGroup.extra += extra;
    opportunities.set(key, switchGroup);
  }

  const best = Array.from(opportunities.values()).sort((a, b) => b.extra - a.extra)[0];
  const categories = Array.from(spending.values()).sort((a, b) => b.spend - a.spend);
  // Roll up by category for the chart even if different cards won individual purchases.
  for (const opportunity of Array.from(opportunities.values())) {
    const category = spending.get(opportunity.category);
    if (category) category.extra += opportunity.extra;
  }
  if (best) categories.sort((a, b) => b.extra - a.extra);
  return { best, categories };
}

export function RewardFocus({ transactions, cards }: { transactions: Transaction[]; cards: CreditCard[] }) {
  const { best, categories } = summarize(transactions, cards);
  const focus = best ?? categories[0];
  if (!focus || focus.spend <= 0) return null;
  const metric = best ? "extra" : "spend";
  const peak = categories[0][metric];

  return (
    <Card className="grid min-w-0 gap-6 p-5 sm:p-6 md:grid-cols-2 md:items-center" data-testid="reward-focus">
      <div className="min-w-0 space-y-2 break-words">
        <h2 className="text-sm font-medium text-muted-foreground">
          {best ? "Best reward opportunity" : "Where to compare rates"}
        </h2>
        <p className="text-xl font-semibold tracking-tight">{focus.category} · {money(focus.spend)}</p>
        <p className="text-sm leading-relaxed">
          {best ? (
            <>Using <strong>{best.betterCard}</strong> for these purchases could have earned
              <strong className="text-emerald-700 dark:text-emerald-400"> {money(best.extra)} more</strong> at your entered rates.</>
          ) : (
            <>This was your largest spending category. A rate one percentage point higher on that spending
              would mean about <strong>{money(Math.round(focus.spend / 100))} more</strong> in rewards.</>
          )}
        </p>
        {!best && <p className="text-xs text-muted-foreground">Illustrative estimate only. No higher rate was found among your tracked cards.</p>}
      </div>
      <figure className="min-w-0 space-y-3 border-t pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
        <figcaption className="text-sm font-medium">{best ? "Extra rewards by category" : "Top spending categories"}</figcaption>
        {categories.filter(row => row[metric] > 0).slice(0, 3).map(row => (
          <div key={row.category}>
            <div className="mb-1.5 flex justify-between gap-3 text-xs">
              <span className="min-w-0 break-words">{row.category}</span>
              <span className="font-medium tabular-nums">{money(row[metric])}</span>
            </div>
            <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className={best ? "h-full rounded-full bg-emerald-500" : "h-full rounded-full bg-blue-500"}
                style={{ width: (100 * row[metric] / peak) + "%" }} />
            </div>
          </div>
        ))}
      </figure>
    </Card>
  );
}
