/**
 * SpendWise Transaction Management Module
 * ---------------------------------------
 * Handles filtering, sorting, table rendering, and Add/Edit transaction validation.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { CATEGORIES, Utils } = window.SpendWise;

    function populateCategorySelect(selectEl, type, selectedValue = '') {
        const list = CATEGORIES[type] || CATEGORIES.expense;
        selectEl.innerHTML = list
            .map((c) => `<option value="${Utils.escapeHtml(c.name)}">${Utils.escapeHtml(c.name)}</option>`)
            .join('');
        if (selectedValue && list.some((c) => c.name === selectedValue)) {
            selectEl.value = selectedValue;
        }
    }

    function populateFilterCategories(selectEl) {
        const all = [
            ...CATEGORIES.expense.map((c) => c.name),
            ...CATEGORIES.income.map((c) => c.name)
        ];
        const current = selectEl.value;
        selectEl.innerHTML = '<option value="all">All Categories</option>' +
            all.map((name) => `<option value="${Utils.escapeHtml(name)}">${Utils.escapeHtml(name)}</option>`).join('');
        if (current && (current === 'all' || all.includes(current))) {
            selectEl.value = current;
        }
    }

    function buildTransactionRowHtml(tx) {
        const meta = Utils.getCategoryMeta(tx.type, tx.category);
        const isIncome = tx.type === 'income';
        const sign = isIncome ? '+' : '-';
        const amountClass = isIncome ? 'text-success' : 'text-danger';

        return `
            <tr data-tx-id="${Utils.escapeHtml(tx.id)}">
                <td>
                    <div class="tx-desc-cell">
                        <div class="tx-cat-icon" style="background: ${meta.color}22; color: ${meta.color};">
                            <i data-lucide="${Utils.escapeHtml(meta.icon)}"></i>
                        </div>
                        <span class="tx-title">${Utils.escapeHtml(tx.description)}</span>
                    </div>
                </td>
                <td>${Utils.escapeHtml(tx.category)}</td>
                <td class="text-muted">${Utils.escapeHtml(Utils.formatDate(tx.date))}</td>
                <td>
                    <span class="badge ${isIncome ? 'badge-income' : 'badge-expense'}">
                        ${isIncome ? 'Income' : 'Expense'}
                    </span>
                </td>
                <td class="text-right ${amountClass}" style="font-weight: 700;">
                    ${sign}${Utils.escapeHtml(Utils.formatCurrency(tx.amount))}
                </td>
                <td class="text-right">
                    <div class="row-actions">
                        <button type="button" class="icon-btn-sm js-edit-tx" data-id="${Utils.escapeHtml(tx.id)}" title="Edit transaction" aria-label="Edit transaction">
                            <i data-lucide="pencil"></i>
                        </button>
                        <button type="button" class="icon-btn-sm js-delete-tx" data-id="${Utils.escapeHtml(tx.id)}" title="Delete transaction" aria-label="Delete transaction">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }

    function filterAndSortTransactions(transactions, activeMonth) {
        const search = (document.getElementById('tx-search-input').value || '').trim().toLowerCase();
        const typeFilter = document.getElementById('tx-filter-type').value;
        const catFilter = document.getElementById('tx-filter-category').value;
        const scopeFilter = document.getElementById('tx-filter-scope').value;
        const sortBy = document.getElementById('tx-sort-by').value;

        const filtered = transactions.filter((tx) => {
            if (scopeFilter === 'selected-month' && !(tx.date || '').startsWith(activeMonth)) {
                return false;
            }
            if (typeFilter !== 'all' && tx.type !== typeFilter) {
                return false;
            }
            if (catFilter !== 'all' && tx.category !== catFilter) {
                return false;
            }
            if (search) {
                const hay = `${tx.description} ${tx.category}`.toLowerCase();
                if (!hay.includes(search)) return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            if (sortBy === 'date-asc') return (a.date || '').localeCompare(b.date || '');
            if (sortBy === 'amount-desc') return Number(b.amount) - Number(a.amount);
            if (sortBy === 'amount-asc') return Number(a.amount) - Number(b.amount);
            return (b.date || '').localeCompare(a.date || '');
        });

        return filtered;
    }

    window.SpendWise.Transactions = {
        initModal(onSaveTransaction) {
            const form = document.getElementById('tx-form');
            const typeInput = document.getElementById('tx-type-input');
            const btnExpense = document.getElementById('tx-type-expense');
            const btnIncome = document.getElementById('tx-type-income');
            const categorySelect = document.getElementById('tx-category');

            function setType(type, selectedCategory = '') {
                typeInput.value = type;
                btnExpense.classList.toggle('active', type === 'expense');
                btnIncome.classList.toggle('active', type === 'income');
                populateCategorySelect(categorySelect, type, selectedCategory);
            }

            btnExpense.addEventListener('click', () => setType('expense'));
            btnIncome.addEventListener('click', () => setType('income'));

            this._setModalType = setType;

            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                ['tx-amount-error', 'tx-date-error', 'tx-category-error', 'tx-description-error'].forEach((id) => {
                    document.getElementById(id).textContent = '';
                });
                form.querySelectorAll('.input-invalid').forEach((el) => el.classList.remove('input-invalid'));

                const editId = document.getElementById('tx-edit-id').value;
                const type = typeInput.value;
                const amountVal = parseFloat(document.getElementById('tx-amount').value);
                const dateVal = document.getElementById('tx-date').value;
                const categoryVal = categorySelect.value;
                const descVal = document.getElementById('tx-description').value.trim();

                let valid = true;
                if (!Number.isFinite(amountVal) || amountVal <= 0) {
                    document.getElementById('tx-amount').classList.add('input-invalid');
                    document.getElementById('tx-amount-error').textContent = 'Enter a valid amount greater than 0.';
                    valid = false;
                }
                if (!dateVal) {
                    document.getElementById('tx-date').classList.add('input-invalid');
                    document.getElementById('tx-date-error').textContent = 'Please select a date.';
                    valid = false;
                }
                if (!categoryVal) {
                    document.getElementById('tx-category').classList.add('input-invalid');
                    document.getElementById('tx-category-error').textContent = 'Select a category.';
                    valid = false;
                }
                if (!descVal) {
                    document.getElementById('tx-description').classList.add('input-invalid');
                    document.getElementById('tx-description-error').textContent = 'Please enter a short description.';
                    valid = false;
                }
                if (!valid) return;

                const submitBtn = document.getElementById('tx-submit-btn');
                submitBtn.disabled = true;
                try {
                    await onSaveTransaction(editId || null, {
                        type,
                        amount: amountVal,
                        date: dateVal,
                        category: categoryVal,
                        description: descVal
                    });
                } finally {
                    submitBtn.disabled = false;
                }
            });
        },

        openAddModal(defaultDate) {
            document.getElementById('tx-modal-title').textContent = 'Add Transaction';
            document.getElementById('tx-submit-btn').textContent = 'Save Transaction';
            document.getElementById('tx-edit-id').value = '';
            document.getElementById('tx-amount').value = '';
            document.getElementById('tx-date').value = defaultDate || Utils.getTodayISO();
            document.getElementById('tx-description').value = '';
            ['tx-amount-error', 'tx-date-error', 'tx-category-error', 'tx-description-error'].forEach((id) => {
                document.getElementById(id).textContent = '';
            });
            document.getElementById('tx-form').querySelectorAll('.input-invalid').forEach((el) => el.classList.remove('input-invalid'));
            this._setModalType('expense');
            document.getElementById('tx-modal').classList.remove('hidden');
            document.getElementById('tx-amount').focus();
        },

        openEditModal(tx) {
            document.getElementById('tx-modal-title').textContent = 'Edit Transaction';
            document.getElementById('tx-submit-btn').textContent = 'Update Transaction';
            document.getElementById('tx-edit-id').value = tx.id;
            document.getElementById('tx-amount').value = Number(tx.amount).toFixed(2);
            document.getElementById('tx-date').value = tx.date;
            document.getElementById('tx-description').value = tx.description;
            ['tx-amount-error', 'tx-date-error', 'tx-category-error', 'tx-description-error'].forEach((id) => {
                document.getElementById(id).textContent = '';
            });
            document.getElementById('tx-form').querySelectorAll('.input-invalid').forEach((el) => el.classList.remove('input-invalid'));
            this._setModalType(tx.type, tx.category);
            document.getElementById('tx-modal').classList.remove('hidden');
        },

        renderRecent(transactions, activeMonth) {
            const tbody = document.getElementById('recent-transactions-body');
            const emptyEl = document.getElementById('recent-transactions-empty');
            const periodEl = document.getElementById('recent-tx-period');
            if (periodEl) periodEl.textContent = Utils.formatMonthLabel(activeMonth);

            const monthTxs = transactions
                .filter((t) => (t.date || '').startsWith(activeMonth))
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                .slice(0, 6);

            if (monthTxs.length === 0) {
                tbody.innerHTML = '';
                emptyEl.classList.remove('hidden');
            } else {
                emptyEl.classList.add('hidden');
                tbody.innerHTML = monthTxs.map(buildTransactionRowHtml).join('');
            }
        },

        renderTable(transactions, activeMonth) {
            populateFilterCategories(document.getElementById('tx-filter-category'));
            const filtered = filterAndSortTransactions(transactions, activeMonth);

            const tbody = document.getElementById('transactions-table-body');
            const emptyEl = document.getElementById('transactions-empty-state');

            if (filtered.length === 0) {
                tbody.innerHTML = '';
                emptyEl.classList.remove('hidden');
            } else {
                emptyEl.classList.add('hidden');
                tbody.innerHTML = filtered.map(buildTransactionRowHtml).join('');
            }

            // Summary strip
            let income = 0;
            let expense = 0;
            filtered.forEach((tx) => {
                if (tx.type === 'income') income += Number(tx.amount);
                else expense += Number(tx.amount);
            });
            const net = income - expense;

            document.getElementById('tx-summary-count').textContent =
                `${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`;
            document.getElementById('tx-summary-income').textContent = Utils.formatCurrency(income);
            document.getElementById('tx-summary-expense').textContent = Utils.formatCurrency(expense);
            const netEl = document.getElementById('tx-summary-net');
            netEl.textContent = `${net >= 0 ? '+' : '-'}${Utils.formatCurrency(Math.abs(net))}`;
            netEl.className = net >= 0 ? 'text-success' : 'text-danger';
        }
    };
})();
