/**
 * SpendWise AI Smart Insights Engine
 * ----------------------------------
 * Performs real statistical & pattern analysis strictly from user transactions.
 * Never invents or hardcodes financial numbers.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { Utils } = window.SpendWise;

    function parseLocalDate(dateStr) {
        const [y, m, d] = String(dateStr).split('-').map(Number);
        return new Date(y, m - 1, d);
    }

    function computeMedian(numbers) {
        if (!numbers.length) return 0;
        const sorted = [...numbers].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0
            ? sorted[mid]
            : (sorted[mid - 1] + sorted[mid]) / 2;
    }

    window.SpendWise.Insights = {
        analyze(transactions, budgetsEvaluation, activeMonth) {
            const monthTxs = transactions.filter((t) => (t.date || '').startsWith(activeMonth));
            const expenses = monthTxs.filter((t) => t.type === 'expense');
            const incomes = monthTxs.filter((t) => t.type === 'income');

            if (expenses.length === 0) {
                return { hasData: false, activeMonth };
            }

            const totalExpense = expenses.reduce((s, t) => s + Number(t.amount), 0);
            const totalIncome = incomes.reduce((s, t) => s + Number(t.amount), 0);

            // 1. Category breakdown & highest spending category
            const categoryStats = {};
            expenses.forEach((tx) => {
                if (!categoryStats[tx.category]) {
                    categoryStats[tx.category] = { category: tx.category, total: 0, count: 0 };
                }
                categoryStats[tx.category].total += Number(tx.amount);
                categoryStats[tx.category].count += 1;
            });

            const sortedCategories = Object.values(categoryStats)
                .map((c) => ({ ...c, share: (c.total / totalExpense) * 100 }))
                .sort((a, b) => b.total - a.total);

            const topCategory = sortedCategories[0];
            const largestExpense = [...expenses].sort((a, b) => Number(b.amount) - Number(a.amount))[0];

            // 2. Statistical Month-End Prediction
            const currentMonth = Utils.getCurrentMonth();
            const totalDays = Utils.getDaysInMonth(activeMonth);
            const isCurrentMonth = activeMonth === currentMonth;
            const isPastMonth = activeMonth < currentMonth;

            let daysElapsed = totalDays;
            if (isCurrentMonth) {
                daysElapsed = Math.max(1, new Date().getDate());
            } else if (!isPastMonth) {
                // Future month: use max recorded day or 1
                const maxTxDay = Math.max(...expenses.map((e) => parseLocalDate(e.date).getDate()));
                daysElapsed = Math.max(1, maxTxDay);
            }

            // Build daily spend series from Day 1 .. daysElapsed
            const dailyTotals = new Array(daysElapsed).fill(0);
            expenses.forEach((tx) => {
                const day = parseLocalDate(tx.date).getDate();
                if (day >= 1 && day <= daysElapsed) {
                    dailyTotals[day - 1] += Number(tx.amount);
                } else if (day > daysElapsed) {
                    // If user logged an expense dated later in the month, clamp into observation window
                    dailyTotals[daysElapsed - 1] += Number(tx.amount);
                }
            });

            const meanDaily = totalExpense / daysElapsed;
            let variance = 0;
            if (daysElapsed > 1) {
                variance = dailyTotals.reduce((sum, val) => sum + Math.pow(val - meanDaily, 2), 0) / (daysElapsed - 1);
            }
            const stdDevDaily = Math.sqrt(variance);
            const seDaily = stdDevDaily / Math.sqrt(daysElapsed);

            const remainingDays = isCurrentMonth ? Math.max(0, totalDays - daysElapsed) : 0;
            const projectedTotal = isCurrentMonth
                ? totalExpense + meanDaily * remainingDays
                : totalExpense;
            const marginOfError = isCurrentMonth ? seDaily * remainingDays : 0;
            const lowEstimate = Math.max(totalExpense, projectedTotal - marginOfError);
            const highEstimate = projectedTotal + marginOfError;

            // 3. Spending Patterns (weekday vs weekend, average/median, MoM, savings rate)
            const amounts = expenses.map((e) => Number(e.amount));
            const avgTx = totalExpense / expenses.length;
            const medianTx = computeMedian(amounts);

            let weekdayTotal = 0;
            let weekdayCount = 0;
            let weekendTotal = 0;
            let weekendCount = 0;
            expenses.forEach((tx) => {
                const dayOfWeek = parseLocalDate(tx.date).getDay();
                if (dayOfWeek === 0 || dayOfWeek === 6) {
                    weekendTotal += Number(tx.amount);
                    weekendCount += 1;
                } else {
                    weekdayTotal += Number(tx.amount);
                    weekdayCount += 1;
                }
            });

            const prevMonth = Utils.shiftMonth(activeMonth, -1);
            const prevMonthExpenses = transactions.filter(
                (t) => t.type === 'expense' && (t.date || '').startsWith(prevMonth)
            );
            const prevMonthTotal = prevMonthExpenses.reduce((s, t) => s + Number(t.amount), 0);
            const momChangePct = prevMonthTotal > 0
                ? ((totalExpense - prevMonthTotal) / prevMonthTotal) * 100
                : null;

            const savingsRate = totalIncome > 0
                ? ((totalIncome - totalExpense) / totalIncome) * 100
                : null;

            // 4. Data-driven Money-Saving Recommendations
            const recommendations = [];

            // A. Overall budget projection or alert
            if (budgetsEvaluation.overall) {
                const ob = budgetsEvaluation.overall;
                if (ob.status === 'danger') {
                    recommendations.push({
                        level: 'danger',
                        icon: 'alert-octagon',
                        title: 'Monthly Budget Exceeded',
                        text: `You have spent ${Utils.formatCurrency(ob.spent)} against a ${Utils.formatCurrency(ob.limit)} budget (${ob.pct.toFixed(1)}%). Pause discretionary purchases for the rest of ${Utils.formatMonthLabel(activeMonth)} to prevent further deficit.`
                    });
                } else if (isCurrentMonth && projectedTotal > ob.limit) {
                    const excess = projectedTotal - ob.limit;
                    const safeDailyCap = remainingDays > 0 ? Math.max(0, ob.remaining / remainingDays) : 0;
                    recommendations.push({
                        level: 'warning',
                        icon: 'trending-up',
                        title: 'Projected to Exceed Monthly Budget',
                        text: `At your current daily pace of ${Utils.formatCurrency(meanDaily)}/day, month-end spending is projected at ${Utils.formatCurrency(projectedTotal)} (${Utils.formatCurrency(excess)} over budget). Keep daily spending below ${Utils.formatCurrency(safeDailyCap)}/day over the next ${remainingDays} day(s) to stay within your limit.`
                    });
                } else if (ob.status === 'warning') {
                    recommendations.push({
                        level: 'warning',
                        icon: 'alert-triangle',
                        title: 'Over 80% of Monthly Budget Used',
                        text: `You have ${Utils.formatCurrency(ob.remaining)} remaining (${(100 - ob.pct).toFixed(1)}% left). Prioritize essential bills first before discretionary spending.`
                    });
                }
            }

            // B. Category budgets near/over limit
            budgetsEvaluation.categories
                .filter((cb) => cb.status === 'danger' || cb.status === 'warning')
                .slice(0, 2)
                .forEach((cb) => {
                    recommendations.push({
                        level: cb.status,
                        icon: 'target',
                        title: `Trim ${cb.category} Spending`,
                        text: cb.status === 'danger'
                            ? `${cb.category} is over budget by ${Utils.formatCurrency(Math.abs(cb.remaining))} (${cb.pct.toFixed(0)}% used). Review recent entries in this category to find non-essential items to cut next month.`
                            : `${cb.category} has reached ${cb.pct.toFixed(0)}% of its ${Utils.formatCurrency(cb.limit)} budget with ${Utils.formatCurrency(cb.remaining)} remaining.`
                    });
                });

            // C. High top category concentration
            if (topCategory.share >= 30 && sortedCategories.length > 1) {
                const potentialMonthlySave = topCategory.total * 0.15;
                recommendations.push({
                    level: 'info',
                    icon: 'scissors',
                    title: `Optimize Your #1 Category (${topCategory.category})`,
                    text: `${topCategory.category} accounts for ${topCategory.share.toFixed(1)}% (${Utils.formatCurrency(topCategory.total)}) of your monthly expenses. Reducing this category by 15% would save ${Utils.formatCurrency(potentialMonthlySave)}/month (${Utils.formatCurrency(potentialMonthlySave * 12)}/year).`
                });
            }

            // D. Small frequent purchases check (<= $25)
            const smallTxs = expenses.filter((e) => Number(e.amount) <= 25);
            if (smallTxs.length >= 3) {
                const smallTotal = smallTxs.reduce((s, t) => s + Number(t.amount), 0);
                recommendations.push({
                    level: 'info',
                    icon: 'coffee',
                    title: 'Watch Small Frequent Purchases',
                    text: `You recorded ${smallTxs.length} purchases of $25 or less totaling ${Utils.formatCurrency(smallTotal)}. Cutting half of these impulse/micro-spends could save ${Utils.formatCurrency(smallTotal / 2)} this month.`
                });
            }

            // E. Savings rate feedback (when income exists)
            if (savingsRate !== null) {
                if (savingsRate < 0) {
                    recommendations.push({
                        level: 'danger',
                        icon: 'shield-alert',
                        title: 'Expenses Exceed Income',
                        text: `Your spending (${Utils.formatCurrency(totalExpense)}) exceeds your recorded income (${Utils.formatCurrency(totalIncome)}) by ${Utils.formatCurrency(totalExpense - totalIncome)}.`
                    });
                } else if (savingsRate < 20) {
                    const targetSave = totalIncome * 0.2;
                    const currentSave = totalIncome - totalExpense;
                    recommendations.push({
                        level: 'warning',
                        icon: 'piggy-bank',
                        title: 'Boost Your Savings Rate Toward 20%',
                        text: `Your current savings rate is ${savingsRate.toFixed(1)}% (${Utils.formatCurrency(currentSave)}). Reducing expenses by ${Utils.formatCurrency(targetSave - currentSave)} would achieve a 20% savings benchmark.`
                    });
                } else {
                    recommendations.push({
                        level: 'success',
                        icon: 'award',
                        title: `Strong ${savingsRate.toFixed(1)}% Savings Rate`,
                        text: `You are saving ${Utils.formatCurrency(totalIncome - totalExpense)} this month. Consider transferring this surplus into an emergency fund or high-yield savings account.`
                    });
                }
            }

            // F. Weekend spending spike check
            if (weekendCount > 0 && weekdayCount > 0) {
                const avgWeekend = weekendTotal / weekendCount;
                const avgWeekday = weekdayTotal / weekdayCount;
                if (avgWeekend > avgWeekday * 1.35) {
                    recommendations.push({
                        level: 'info',
                        icon: 'calendar',
                        title: 'Higher Weekend Transaction Size',
                        text: `Your average weekend expense (${Utils.formatCurrency(avgWeekend)}) is ${((avgWeekend / avgWeekday - 1) * 100).toFixed(0)}% higher than your weekday average (${Utils.formatCurrency(avgWeekday)}). Setting a weekend cash/card cap can curb spikes.`
                    });
                }
            }

            if (recommendations.length === 0) {
                recommendations.push({
                    level: 'success',
                    icon: 'check-circle-2',
                    title: 'Spending Looks Balanced',
                    text: `Your ${expenses.length} recorded expense(s) totaling ${Utils.formatCurrency(totalExpense)} show no major budget overruns or concentration spikes.`
                });
            }

            return {
                hasData: true,
                activeMonth,
                isCurrentMonth,
                isPastMonth,
                totalExpense,
                totalIncome,
                txCount: expenses.length,
                avgTx,
                medianTx,
                topCategory,
                largestExpense,
                sortedCategories,
                prediction: {
                    daysElapsed,
                    totalDays,
                    remainingDays,
                    meanDaily,
                    stdDevDaily,
                    projectedTotal,
                    lowEstimate,
                    highEstimate
                },
                patterns: {
                    weekdayTotal,
                    weekdayCount,
                    weekendTotal,
                    weekendCount,
                    momChangePct,
                    prevMonthTotal,
                    prevMonth,
                    savingsRate
                },
                recommendations
            };
        },

        renderView(analysis, budgetsEvaluation) {
            const emptyEl = document.getElementById('insights-empty-state');
            const contentEl = document.getElementById('insights-content');

            if (!analysis.hasData) {
                document.getElementById('insights-empty-month').textContent = Utils.formatMonthLabel(analysis.activeMonth);
                emptyEl.classList.remove('hidden');
                contentEl.classList.add('hidden');
                return;
            }

            emptyEl.classList.add('hidden');
            contentEl.classList.remove('hidden');

            // 1. Top Category Card
            const tc = analysis.topCategory;
            document.getElementById('insight-top-category').innerHTML = `
                <span class="insight-card-label">Highest Spending Category</span>
                <div class="insight-card-value text-gradient">${Utils.escapeHtml(tc.category)}</div>
                <p class="insight-card-desc">
                    <strong>${Utils.formatCurrency(tc.total)}</strong> spent across <strong>${tc.count}</strong> transaction${tc.count === 1 ? '' : 's'}
                    (<strong>${tc.share.toFixed(1)}%</strong> of total expenses).
                </p>
                <p class="text-muted" style="font-size:12px;">
                    Largest single expense: ${Utils.escapeHtml(analysis.largestExpense.description)} (${Utils.formatCurrency(analysis.largestExpense.amount)})
                </p>
            `;

            // 2. Prediction Card
            const p = analysis.prediction;
            let budgetNote = 'Set a monthly budget to track forecast vs limit.';
            if (budgetsEvaluation.overall) {
                const diff = budgetsEvaluation.overall.limit - p.projectedTotal;
                budgetNote = diff >= 0
                    ? `<span class="text-success">Projected ${Utils.formatCurrency(diff)} under your ${Utils.formatCurrency(budgetsEvaluation.overall.limit)} budget.</span>`
                    : `<span class="text-danger">Projected ${Utils.formatCurrency(Math.abs(diff))} OVER your ${Utils.formatCurrency(budgetsEvaluation.overall.limit)} budget.</span>`;
            }

            document.getElementById('insight-prediction').innerHTML = `
                <span class="insight-card-label">${analysis.isCurrentMonth ? 'Estimated Month-End Spend' : 'Month Total Spend'}</span>
                <div class="insight-card-value">${Utils.formatCurrency(p.projectedTotal)}</div>
                <p class="insight-card-desc">
                    ${analysis.isCurrentMonth
                        ? `Statistical range (&plusmn;1 SE): <strong>${Utils.formatCurrency(p.lowEstimate)} – ${Utils.formatCurrency(p.highEstimate)}</strong>`
                        : `${analysis.isPastMonth ? 'Completed month actual total' : 'Logged expenses for selected month'} (${Utils.formatCurrency(p.meanDaily)}/day average).`}
                </p>
                <p style="font-size:12px;">${budgetNote}</p>
            `;

            // 3. Pattern Card
            const pat = analysis.patterns;
            const momLine = pat.momChangePct !== null
                ? `${pat.momChangePct >= 0 ? 'Up' : 'Down'} <strong>${Math.abs(pat.momChangePct).toFixed(1)}%</strong> vs ${Utils.formatMonthShort(pat.prevMonth)} (${Utils.formatCurrency(pat.prevMonthTotal)})`
                : `No expenses recorded in ${Utils.formatMonthShort(pat.prevMonth)} for comparison.`;
            const savingsLine = pat.savingsRate !== null
                ? `Savings rate: <strong class="${pat.savingsRate >= 0 ? 'text-success' : 'text-danger'}">${pat.savingsRate.toFixed(1)}%</strong>`
                : 'Log income to calculate your monthly savings rate.';

            document.getElementById('insight-pattern').innerHTML = `
                <span class="insight-card-label">Spending Pattern Summary</span>
                <div class="insight-card-value">${Utils.formatCurrency(analysis.avgTx)} <span style="font-size:13px;font-weight:500;color:var(--text-muted);">avg / txn</span></div>
                <p class="insight-card-desc">
                    Median transaction: <strong>${Utils.formatCurrency(analysis.medianTx)}</strong> across ${analysis.txCount} expenses.
                </p>
                <p class="text-muted" style="font-size:12px;">${momLine} &bull; ${savingsLine}</p>
            `;

            // 4. Math Breakdown
            const earlyNote = analysis.isCurrentMonth && p.daysElapsed < 4
                ? `<div class="budget-alert-note warning"><i data-lucide="info"></i><span>Early-month estimate (${p.daysElapsed} day(s) elapsed) — accuracy improves as more days are recorded.</span></div>`
                : '';

            document.getElementById('insight-math-details').innerHTML = `
                <div class="math-row"><span>Spent So Far</span><strong>${Utils.formatCurrency(analysis.totalExpense)}</strong></div>
                <div class="math-row"><span>Observation Window</span><strong>${p.daysElapsed} of ${p.totalDays} days</strong></div>
                <div class="math-row"><span>Mean Daily Spend (&mu;)</span><strong>${Utils.formatCurrency(p.meanDaily)} / day</strong></div>
                <div class="math-row"><span>Daily Std Deviation (&sigma;)</span><strong>${Utils.formatCurrency(p.stdDevDaily)}</strong></div>
                <div class="math-row"><span>Remaining Days</span><strong>${p.remainingDays} day(s)</strong></div>
                <div class="math-formula">
                    <strong>Formula:</strong> Projected = Spent + (&mu; &times; Remaining Days)
                    = ${Utils.formatCurrency(analysis.totalExpense)} + (${Utils.formatCurrency(p.meanDaily)} &times; ${p.remainingDays})
                    = <strong>${Utils.formatCurrency(p.projectedTotal)}</strong>
                </div>
                ${earlyNote}
            `;

            // 5. Category Bars
            document.getElementById('insight-category-bars').innerHTML = analysis.sortedCategories.map((c) => {
                const meta = Utils.getCategoryMeta('expense', c.category);
                return `
                    <div class="cat-bar-item">
                        <div class="cat-bar-head">
                            <span>${Utils.escapeHtml(c.category)} <span class="text-muted">(${c.count})</span></span>
                            <strong>${Utils.formatCurrency(c.total)} (${c.share.toFixed(1)}%)</strong>
                        </div>
                        <div class="progress-track">
                            <div class="progress-fill" style="width: ${Math.min(c.share, 100)}%; background: ${meta.color};"></div>
                        </div>
                    </div>
                `;
            }).join('');

            // 6. Recommendations
            document.getElementById('insight-recommendations').innerHTML = analysis.recommendations.map((rec) => `
                <div class="recommendation-item">
                    <div class="recommendation-icon ${rec.level}">
                        <i data-lucide="${rec.icon}"></i>
                    </div>
                    <div>
                        <h4>${Utils.escapeHtml(rec.title)}</h4>
                        <p>${Utils.escapeHtml(rec.text)}</p>
                    </div>
                </div>
            `).join('');
        }
    };
})();
