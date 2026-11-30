/**
 * SpendWise Financial Reports & CSV Export Module
 * -----------------------------------------------
 * Generates monthly expense summaries, category-wise breakdowns,
 * and properly escaped CSV downloads.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { Utils } = window.SpendWise;

    function csvEscape(value) {
        const str = String(value ?? '');
        if (/[",\n\r]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    }

    function downloadCsv(filename, headers, rows) {
        const lines = [
            headers.map(csvEscape).join(','),
            ...rows.map((row) => row.map(csvEscape).join(','))
        ];
        const csvContent = '\uFEFF' + lines.join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function computeMonthlySummaries(transactions) {
        const byMonth = {};
        transactions.forEach((tx) => {
            const month = (tx.date || '').slice(0, 7);
            if (!/^\d{4}-\d{2}$/.test(month)) return;
            if (!byMonth[month]) {
                byMonth[month] = { month, income: 0, expense: 0, catTotals: {} };
            }
            const amt = Number(tx.amount) || 0;
            if (tx.type === 'income') {
                byMonth[month].income += amt;
            } else {
                byMonth[month].expense += amt;
                byMonth[month].catTotals[tx.category] = (byMonth[month].catTotals[tx.category] || 0) + amt;
            }
        });

        return Object.values(byMonth)
            .map((m) => {
                const net = m.income - m.expense;
                const savingsRate = m.income > 0 ? (net / m.income) * 100 : null;
                const topEntry = Object.entries(m.catTotals).sort((a, b) => b[1] - a[1])[0];
                return {
                    month: m.month,
                    income: m.income,
                    expense: m.expense,
                    net,
                    savingsRate,
                    topCategory: topEntry ? `${topEntry[0]} (${Utils.formatCurrency(topEntry[1])})` : '—'
                };
            })
            .sort((a, b) => b.month.localeCompare(a.month));
    }

    window.SpendWise.Reports = {
        renderView(transactions, budgetsEvaluation, activeMonth) {
            document.getElementById('report-cat-month-label').textContent = Utils.formatMonthLabel(activeMonth);

            // Selected month KPIs
            const monthTxs = transactions.filter((t) => (t.date || '').startsWith(activeMonth));
            const monthIncome = monthTxs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
            const monthExpense = monthTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
            const netSavings = monthIncome - monthExpense;
            const savingsRate = monthIncome > 0 ? (netSavings / monthIncome) * 100 : 0;

            document.getElementById('report-month-income').textContent = Utils.formatCurrency(monthIncome);
            document.getElementById('report-month-expense').textContent = Utils.formatCurrency(monthExpense);

            const netEl = document.getElementById('report-month-savings');
            netEl.textContent = `${netSavings >= 0 ? '+' : '-'}${Utils.formatCurrency(Math.abs(netSavings))}`;
            netEl.className = `kpi-value ${netSavings >= 0 ? 'text-success' : 'text-danger'}`;

            const rateEl = document.getElementById('report-savings-rate');
            rateEl.textContent = monthIncome > 0 ? `${savingsRate.toFixed(1)}%` : 'N/A';
            rateEl.className = `kpi-value ${monthIncome > 0 && savingsRate >= 0 ? 'text-success' : ''}`;

            // Category-Wise Spending Table
            const catBody = document.getElementById('report-category-body');
            const catMap = {};
            monthTxs.filter((t) => t.type === 'expense').forEach((tx) => {
                if (!catMap[tx.category]) catMap[tx.category] = { count: 0, spent: 0 };
                catMap[tx.category].count += 1;
                catMap[tx.category].spent += Number(tx.amount);
            });

            const budgetLookup = {};
            budgetsEvaluation.categories.forEach((b) => {
                budgetLookup[b.category] = b;
            });

            const catRows = Object.entries(catMap)
                .map(([category, info]) => ({ category, ...info }))
                .sort((a, b) => b.spent - a.spent);

            if (catRows.length === 0) {
                catBody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-muted" style="text-align:center; padding: 26px;">
                            No expenses recorded for ${Utils.formatMonthLabel(activeMonth)}.
                        </td>
                    </tr>
                `;
            } else {
                catBody.innerHTML = catRows.map((row) => {
                    const share = monthExpense > 0 ? (row.spent / monthExpense) * 100 : 0;
                    const budget = budgetLookup[row.category];
                    let budgetCell = '<span class="text-muted">Not Set</span>';
                    let statusBadge = '<span class="badge badge-neutral">No Budget</span>';

                    if (budget) {
                        budgetCell = Utils.formatCurrency(budget.limit);
                        if (budget.status === 'danger') {
                            statusBadge = `<span class="badge badge-danger">Exceeded (${budget.pct.toFixed(0)}%)</span>`;
                        } else if (budget.status === 'warning') {
                            statusBadge = `<span class="badge badge-warning">Warning (${budget.pct.toFixed(0)}%)</span>`;
                        } else {
                            statusBadge = `<span class="badge badge-safe">On Track (${budget.pct.toFixed(0)}%)</span>`;
                        }
                    }

                    return `
                        <tr>
                            <td><strong>${Utils.escapeHtml(row.category)}</strong></td>
                            <td class="text-right">${row.count}</td>
                            <td class="text-right">${Utils.formatCurrency(row.spent)}</td>
                            <td class="text-right">${share.toFixed(1)}%</td>
                            <td class="text-right">${budgetCell}</td>
                            <td>${statusBadge}</td>
                        </tr>
                    `;
                }).join('');
            }

            // Monthly Summary Table
            const monthlyBody = document.getElementById('report-monthly-body');
            const summaries = computeMonthlySummaries(transactions);

            if (summaries.length === 0) {
                monthlyBody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-muted" style="text-align:center; padding: 26px;">
                            No monthly history available yet.
                        </td>
                    </tr>
                `;
            } else {
                monthlyBody.innerHTML = summaries.map((m) => `
                    <tr>
                        <td><strong>${Utils.escapeHtml(Utils.formatMonthLabel(m.month))}</strong></td>
                        <td class="text-right text-success">${Utils.formatCurrency(m.income)}</td>
                        <td class="text-right text-danger">${Utils.formatCurrency(m.expense)}</td>
                        <td class="text-right ${m.net >= 0 ? 'text-success' : 'text-danger'}">
                            ${m.net >= 0 ? '+' : '-'}${Utils.formatCurrency(Math.abs(m.net))}
                        </td>
                        <td class="text-right">${m.savingsRate !== null ? m.savingsRate.toFixed(1) + '%' : 'N/A'}</td>
                        <td>${Utils.escapeHtml(m.topCategory)}</td>
                    </tr>
                `).join('');
            }
        },

        exportTransactionsCsv(transactions, activeMonth = null) {
            const list = activeMonth
                ? transactions.filter((t) => (t.date || '').startsWith(activeMonth))
                : transactions;

            if (list.length === 0) {
                return false;
            }

            const sorted = [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            const headers = ['Date', 'Type', 'Category', 'Description', 'Amount'];
            const rows = sorted.map((t) => [
                t.date,
                t.type,
                t.category,
                t.description,
                Number(t.amount).toFixed(2)
            ]);

            const suffix = activeMonth || 'all-time';
            downloadCsv(`spendwise-transactions-${suffix}.csv`, headers, rows);
            return true;
        },

        exportSummaryCsv(transactions) {
            const summaries = computeMonthlySummaries(transactions);
            if (summaries.length === 0) return false;

            const headers = ['Month', 'Income', 'Expenses', 'Net Savings', 'Savings Rate (%)', 'Top Category'];
            const rows = summaries.map((m) => [
                m.month,
                m.income.toFixed(2),
                m.expense.toFixed(2),
                m.net.toFixed(2),
                m.savingsRate !== null ? m.savingsRate.toFixed(1) : 'N/A',
                m.topCategory
            ]);

            downloadCsv('spendwise-monthly-summary.csv', headers, rows);
            return true;
        }
    };
})();
