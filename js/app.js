/**
 * SpendWise Main Application Controller
 * -------------------------------------
 * Coordinates Auth, State, Navigation, Dashboard KPIs, Modals, and Toasts.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { CONFIG, Utils, Storage, Auth, Transactions, Budgets, Insights, Charts, Reports } = window.SpendWise;

    const VIEW_META = {
        dashboard: {
            title: 'Dashboard',
            subtitle: 'Overview of your income, expenses, and budgets'
        },
        transactions: {
            title: 'Transactions',
            subtitle: 'Add, edit, search, and filter all income and expenses'
        },
        budgets: {
            title: 'Budget Management',
            subtitle: 'Set monthly & category caps with proactive 80% alerts'
        },
        insights: {
            title: 'AI Smart Insights',
            subtitle: 'Statistical spending analysis, month-end prediction & savings tips'
        },
        reports: {
            title: 'Reports & Export',
            subtitle: 'Monthly summaries, category breakdowns, and CSV downloads'
        }
    };

    const state = {
        user: null,
        activeView: 'dashboard',
        activeMonth: Utils.getCurrentMonth(),
        transactions: [],
        budgets: [],
        confirmCallback: null
    };

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const iconMap = {
            success: 'check-circle-2',
            error: 'x-circle',
            warning: 'alert-triangle',
            info: 'info'
        };
        toast.innerHTML = `
            <i data-lucide="${iconMap[type] || 'info'}"></i>
            <span>${Utils.escapeHtml(message)}</span>
        `;
        container.appendChild(toast);
        if (window.lucide) window.lucide.createIcons();

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(12px)';
            toast.style.transition = 'all 0.2s ease';
            setTimeout(() => toast.remove(), 220);
        }, 3600);
    }

    function openConfirmModal({ title, message, okLabel = 'Delete', onConfirm }) {
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        document.getElementById('confirm-ok-btn').textContent = okLabel;
        state.confirmCallback = onConfirm;
        document.getElementById('confirm-modal').classList.remove('hidden');
    }

    function closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    }

    function setSidebarOpen(open) {
        document.getElementById('sidebar').classList.toggle('open', open);
        document.getElementById('sidebar-backdrop').classList.toggle('open', open);
    }

    function switchView(viewName) {
        state.activeView = viewName;
        document.querySelectorAll('.nav-item').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });
        document.querySelectorAll('.view').forEach((sec) => {
            sec.classList.toggle('hidden', sec.id !== `view-${viewName}`);
            sec.classList.toggle('active', sec.id === `view-${viewName}`);
        });
        const meta = VIEW_META[viewName] || VIEW_META.dashboard;
        document.getElementById('page-title').textContent = meta.title;
        document.getElementById('page-subtitle').textContent = meta.subtitle;
        setSidebarOpen(false);
        renderAll();
    }

    function renderDashboardKpis(budgetEval) {
        const monthTxs = state.transactions.filter((t) => (t.date || '').startsWith(state.activeMonth));
        const monthIncome = monthTxs
            .filter((t) => t.type === 'income')
            .reduce((s, t) => s + Number(t.amount), 0);
        const monthExpense = monthTxs
            .filter((t) => t.type === 'expense')
            .reduce((s, t) => s + Number(t.amount), 0);

        const allIncome = state.transactions
            .filter((t) => t.type === 'income')
            .reduce((s, t) => s + Number(t.amount), 0);
        const allExpense = state.transactions
            .filter((t) => t.type === 'expense')
            .reduce((s, t) => s + Number(t.amount), 0);
        const balance = allIncome - allExpense;

        const prevMonth = Utils.shiftMonth(state.activeMonth, -1);
        const prevIncome = state.transactions
            .filter((t) => t.type === 'income' && (t.date || '').startsWith(prevMonth))
            .reduce((s, t) => s + Number(t.amount), 0);
        const prevExpense = state.transactions
            .filter((t) => t.type === 'expense' && (t.date || '').startsWith(prevMonth))
            .reduce((s, t) => s + Number(t.amount), 0);

        document.getElementById('kpi-income').textContent = Utils.formatCurrency(monthIncome);
        document.getElementById('kpi-income-sub').textContent = prevIncome > 0
            ? `${((monthIncome - prevIncome) / prevIncome * 100).toFixed(1)}% vs ${Utils.formatMonthShort(prevMonth)}`
            : `For ${Utils.formatMonthLabel(state.activeMonth)}`;

        document.getElementById('kpi-expense').textContent = Utils.formatCurrency(monthExpense);
        document.getElementById('kpi-expense-sub').textContent = prevExpense > 0
            ? `${((monthExpense - prevExpense) / prevExpense * 100).toFixed(1)}% vs ${Utils.formatMonthShort(prevMonth)}`
            : `For ${Utils.formatMonthLabel(state.activeMonth)}`;

        const balanceEl = document.getElementById('kpi-balance');
        balanceEl.textContent = `${balance < 0 ? '-' : ''}${Utils.formatCurrency(Math.abs(balance))}`;
        balanceEl.className = `kpi-value ${balance < 0 ? 'text-danger' : ''}`;
        const monthNet = monthIncome - monthExpense;
        document.getElementById('kpi-balance-sub').textContent =
            `Month net: ${monthNet >= 0 ? '+' : '-'}${Utils.formatCurrency(Math.abs(monthNet))}`;

        const budgetEl = document.getElementById('kpi-budget');
        const budgetSubEl = document.getElementById('kpi-budget-sub');
        const budgetBarEl = document.getElementById('kpi-budget-bar');

        if (budgetEval.overall) {
            const o = budgetEval.overall;
            budgetEl.textContent = Utils.formatCurrency(o.limit);
            budgetSubEl.textContent = o.remaining >= 0
                ? `${Utils.formatCurrency(o.remaining)} remaining (${o.pct.toFixed(0)}% used)`
                : `Exceeded by ${Utils.formatCurrency(Math.abs(o.remaining))} (${o.pct.toFixed(0)}%)`;
            budgetBarEl.style.width = `${Math.min(o.pct, 100)}%`;
            budgetBarEl.className = `progress-fill ${o.status}`;
        } else {
            budgetEl.textContent = 'Not Set';
            budgetSubEl.textContent = 'Configure in Budgets tab';
            budgetBarEl.style.width = '0%';
            budgetBarEl.className = 'progress-fill';
        }
    }

    function renderAll() {
        if (!state.user) return;

        const isDemo = Storage.getMode() === 'demo';
        document.getElementById('sidebar-demo-box').classList.toggle('hidden', !isDemo);
        document.getElementById('demo-banner').classList.toggle('hidden', !isDemo);
        const emptySampleBtn = document.getElementById('empty-sample-btn');
        if (emptySampleBtn) emptySampleBtn.classList.toggle('hidden', !isDemo);

        const budgetEval = Budgets.evaluate(state.transactions, state.budgets, state.activeMonth);

        renderDashboardKpis(budgetEval);
        Budgets.renderDashboardAlerts(budgetEval);
        Charts.renderDashboardCharts(state.transactions, state.activeMonth);
        Transactions.renderRecent(state.transactions, state.activeMonth);
        Transactions.renderTable(state.transactions, state.activeMonth);
        Budgets.renderView(budgetEval, state.activeMonth);

        const insightsData = Insights.analyze(state.transactions, budgetEval, state.activeMonth);
        Insights.renderView(insightsData, budgetEval);
        Reports.renderView(state.transactions, budgetEval, state.activeMonth);

        if (window.lucide) {
            window.lucide.createIcons();
        }
    }

    async function loadUserData() {
        const [transactions, budgets] = await Promise.all([
            Storage.getTransactions(state.user.id),
            Storage.getBudgets(state.user.id)
        ]);
        state.transactions = transactions;
        state.budgets = budgets;
        renderAll();
    }

    async function handleAuthenticated(user, meta = {}) {
        state.user = user;
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('app-shell').classList.remove('hidden');

        // Populate sidebar user profile
        const displayName = user.name || user.email.split('@')[0];
        const initials = displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0].toUpperCase())
            .join('') || 'SW';

        document.getElementById('user-avatar').textContent = initials;
        document.getElementById('user-name').textContent = displayName;
        document.getElementById('user-email').textContent = user.email;

        document.getElementById('active-month-input').value = state.activeMonth;

        try {
            await loadUserData();
            if (meta.isQuickDemo) {
                showToast('Signed into Demo Mode with sample data.', 'info');
            }
        } catch (err) {
            showToast(err.message || 'Failed to load financial records.', 'error');
        }
    }

    function handleSignedOut() {
        state.user = null;
        state.transactions = [];
        state.budgets = [];
        document.getElementById('app-shell').classList.add('hidden');
        document.getElementById('auth-screen').classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
    }

    function wireEvents() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach((btn) => {
            btn.addEventListener('click', () => switchView(btn.dataset.view));
        });

        document.getElementById('mobile-menu-btn').addEventListener('click', () => setSidebarOpen(true));
        document.getElementById('sidebar-close-btn').addEventListener('click', () => setSidebarOpen(false));
        document.getElementById('sidebar-backdrop').addEventListener('click', () => setSidebarOpen(false));

        // Month selector
        const monthInput = document.getElementById('active-month-input');
        monthInput.addEventListener('change', () => {
            if (/^\d{4}-\d{2}$/.test(monthInput.value)) {
                state.activeMonth = monthInput.value;
                renderAll();
            }
        });

        document.getElementById('prev-month-btn').addEventListener('click', () => {
            state.activeMonth = Utils.shiftMonth(state.activeMonth, -1);
            monthInput.value = state.activeMonth;
            renderAll();
        });

        document.getElementById('next-month-btn').addEventListener('click', () => {
            state.activeMonth = Utils.shiftMonth(state.activeMonth, 1);
            monthInput.value = state.activeMonth;
            renderAll();
        });

        // Logout
        document.getElementById('logout-btn').addEventListener('click', async () => {
            try {
                await Storage.logout();
                handleSignedOut();
                showToast('You have been logged out.', 'info');
            } catch (err) {
                showToast(err.message || 'Logout failed.', 'error');
            }
        });

        // Open Add Transaction buttons
        const openAdd = () => {
            const defaultDate = state.activeMonth === Utils.getCurrentMonth()
                ? Utils.getTodayISO()
                : `${state.activeMonth}-01`;
            Transactions.openAddModal(defaultDate);
        };
        document.getElementById('open-add-tx-btn').addEventListener('click', openAdd);
        document.getElementById('empty-add-tx-btn').addEventListener('click', openAdd);
        document.getElementById('insights-add-tx-btn').addEventListener('click', openAdd);
        document.getElementById('view-all-tx-btn').addEventListener('click', () => switchView('transactions'));

        // Transaction Modal save
        Transactions.initModal(async (editId, payload) => {
            try {
                if (editId) {
                    const updated = await Storage.updateTransaction(state.user.id, editId, payload);
                    state.transactions = state.transactions.map((t) => (t.id === editId ? updated : t));
                    showToast('Transaction updated.', 'success');
                } else {
                    const created = await Storage.addTransaction(state.user.id, payload);
                    state.transactions.unshift(created);
                    showToast('Transaction added.', 'success');
                }
                closeModal('tx-modal');
                renderAll();
            } catch (err) {
                showToast(err.message || 'Could not save transaction.', 'error');
            }
        });

        // Modal close triggers
        document.getElementById('tx-modal-close').addEventListener('click', () => closeModal('tx-modal'));
        document.getElementById('tx-cancel-btn').addEventListener('click', () => closeModal('tx-modal'));
        document.getElementById('confirm-close-btn').addEventListener('click', () => closeModal('confirm-modal'));
        document.getElementById('confirm-cancel-btn').addEventListener('click', () => closeModal('confirm-modal'));
        document.querySelectorAll('[data-close-modal]').forEach((backdrop) => {
            backdrop.addEventListener('click', () => closeModal(backdrop.dataset.closeModal));
        });

        document.getElementById('confirm-ok-btn').addEventListener('click', async () => {
            if (typeof state.confirmCallback === 'function') {
                const cb = state.confirmCallback;
                state.confirmCallback = null;
                closeModal('confirm-modal');
                await cb();
            }
        });

        // Delegated actions for Transaction tables & Alerts
        document.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.js-edit-tx');
            if (editBtn) {
                const tx = state.transactions.find((t) => t.id === editBtn.dataset.id);
                if (tx) Transactions.openEditModal(tx);
                return;
            }

            const deleteBtn = e.target.closest('.js-delete-tx');
            if (deleteBtn) {
                const tx = state.transactions.find((t) => t.id === deleteBtn.dataset.id);
                if (!tx) return;
                openConfirmModal({
                    title: 'Delete Transaction',
                    message: `Delete "${tx.description}" (${Utils.formatCurrency(tx.amount)})? This action cannot be undone.`,
                    okLabel: 'Delete',
                    onConfirm: async () => {
                        try {
                            await Storage.deleteTransaction(state.user.id, tx.id);
                            state.transactions = state.transactions.filter((t) => t.id !== tx.id);
                            renderAll();
                            showToast('Transaction deleted.', 'success');
                        } catch (err) {
                            showToast(err.message || 'Failed to delete transaction.', 'error');
                        }
                    }
                });
                return;
            }

            const goBudgets = e.target.closest('.js-go-budgets');
            if (goBudgets) {
                switchView('budgets');
                return;
            }

            const editCatBudget = e.target.closest('.js-edit-cat-budget');
            if (editCatBudget) {
                document.getElementById('budget-category-select').value = editCatBudget.dataset.category;
                const limitInput = document.getElementById('budget-limit-input');
                limitInput.value = Number(editCatBudget.dataset.limit).toFixed(2);
                limitInput.focus();
                return;
            }

            const delCatBudget = e.target.closest('.js-delete-cat-budget');
            if (delCatBudget) {
                const budgetId = delCatBudget.dataset.id;
                const catName = delCatBudget.dataset.category;
                openConfirmModal({
                    title: 'Remove Category Budget',
                    message: `Remove the ${catName} budget for ${Utils.formatMonthLabel(state.activeMonth)}?`,
                    okLabel: 'Remove',
                    onConfirm: async () => {
                        try {
                            await Storage.deleteBudget(state.user.id, budgetId);
                            state.budgets = state.budgets.filter((b) => b.id !== budgetId);
                            renderAll();
                            showToast(`${catName} budget removed.`, 'success');
                        } catch (err) {
                            showToast(err.message || 'Could not remove budget.', 'error');
                        }
                    }
                });
            }
        });

        // Transaction Search & Filters
        ['tx-search-input', 'tx-filter-type', 'tx-filter-category', 'tx-filter-scope', 'tx-sort-by'].forEach((id) => {
            const el = document.getElementById(id);
            const evt = id === 'tx-search-input' ? 'input' : 'change';
            el.addEventListener(evt, () => Transactions.renderTable(state.transactions, state.activeMonth));
        });

        document.getElementById('tx-reset-filters-btn').addEventListener('click', () => {
            document.getElementById('tx-search-input').value = '';
            document.getElementById('tx-filter-type').value = 'all';
            document.getElementById('tx-filter-category').value = 'all';
            document.getElementById('tx-filter-scope').value = 'selected-month';
            document.getElementById('tx-sort-by').value = 'date-desc';
            Transactions.renderTable(state.transactions, state.activeMonth);
            if (window.lucide) window.lucide.createIcons();
        });

        // Overall Monthly Budget Form
        document.getElementById('overall-budget-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const input = document.getElementById('overall-budget-input');
            const errEl = document.getElementById('overall-budget-error');
            errEl.textContent = '';
            input.classList.remove('input-invalid');

            const val = parseFloat(input.value);
            if (!Number.isFinite(val) || val <= 0) {
                input.classList.add('input-invalid');
                errEl.textContent = 'Enter a budget amount greater than 0.';
                return;
            }

            try {
                const saved = await Storage.upsertBudget(state.user.id, {
                    month: state.activeMonth,
                    category: CONFIG.OVERALL_BUDGET_KEY,
                    limit_amount: val
                });
                const idx = state.budgets.findIndex((b) => b.id === saved.id || (b.month === saved.month && b.category === saved.category));
                if (idx >= 0) state.budgets[idx] = saved;
                else state.budgets.push(saved);

                renderAll();
                showToast('Monthly budget saved.', 'success');
            } catch (err) {
                showToast(err.message || 'Could not save monthly budget.', 'error');
            }
        });

        document.getElementById('remove-overall-budget-btn').addEventListener('click', async (e) => {
            const budgetId = e.currentTarget.dataset.budgetId;
            if (!budgetId) return;
            try {
                await Storage.deleteBudget(state.user.id, budgetId);
                state.budgets = state.budgets.filter((b) => b.id !== budgetId);
                renderAll();
                showToast('Monthly budget cleared.', 'info');
            } catch (err) {
                showToast(err.message || 'Could not remove monthly budget.', 'error');
            }
        });

        // Category Budget Form
        document.getElementById('category-budget-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const catSelect = document.getElementById('budget-category-select');
            const limitInput = document.getElementById('budget-limit-input');
            const errEl = document.getElementById('category-budget-error');
            errEl.textContent = '';
            limitInput.classList.remove('input-invalid');

            const val = parseFloat(limitInput.value);
            if (!Number.isFinite(val) || val <= 0) {
                limitInput.classList.add('input-invalid');
                errEl.textContent = 'Enter a valid limit greater than 0.';
                return;
            }

            try {
                const saved = await Storage.upsertBudget(state.user.id, {
                    month: state.activeMonth,
                    category: catSelect.value,
                    limit_amount: val
                });
                const idx = state.budgets.findIndex((b) => b.id === saved.id || (b.month === saved.month && b.category === saved.category));
                if (idx >= 0) state.budgets[idx] = saved;
                else state.budgets.push(saved);

                limitInput.value = '';
                renderAll();
                showToast(`Budget saved for ${saved.category}.`, 'success');
            } catch (err) {
                showToast(err.message || 'Could not save category budget.', 'error');
            }
        });

        // Copy Previous Month Budgets
        document.getElementById('copy-prev-budgets-btn').addEventListener('click', async () => {
            const prevMonth = Utils.shiftMonth(state.activeMonth, -1);
            const prevBudgets = state.budgets.filter((b) => b.month === prevMonth);
            if (prevBudgets.length === 0) {
                showToast(`No budgets found in ${Utils.formatMonthLabel(prevMonth)}.`, 'warning');
                return;
            }
            try {
                for (const pb of prevBudgets) {
                    const saved = await Storage.upsertBudget(state.user.id, {
                        month: state.activeMonth,
                        category: pb.category,
                        limit_amount: pb.limit_amount
                    });
                    const idx = state.budgets.findIndex((b) => b.id === saved.id || (b.month === saved.month && b.category === saved.category));
                    if (idx >= 0) state.budgets[idx] = saved;
                    else state.budgets.push(saved);
                }
                renderAll();
                showToast(`Copied ${prevBudgets.length} budget(s) from ${Utils.formatMonthShort(prevMonth)}.`, 'success');
            } catch (err) {
                showToast(err.message || 'Failed to copy budgets.', 'error');
            }
        });

        // CSV Exports
        document.getElementById('export-month-csv-btn').addEventListener('click', () => {
            const ok = Reports.exportTransactionsCsv(state.transactions, state.activeMonth);
            showToast(
                ok ? `Downloaded CSV for ${Utils.formatMonthLabel(state.activeMonth)}.` : 'No transactions in selected month to export.',
                ok ? 'success' : 'warning'
            );
        });

        document.getElementById('export-all-csv-btn').addEventListener('click', () => {
            const ok = Reports.exportTransactionsCsv(state.transactions, null);
            showToast(
                ok ? 'Downloaded all transactions CSV.' : 'No transactions available to export.',
                ok ? 'success' : 'warning'
            );
        });

        document.getElementById('export-summary-csv-btn').addEventListener('click', () => {
            const ok = Reports.exportSummaryCsv(state.transactions);
            showToast(
                ok ? 'Downloaded monthly summary CSV.' : 'No monthly data available to export.',
                ok ? 'success' : 'warning'
            );
        });

        // Demo Data Controls
        const handleLoadSample = async () => {
            if (Storage.getMode() !== 'demo' || !state.user) return;
            Storage.loadSampleData(state.user.id);
            await loadUserData();
            showToast('Sample dataset loaded for Demo Mode.', 'success');
        };
        document.getElementById('load-sample-btn').addEventListener('click', handleLoadSample);
        document.getElementById('banner-sample-btn').addEventListener('click', handleLoadSample);
        document.getElementById('empty-sample-btn').addEventListener('click', handleLoadSample);

        document.getElementById('clear-demo-data-btn').addEventListener('click', () => {
            if (Storage.getMode() !== 'demo' || !state.user) return;
            openConfirmModal({
                title: 'Clear Demo Data',
                message: 'Remove all transactions and budgets from your current Demo Mode account?',
                okLabel: 'Clear All',
                onConfirm: async () => {
                    Storage.clearDemoData(state.user.id);
                    await loadUserData();
                    showToast('All demo data cleared.', 'info');
                }
            });
        });

        // Keyboard Escape closes modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal('tx-modal');
                closeModal('confirm-modal');
            }
        });
    }

    async function bootstrap() {
        Storage.init();
        Auth.init(handleAuthenticated);
        wireEvents();

        const existingUser = await Storage.getSessionUser();
        if (existingUser) {
            await handleAuthenticated(existingUser);
        } else {
            handleSignedOut();
        }
    }

    document.addEventListener('DOMContentLoaded', bootstrap);
})();
