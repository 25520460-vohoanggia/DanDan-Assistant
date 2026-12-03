import { WEEKLY_BUDGET_VND } from './labels';

/**
 * Computes live finance KPIs and breakdowns synchronously from workspace transactions
 * so UI updates in <16ms and tab switches never flash 0đ.
 */
export function computeFinanceSummary(transactions = [], budgetOverride = null) {
  const parsedBudget = Number(budgetOverride);
  const weeklyBudgetVnd =
    Number.isFinite(parsedBudget) && parsedBudget >= 10_000
      ? Math.round(parsedBudget)
      : WEEKLY_BUDGET_VND;
  let totalIncome = 0;
  let totalExpense = 0;
  let weeklyExpense = 0;
  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const categoryMap = {};
  const platformMap = {};

  for (const t of transactions) {
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') {
      totalIncome += amt;
    } else {
      totalExpense += amt;
      const txMs = Date.parse(t.transactionTime || t.createdAt || '');
      if (Number.isNaN(txMs) || txMs >= weekAgoMs) {
        weeklyExpense += amt;
      }
      const cat = t.category || 'Khác';
      categoryMap[cat] = (categoryMap[cat] || 0) + amt;
    }

    const plat = t.platform || 'other';
    platformMap[plat] = (platformMap[plat] || 0) + (t.type === 'income' ? amt : -amt);
  }

  const categoryBreakdown = Object.entries(categoryMap)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  const platformBreakdown = Object.entries(platformMap)
    .map(([platform, netAmount]) => ({ platform, netAmount }))
    .sort((a, b) => Math.abs(b.netAmount) - Math.abs(a.netAmount));

  const netBalance = totalIncome - totalExpense;
  return {
    totalIncome,
    totalExpense,
    netSavings: netBalance,
    netBalance,
    weeklyExpense,
    weeklyBudgetVnd,
    weeklyBudgetPct: weeklyBudgetVnd > 0 ? Math.round((weeklyExpense / weeklyBudgetVnd) * 100) : 0,
    count: transactions.length,
    categoryBreakdown,
    platformBreakdown
  };
}
