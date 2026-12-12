import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { CreditCard, Transaction } from "@shared/schema";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => dollars.format(cents / 100);

type Group = {
  category: string;
  spend: number;
  extra: number;
  betterCard?: string;
  betterCardId?: string;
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
    const switchGroup = opportunities.get(key) ?? { category: tx.category, betterCard, betterCardId: tx.optimalCardId, spend: 0, extra: 0 };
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

function OptimizationPlan({ focus, transactions }: { focus: Group; transactions: Transaction[] }) {
  const [percent, setPercent] = useState(10);
  const merchants = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.category !== focus.category) continue;
    if (focus.betterCardId && (tx.optimalCardId !== focus.betterCardId ||
      tx.cardId === focus.betterCardId || tx.optimalRewards == null ||
      Math.round(tx.optimalRewards * 100) <= Math.round(tx.rewardsEarned * 100))) continue;
    merchants.set(tx.merchant, (merchants.get(tx.merchant) ?? 0) + Math.round(tx.amount * 100));
  }
  const largest = Array.from(merchants.entries()).sort((a, b) => b[1] - a[1])[0];
  if (!largest) return null;
  const [merchant, spend] = largest;
  const reduction = Math.round(spend * percent / 100);

  return (
    <section className="min-w-0 border-t pt-5 md:col-span-2" data-testid="where-to-optimize">
      <h2 className="text-base font-semibold tracking-tight">Where to Optimize</h2>
      <div className="mt-3 grid items-center gap-4 md:grid-cols-2 md:gap-6">
        <div className="min-w-0 space-y-2 break-words text-sm leading-relaxed">
          <p>Start with <strong>{merchant}</strong>, your largest merchant in this group
            at <strong>{money(spend)}</strong>.</p>
          <p className="text-muted-foreground">
            {focus.betterCard
              ? <>For planned {focus.category} purchases there, check that the category qualifies, then use <strong className="text-foreground">{focus.betterCard}</strong> at checkout. Keep your spending the same to earn more from the higher rate.</>
              : <>Before your next purchase, compare prices or skip optional extras at {merchant}. Use the target as a spending limit over a period like the one you imported.</>}
          </p>
        </div>
        <div className="rounded-xl bg-muted/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Optional spending reduction</span>
            <div role="group" aria-label="Spending reduction" className="flex gap-1">
              {[5, 10, 15].map(value => (
                <button type="button" key={value} aria-pressed={percent === value}
                  onClick={() => setPercent(value)}
                  className="rounded-md px-3 py-2 text-xs font-medium hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                  {value}%
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 break-words text-sm">
            Target <strong className="tabular-nums">{money(spend - reduction)}</strong> at {merchant}
            {" "}to spend <strong className="text-emerald-700 dark:text-emerald-400">{money(reduction)} less</strong>.
          </p>
        </div>
      </div>
    </section>
  );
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
      <OptimizationPlan focus={focus} transactions={transactions} />
    </Card>
  );
}
