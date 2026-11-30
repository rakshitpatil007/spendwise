/**
 * SpendWise Budget Management Module
 * ----------------------------------
 * Manages overall monthly budgets, category-wise budgets, progress tracking,
 * >=80% warnings, and >=100% exceeded budget alerts.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { CONFIG, CATEGORIES, Utils } = window.SpendWise;

    function getBudgetStatus(spent, limit) {
        if (!limit || limit <= 0) return 'none';
        const pct = (spent / limit) * 100;
        if (pct >= 100) return 'danger';
        if (pct >= 80) return 'warning';
        return 'safe';
    }

    function computeMonthExpenseMap(transactions, month) {
        const map = {};
        let total = 0;
        transactions.forEach((tx) => {
            if (tx.type === 'expense' && (tx.date || '').startsWith(month)) {
                const amt = Number(tx.amount) || 0;
                total += amt;
                map[tx.category] = (map[tx.category] || 0) + amt;
            }
        });
        return { total, byCategory: map };
    }

    window.SpendWise.Budgets = {
        evaluate(transactions, budgets, activeMonth) {
            const monthBudgets = budgets.filter((b) => b.month === activeMonth);
            const { total, byCategory } = computeMonthExpenseMap(transactions, activeMonth);

            const overallBudget = monthBudgets.find((b) => b.category === CONFIG.OVERALL_BUDGET_KEY) || null;
            const categoryBudgets = monthBudgets
                .filter((b) => b.category !== CONFIG.OVERALL_BUDGET_KEY)
                .map((b) => {
                    const spent = byCategory[b.category] || 0;
                    const limit = Number(b.limit_amount);
                    const pct = limit > 0 ? (spent / limit) * 100 : 0;
                    const status = getBudgetStatus(spent, limit);
                    return {
                        ...b,
                        spent,
                        limit,
                        remaining: limit - spent,
                        pct,
                        status
                    };
                })
                .sort((a, b) => b.pct - a.pct);

            let overallEval = null;
            if (overallBudget) {
                const limit = Number(overallBudget.limit_amount);
                const pct = limit > 0 ? (total / limit) * 100 : 0;
                overallEval = {
                    ...overallBudget,
                    spent: total,
                    limit,
                    remaining: limit - total,
                    pct,
                    status: getBudgetStatus(total, limit)
                };
            }

            const alerts = [];
            if (overallEval && (overallEval.status === 'warning' || overallEval.status === 'danger')) {
                alerts.push({
                    scope: 'Overall Monthly Budget',
                    status: overallEval.status,
                    pct: overallEval.pct,
                    spent: overallEval.spent,
                    limit: overallEval.limit,
                    remaining: overallEval.remaining
                });
            }
            categoryBudgets.forEach((cb) => {
                if (cb.status === 'warning' || cb.status === 'danger') {
                    alerts.push({
                        scope: `${cb.category} Budget`,
                        status: cb.status,
                        pct: cb.pct,
                        spent: cb.spent,
                        limit: cb.limit,
                        remaining: cb.remaining
                    });
                }
            });

            return {
                overall: overallEval,
                categories: categoryBudgets,
                alerts,
                totalMonthExpense: total,
                expenseByCategory: byCategory
            };
        },

        populateCategoryOptions() {
            const select = document.getElementById('budget-category-select');
            if (!select) return;
            const current = select.value;
            select.innerHTML = CATEGORIES.expense
                .map((c) => `<option value="${Utils.escapeHtml(c.name)}">${Utils.escapeHtml(c.name)}</option>`)
                .join('');
            if (current && CATEGORIES.expense.some((c) => c.name === current)) {
                select.value = current;
            }
        },

        renderDashboardAlerts(evaluation) {
            const container = document.getElementById('dashboard-alerts');
            const navBadge = document.getElementById('nav-budget-badge');

            if (navBadge) {
                if (evaluation.alerts.length > 0) {
                    const hasDanger = evaluation.alerts.some((a) => a.status === 'danger');
                    navBadge.textContent = String(evaluation.alerts.length);
                    navBadge.classList.remove('hidden', 'warning');
                    if (!hasDanger) navBadge.classList.add('warning');
                } else {
                    navBadge.classList.add('hidden');
                }
            }

            if (!container) return;
            if (evaluation.alerts.length === 0) {
                container.innerHTML = '';
                return;
            }

            container.innerHTML = evaluation.alerts.map((alert) => {
                const isDanger = alert.status === 'danger';
                const icon = isDanger ? 'alert-octagon' : 'alert-triangle';
                const msg = isDanger
                    ? `<strong>Budget Exceeded (${alert.pct.toFixed(0)}%):</strong> ${Utils.escapeHtml(alert.scope)} is over limit by ${Utils.formatCurrency(Math.abs(alert.remaining))} (${Utils.formatCurrency(alert.spent)} / ${Utils.formatCurrency(alert.limit)}).`
                    : `<strong>Approaching Limit (${alert.pct.toFixed(0)}%):</strong> ${Utils.escapeHtml(alert.scope)} has exceeded 80% (${Utils.formatCurrency(alert.spent)} of ${Utils.formatCurrency(alert.limit)} used; ${Utils.formatCurrency(alert.remaining)} left).`;

                return `
                    <div class="alert-banner ${alert.status}">
                        <div class="alert-banner-left">
                            <i data-lucide="${icon}"></i>
                            <span>${msg}</span>
                        </div>
                        <button type="button" class="btn btn-xs btn-secondary js-go-budgets">Manage</button>
                    </div>
                `;
            }).join('');
        },

        renderView(evaluation, activeMonth) {
            this.populateCategoryOptions();
            document.getElementById('budget-month-label').textContent = Utils.formatMonthLabel(activeMonth);

            // Overall budget section
            const overallInput = document.getElementById('overall-budget-input');
            const removeOverallBtn = document.getElementById('remove-overall-budget-btn');
            const overallStatusEl = document.getElementById('overall-budget-status');

            if (evaluation.overall) {
                overallInput.value = evaluation.overall.limit.toFixed(2);
                removeOverallBtn.classList.remove('hidden');
                removeOverallBtn.dataset.budgetId = evaluation.overall.id;

                const o = evaluation.overall;
                const widthPct = Math.min(o.pct, 100);
                const statusLabel = o.status === 'danger'
                    ? `<span class="badge badge-danger">Exceeded (${o.pct.toFixed(1)}%)</span>`
                    : o.status === 'warning'
                        ? `<span class="badge badge-warning">Warning &ge;80% (${o.pct.toFixed(1)}%)</span>`
                        : `<span class="badge badge-safe">On Track (${o.pct.toFixed(1)}%)</span>`;

                const alertNote = o.status === 'danger'
                    ? `<div class="budget-alert-note danger" style="margin-top:12px;"><i data-lucide="alert-octagon"></i><span>Monthly budget exceeded by <strong>${Utils.formatCurrency(Math.abs(o.remaining))}</strong>.</span></div>`
                    : o.status === 'warning'
                        ? `<div class="budget-alert-note warning" style="margin-top:12px;"><i data-lucide="alert-triangle"></i><span>You have used <strong>${o.pct.toFixed(1)}%</strong> of your monthly budget. Only ${Utils.formatCurrency(o.remaining)} remains.</span></div>`
                        : '';

                overallStatusEl.innerHTML = `
                    <div class="budget-meta-row">
                        <div>
                            <span class="text-muted">Spent:</span>
                            <strong>${Utils.formatCurrency(o.spent)}</strong>
                            <span class="text-muted">of ${Utils.formatCurrency(o.limit)}</span>
                        </div>
                        ${statusLabel}
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill ${o.status}" style="width: ${widthPct}%"></div>
                    </div>
                    <p class="kpi-sub" style="margin-top: 8px;">
                        ${o.remaining >= 0
                            ? `${Utils.formatCurrency(o.remaining)} remaining for ${Utils.formatMonthLabel(activeMonth)}`
                            : `${Utils.formatCurrency(Math.abs(o.remaining))} over monthly budget`}
                    </p>
                    ${alertNote}
                `;
            } else {
                overallInput.value = '';
                removeOverallBtn.classList.add('hidden');
                delete removeOverallBtn.dataset.budgetId;
                overallStatusEl.innerHTML = `
                    <p class="text-muted">
                        No overall budget set for ${Utils.formatMonthLabel(activeMonth)}.
                        Current spending so far: <strong>${Utils.formatCurrency(evaluation.totalMonthExpense)}</strong>.
                    </p>
                `;
            }

            // Category budgets grid
            const grid = document.getElementById('category-budgets-grid');
            const emptyEl = document.getElementById('budgets-empty-state');

            if (evaluation.categories.length === 0) {
                grid.innerHTML = '';
                emptyEl.classList.remove('hidden');
                return;
            }

            emptyEl.classList.add('hidden');
            grid.innerHTML = evaluation.categories.map((cb) => {
                const meta = Utils.getCategoryMeta('expense', cb.category);
                const widthPct = Math.min(cb.pct, 100);
                const statusBadge = cb.status === 'danger'
                    ? `<span class="badge badge-danger">${cb.pct.toFixed(0)}% Exceeded</span>`
                    : cb.status === 'warning'
                        ? `<span class="badge badge-warning">${cb.pct.toFixed(0)}% Warning</span>`
                        : `<span class="badge badge-safe">${cb.pct.toFixed(0)}%</span>`;

                const alertHtml = cb.status === 'danger'
                    ? `<div class="budget-alert-note danger"><i data-lucide="alert-octagon"></i><span>Over by ${Utils.formatCurrency(Math.abs(cb.remaining))}</span></div>`
                    : cb.status === 'warning'
                        ? `<div class="budget-alert-note warning"><i data-lucide="alert-triangle"></i><span>Exceeded 80% threshold (${Utils.formatCurrency(cb.remaining)} left)</span></div>`
                        : '';

                return `
                    <article class="budget-cat-card status-${cb.status}">
                        <div class="budget-cat-head">
                            <div class="budget-cat-title">
                                <div class="tx-cat-icon" style="background: ${meta.color}22; color: ${meta.color};">
                                    <i data-lucide="${Utils.escapeHtml(meta.icon)}"></i>
                                </div>
                                <div>
                                    <strong>${Utils.escapeHtml(cb.category)}</strong>
                                    <div class="text-muted" style="font-size: 12px;">
                                        ${Utils.formatCurrency(cb.spent)} / ${Utils.formatCurrency(cb.limit)}
                                    </div>
                                </div>
                            </div>
                            ${statusBadge}
                        </div>

                        <div class="progress-track">
                            <div class="progress-fill ${cb.status}" style="width: ${widthPct}%"></div>
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px;">
                            <span class="text-muted">
                                ${cb.remaining >= 0
                                    ? `${Utils.formatCurrency(cb.remaining)} left`
                                    : `${Utils.formatCurrency(Math.abs(cb.remaining))} over`}
                            </span>
                            <div class="row-actions">
                                <button type="button" class="icon-btn-sm js-edit-cat-budget" data-category="${Utils.escapeHtml(cb.category)}" data-limit="${cb.limit}" title="Edit limit">
                                    <i data-lucide="pencil"></i>
                                </button>
                                <button type="button" class="icon-btn-sm js-delete-cat-budget" data-id="${Utils.escapeHtml(cb.id)}" data-category="${Utils.escapeHtml(cb.category)}" title="Remove budget">
                                    <i data-lucide="trash-2"></i>
                                </button>
                            </div>
                        </div>
                        ${alertHtml}
                    </article>
                `;
            }).join('');
        }
    };
})();
