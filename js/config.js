/**
 * SpendWise Configuration & Constants
 * -----------------------------------
 * To connect your own Supabase project:
 * 1. Create a project at https://supabase.com
 * 2. Run `supabase/schema.sql` in the Supabase SQL Editor
 * 3. Paste your Project URL and Publishable (anon) Key below
 *
 * SECURITY:
 * Only use your public Project URL and Publishable (anon) key in frontend code.
 * Data access is protected per user by PostgreSQL Row Level Security (RLS).
 *
 * If credentials are left as placeholders, SpendWise automatically runs in
 * clearly labelled Demo Mode using browser LocalStorage.
 */

window.SpendWise = window.SpendWise || {};

window.SpendWise.CONFIG = {
    SUPABASE_URL: 'https://vttrcpnovemhjjwzopre.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_x9M8NwnP1HwRF0PYOOrjqw_xmoameQ0',
    OVERALL_BUDGET_KEY: '__OVERALL__',
    CURRENCY_LOCALE: 'en-IN',
    CURRENCY_CODE: 'INR',
    DEMO_EMAIL: 'demo@spendwise.app',
    DEMO_NAME: 'Alex Morgan'
};

window.SpendWise.CATEGORIES = {
    expense: [
        { name: 'Food & Dining', icon: 'utensils', color: '#8b5cf6' },
        { name: 'Housing & Rent', icon: 'home', color: '#3b82f6' },
        { name: 'Transportation', icon: 'car', color: '#06b6d4' },
        { name: 'Utilities & Bills', icon: 'zap', color: '#f59e0b' },
        { name: 'Shopping', icon: 'shopping-bag', color: '#ec4899' },
        { name: 'Entertainment', icon: 'film', color: '#a855f7' },
        { name: 'Healthcare', icon: 'heart-pulse', color: '#ef4444' },
        { name: 'Education', icon: 'graduation-cap', color: '#14b8a6' },
        { name: 'Subscriptions', icon: 'repeat', color: '#6366f1' },
        { name: 'Other Expense', icon: 'circle-dot', color: '#64748b' }
    ],
    income: [
        { name: 'Salary', icon: 'briefcase', color: '#10b981' },
        { name: 'Freelance', icon: 'laptop', color: '#3b82f6' },
        { name: 'Investments', icon: 'trending-up', color: '#8b5cf6' },
        { name: 'Allowance / Scholarship', icon: 'award', color: '#06b6d4' },
        { name: 'Gift / Bonus', icon: 'gift', color: '#f59e0b' },
        { name: 'Other Income', icon: 'plus-circle', color: '#64748b' }
    ]
};

window.SpendWise.Utils = {
    isValidSupabaseKey(rawKey) {
        if (typeof rawKey !== 'string') return false;
        const key = rawKey.trim();
        if (!key || key.includes('YOUR_SUPABASE_ANON_KEY')) return false;

        // New-style Supabase publishable keys (e.g. sb_publishable_...)
        const isPublishableKey = /^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key);
        // Legacy Supabase anon JWT keys (header.payload.signature)
        const isLegacyAnonJwt = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key);

        return isPublishableKey || isLegacyAnonJwt;
    },

    isSupabaseConfigured() {
        const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.SpendWise.CONFIG;
        const cleanUrl = typeof SUPABASE_URL === 'string' ? SUPABASE_URL.trim() : '';
        const hasUrl = cleanUrl.startsWith('https://') &&
            !cleanUrl.includes('YOUR_SUPABASE_URL');
        const hasKey = this.isValidSupabaseKey(SUPABASE_ANON_KEY);
        return Boolean(hasUrl && hasKey && window.supabase && typeof window.supabase.createClient === 'function');
    },

    formatCurrency(amount) {
        const num = Number(amount) || 0;
        return new Intl.NumberFormat(window.SpendWise.CONFIG.CURRENCY_LOCALE, {
            style: 'currency',
            currency: window.SpendWise.CONFIG.CURRENCY_CODE,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(num);
    },

    formatDate(dateStr) {
        if (!dateStr) return '';
        const parts = String(dateStr).split('-');
        if (parts.length !== 3) return dateStr;
        const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    },

    formatMonthLabel(monthStr) {
        if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
        const [year, month] = monthStr.split('-').map(Number);
        const date = new Date(year, month - 1, 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    },

    formatMonthShort(monthStr) {
        if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
        const [year, month] = monthStr.split('-').map(Number);
        const date = new Date(year, month - 1, 1);
        return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    },

    getCurrentMonth() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        return `${y}-${m}`;
    },

    getTodayISO() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    },

    shiftMonth(monthStr, delta) {
        const [year, month] = monthStr.split('-').map(Number);
        const d = new Date(year, month - 1 + delta, 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    },

    getDaysInMonth(monthStr) {
        const [year, month] = monthStr.split('-').map(Number);
        return new Date(year, month, 0).getDate();
    },

    getCategoryMeta(type, categoryName) {
        const list = window.SpendWise.CATEGORIES[type] || [
            ...window.SpendWise.CATEGORIES.expense,
            ...window.SpendWise.CATEGORIES.income
        ];
        return list.find((c) => c.name === categoryName) || {
            name: categoryName,
            icon: 'tag',
            color: '#8b5cf6'
        };
    },

    escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    generateId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    }
};
