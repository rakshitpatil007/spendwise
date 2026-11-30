/**
 * SpendWise Analytics Charts (Chart.js)
 * -------------------------------------
 * Renders the Monthly Income vs Spending bar chart and Category Doughnut chart.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { Utils } = window.SpendWise;

    let monthlyChartInstance = null;
    let categoryChartInstance = null;

    function getLastNMonths(endMonth, n) {
        const months = [];
        for (let i = n - 1; i >= 0; i--) {
            months.push(Utils.shiftMonth(endMonth, -i));
        }
        return months;
    }

    window.SpendWise.Charts = {
        renderDashboardCharts(transactions, activeMonth) {
            this.renderMonthlyChart(transactions, activeMonth);
            this.renderCategoryChart(transactions, activeMonth);
        },

        renderMonthlyChart(transactions, activeMonth) {
            const canvas = document.getElementById('monthly-chart');
            const emptyEl = document.getElementById('monthly-chart-empty');
            const periodEl = document.getElementById('monthly-chart-period');
            if (periodEl) periodEl.textContent = Utils.formatMonthShort(activeMonth);

            const months = getLastNMonths(activeMonth, 6);
            const incomeData = months.map((m) =>
                transactions
                    .filter((t) => t.type === 'income' && (t.date || '').startsWith(m))
                    .reduce((s, t) => s + Number(t.amount), 0)
            );
            const expenseData = months.map((m) =>
                transactions
                    .filter((t) => t.type === 'expense' && (t.date || '').startsWith(m))
                    .reduce((s, t) => s + Number(t.amount), 0)
            );

            const hasAny = incomeData.some((v) => v > 0) || expenseData.some((v) => v > 0);
            if (!hasAny || !window.Chart) {
                if (monthlyChartInstance) {
                    monthlyChartInstance.destroy();
                    monthlyChartInstance = null;
                }
                emptyEl.classList.remove('hidden');
                if (!window.Chart && hasAny) {
                    emptyEl.querySelector('p').textContent = 'Chart.js failed to load from CDN.';
                } else {
                    emptyEl.querySelector('p').textContent = 'Add transactions to visualize monthly trends.';
                }
                return;
            }

            emptyEl.classList.add('hidden');
            const labels = months.map((m) => Utils.formatMonthShort(m));

            if (monthlyChartInstance) {
                monthlyChartInstance.data.labels = labels;
                monthlyChartInstance.data.datasets[0].data = incomeData;
                monthlyChartInstance.data.datasets[1].data = expenseData;
                monthlyChartInstance.update();
                return;
            }

            monthlyChartInstance = new window.Chart(canvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Income',
                            data: incomeData,
                            backgroundColor: 'rgba(16, 185, 129, 0.78)',
                            borderColor: '#10b981',
                            borderWidth: 1,
                            borderRadius: 6,
                            barPercentage: 0.65
                        },
                        {
                            label: 'Expenses',
                            data: expenseData,
                            backgroundColor: 'rgba(124, 58, 237, 0.82)',
                            borderColor: '#8b5cf6',
                            borderWidth: 1,
                            borderRadius: 6,
                            barPercentage: 0.65
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: {
                            labels: { color: '#cbd5e1', usePointStyle: true, boxWidth: 8 }
                        },
                        tooltip: {
                            backgroundColor: '#0f172a',
                            borderColor: 'rgba(148, 163, 184, 0.25)',
                            borderWidth: 1,
                            titleColor: '#f8fafc',
                            bodyColor: '#cbd5e1',
                            callbacks: {
                                label: (ctx) => `${ctx.dataset.label}: ${Utils.formatCurrency(ctx.parsed.y)}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: { color: '#94a3b8' }
                        },
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(148, 163, 184, 0.09)' },
                            ticks: {
                                color: '#94a3b8',
                                callback: (val) => '$' + val.toLocaleString()
                            }
                        }
                    }
                }
            });
        },

        renderCategoryChart(transactions, activeMonth) {
            const canvas = document.getElementById('category-chart');
            const emptyEl = document.getElementById('category-chart-empty');
            const legendEl = document.getElementById('category-legend');

            const catTotals = {};
            transactions.forEach((tx) => {
                if (tx.type === 'expense' && (tx.date || '').startsWith(activeMonth)) {
                    catTotals[tx.category] = (catTotals[tx.category] || 0) + Number(tx.amount);
                }
            });

            const entries = Object.entries(catTotals)
                .map(([category, total]) => ({
                    category,
                    total,
                    color: Utils.getCategoryMeta('expense', category).color
                }))
                .sort((a, b) => b.total - a.total);

            if (entries.length === 0 || !window.Chart) {
                if (categoryChartInstance) {
                    categoryChartInstance.destroy();
                    categoryChartInstance = null;
                }
                legendEl.innerHTML = '';
                emptyEl.classList.remove('hidden');
                return;
            }

            emptyEl.classList.add('hidden');
            const grandTotal = entries.reduce((s, e) => s + e.total, 0);

            legendEl.innerHTML = entries.slice(0, 6).map((e) => {
                const pct = ((e.total / grandTotal) * 100).toFixed(1);
                return `
                    <div class="legend-item">
                        <span class="legend-label">
                            <span class="legend-dot" style="background:${e.color};"></span>
                            <span>${Utils.escapeHtml(e.category)}</span>
                        </span>
                        <span style="font-weight:600;">${pct}%</span>
                    </div>
                `;
            }).join('');

            const labels = entries.map((e) => e.category);
            const data = entries.map((e) => e.total);
            const colors = entries.map((e) => e.color);

            if (categoryChartInstance) {
                categoryChartInstance.data.labels = labels;
                categoryChartInstance.data.datasets[0].data = data;
                categoryChartInstance.data.datasets[0].backgroundColor = colors;
                categoryChartInstance.update();
                return;
            }

            categoryChartInstance = new window.Chart(canvas.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data,
                        backgroundColor: colors,
                        borderColor: '#111827',
                        borderWidth: 2,
                        hoverOffset: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '66%',
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: '#0f172a',
                            borderColor: 'rgba(148, 163, 184, 0.25)',
                            borderWidth: 1,
                            callbacks: {
                                label: (ctx) => {
                                    const pct = ((ctx.parsed / grandTotal) * 100).toFixed(1);
                                    return `${ctx.label}: ${Utils.formatCurrency(ctx.parsed)} (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }
    };
})();
