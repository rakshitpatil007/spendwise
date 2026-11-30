/**
 * SpendWise Unified Storage & Auth Adapter
 * ----------------------------------------
 * Automatically uses Supabase when configured in `js/config.js`,
 * or falls back cleanly to LocalStorage Demo Mode when unavailable.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const { CONFIG, Utils } = window.SpendWise;

    const KEYS = {
        USERS: 'spendwise_demo_users',
        SESSION: 'spendwise_demo_session',
        TX_PREFIX: 'spendwise_demo_tx_',
        BUDGET_PREFIX: 'spendwise_demo_budgets_'
    };

    let supabaseClient = null;
    let mode = 'demo';

    function initClient() {
        if (Utils.isSupabaseConfigured()) {
            supabaseClient = window.supabase.createClient(
                CONFIG.SUPABASE_URL.trim(),
                CONFIG.SUPABASE_ANON_KEY.trim()
            );
            mode = 'supabase';
        } else {
            supabaseClient = null;
            mode = 'demo';
        }
        return mode;
    }

    // Simple deterministic hash for demo mode passwords (not used in Supabase mode)
    async function hashPassword(password) {
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
            const data = new TextEncoder().encode('spendwise:' + password);
            const buf = await window.crypto.subtle.digest('SHA-256', data);
            return Array.from(new Uint8Array(buf))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
        }
        // Fallback for non-secure contexts where crypto.subtle is unavailable
        let h = 5381;
        for (let i = 0; i < password.length; i++) {
            h = (h * 33) ^ password.charCodeAt(i);
        }
        return 'h_' + (h >>> 0).toString(16);
    }

    function readJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeJson(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function buildSampleDataset(userId) {
        const currentMonth = Utils.getCurrentMonth();
        const prevMonth1 = Utils.shiftMonth(currentMonth, -1);
        const prevMonth2 = Utils.shiftMonth(currentMonth, -2);
        const prevMonth3 = Utils.shiftMonth(currentMonth, -3);

        const todayDay = Math.min(new Date().getDate(), 28);
        const clampDay = (month, day) => {
            const maxDay = month === currentMonth ? Math.max(1, todayDay) : Utils.getDaysInMonth(month);
            const d = Math.min(day, maxDay);
            return `${month}-${String(d).padStart(2, '0')}`;
        };

        const transactions = [
            // Current month
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Salary', amount: 3400.00, date: clampDay(currentMonth, 1), description: 'Monthly Software Internship Stipend' },
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Freelance', amount: 480.00, date: clampDay(currentMonth, Math.min(6, todayDay)), description: 'Landing Page Design Project' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Housing & Rent', amount: 950.00, date: clampDay(currentMonth, 2), description: 'Apartment Monthly Rent' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Food & Dining', amount: 142.60, date: clampDay(currentMonth, Math.min(4, todayDay)), description: 'Weekly Grocery Haul' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Utilities & Bills', amount: 118.40, date: clampDay(currentMonth, Math.min(5, todayDay)), description: 'Electricity & Fiber Internet' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Transportation', amount: 64.00, date: clampDay(currentMonth, Math.min(8, todayDay)), description: 'Metro Pass & Fuel' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Subscriptions', amount: 34.97, date: clampDay(currentMonth, Math.min(9, todayDay)), description: 'Cloud Storage, Music & AI Tools' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Food & Dining', amount: 185.50, date: clampDay(currentMonth, Math.min(12, todayDay)), description: 'Campus Cafeteria & Weekend Dinner' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Shopping', amount: 139.00, date: clampDay(currentMonth, Math.min(15, todayDay)), description: 'Ergonomic Desk Accessories' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Entertainment', amount: 52.00, date: clampDay(currentMonth, Math.min(17, todayDay)), description: 'Cinema Tickets & Snacks' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Food & Dining', amount: 22.75, date: clampDay(currentMonth, Math.min(19, todayDay)), description: 'Coffee & Bakery Snacks' },

            // 1 month ago
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Salary', amount: 3400.00, date: `${prevMonth1}-01`, description: 'Monthly Software Internship Stipend' },
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Gift / Bonus', amount: 200.00, date: `${prevMonth1}-14`, description: 'Hackathon Runner-Up Prize' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Housing & Rent', amount: 950.00, date: `${prevMonth1}-02`, description: 'Apartment Monthly Rent' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Food & Dining', amount: 380.25, date: `${prevMonth1}-10`, description: 'Groceries & Dining Out' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Utilities & Bills', amount: 124.00, date: `${prevMonth1}-06`, description: 'Electricity & Water Bill' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Transportation', amount: 88.50, date: `${prevMonth1}-16`, description: 'Commute & Rideshare' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Education', amount: 145.00, date: `${prevMonth1}-19`, description: 'Course Textbooks & Exam Fee' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Entertainment', amount: 74.00, date: `${prevMonth1}-23`, description: 'Concert & Streaming' },

            // 2 months ago
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Salary', amount: 3200.00, date: `${prevMonth2}-01`, description: 'Monthly Stipend' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Housing & Rent', amount: 950.00, date: `${prevMonth2}-02`, description: 'Apartment Monthly Rent' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Food & Dining', amount: 340.00, date: `${prevMonth2}-12`, description: 'Groceries & Meal Prep' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Healthcare', amount: 95.00, date: `${prevMonth2}-18`, description: 'Dental Checkup' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Shopping', amount: 210.00, date: `${prevMonth2}-22`, description: 'Running Shoes & Apparel' },

            // 3 months ago
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Salary', amount: 3200.00, date: `${prevMonth3}-01`, description: 'Monthly Stipend' },
            { id: Utils.generateId(), user_id: userId, type: 'income', category: 'Freelance', amount: 350.00, date: `${prevMonth3}-19`, description: 'Python Automation Script' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Housing & Rent', amount: 950.00, date: `${prevMonth3}-02`, description: 'Apartment Monthly Rent' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Food & Dining', amount: 315.40, date: `${prevMonth3}-15`, description: 'Groceries & Takeout' },
            { id: Utils.generateId(), user_id: userId, type: 'expense', category: 'Utilities & Bills', amount: 112.00, date: `${prevMonth3}-07`, description: 'Utilities & Internet' }
        ];

        const budgets = [
            { id: Utils.generateId(), user_id: userId, month: currentMonth, category: CONFIG.OVERALL_BUDGET_KEY, limit_amount: 2000.00 },
            { id: Utils.generateId(), user_id: userId, month: currentMonth, category: 'Housing & Rent', limit_amount: 950.00 },
            { id: Utils.generateId(), user_id: userId, month: currentMonth, category: 'Food & Dining', limit_amount: 400.00 },
            { id: Utils.generateId(), user_id: userId, month: currentMonth, category: 'Shopping', limit_amount: 150.00 },
            { id: Utils.generateId(), user_id: userId, month: currentMonth, category: 'Entertainment', limit_amount: 100.00 }
        ];

        return { transactions, budgets };
    }

    function mapSupabaseUser(user) {
        if (!user) return null;
        return {
            id: user.id,
            email: user.email,
            name: (user.user_metadata && user.user_metadata.full_name) || user.email.split('@')[0]
        };
    }

    window.SpendWise.Storage = {
        init() {
            return initClient();
        },

        getMode() {
            return mode;
        },

        getSupabaseClient() {
            return supabaseClient;
        },

        async getSessionUser() {
            if (mode === 'supabase') {
                const { data, error } = await supabaseClient.auth.getSession();
                if (error || !data.session) return null;
                return mapSupabaseUser(data.session.user);
            }
            return readJson(KEYS.SESSION, null);
        },

        async register({ name, email, password }) {
            const cleanEmail = email.trim().toLowerCase();
            const cleanName = name.trim();

            if (mode === 'supabase') {
                const { data, error } = await supabaseClient.auth.signUp({
                    email: cleanEmail,
                    password,
                    options: {
                        data: { full_name: cleanName }
                    }
                });
                if (error) throw new Error(error.message);
                const requiresConfirmation = !data.session;
                return {
                    user: mapSupabaseUser(data.user),
                    requiresConfirmation
                };
            }

            const users = readJson(KEYS.USERS, []);
            if (users.some((u) => u.email === cleanEmail)) {
                throw new Error('An account with this email already exists.');
            }

            const newUser = {
                id: 'demo-' + Utils.generateId(),
                name: cleanName,
                email: cleanEmail,
                passwordHash: await hashPassword(password)
            };

            users.push(newUser);
            writeJson(KEYS.USERS, users);

            const sessionUser = { id: newUser.id, name: newUser.name, email: newUser.email };
            writeJson(KEYS.SESSION, sessionUser);

            // Start new registered accounts clean
            writeJson(KEYS.TX_PREFIX + newUser.id, []);
            writeJson(KEYS.BUDGET_PREFIX + newUser.id, []);

            return { user: sessionUser, requiresConfirmation: false };
        },

        async login({ email, password }) {
            const cleanEmail = email.trim().toLowerCase();

            if (mode === 'supabase') {
                const { data, error } = await supabaseClient.auth.signInWithPassword({
                    email: cleanEmail,
                    password
                });
                if (error) throw new Error(error.message);
                return mapSupabaseUser(data.user);
            }

            const users = readJson(KEYS.USERS, []);
            const found = users.find((u) => u.email === cleanEmail);
            if (!found) {
                throw new Error('Invalid email or password.');
            }

            const hashed = await hashPassword(password);
            if (found.passwordHash !== hashed) {
                throw new Error('Invalid email or password.');
            }

            const sessionUser = { id: found.id, name: found.name, email: found.email };
            writeJson(KEYS.SESSION, sessionUser);
            return sessionUser;
        },

        async loginDemoQuick() {
            const users = readJson(KEYS.USERS, []);
            let demoUser = users.find((u) => u.email === CONFIG.DEMO_EMAIL);

            if (!demoUser) {
                demoUser = {
                    id: 'demo-default-user',
                    name: CONFIG.DEMO_NAME,
                    email: CONFIG.DEMO_EMAIL,
                    passwordHash: await hashPassword('demo1234')
                };
                users.push(demoUser);
                writeJson(KEYS.USERS, users);

                const sample = buildSampleDataset(demoUser.id);
                writeJson(KEYS.TX_PREFIX + demoUser.id, sample.transactions);
                writeJson(KEYS.BUDGET_PREFIX + demoUser.id, sample.budgets);
            }

            const sessionUser = { id: demoUser.id, name: demoUser.name, email: demoUser.email };
            writeJson(KEYS.SESSION, sessionUser);
            return sessionUser;
        },

        async logout() {
            if (mode === 'supabase') {
                const { error } = await supabaseClient.auth.signOut();
                if (error) throw new Error(error.message);
                return;
            }
            localStorage.removeItem(KEYS.SESSION);
        },

        // -----------------------------------------------------------------
        // Transactions CRUD
        // -----------------------------------------------------------------
        async getTransactions(userId) {
            if (mode === 'supabase') {
                const { data, error } = await supabaseClient
                    .from('transactions')
                    .select('*')
                    .order('date', { ascending: false })
                    .order('created_at', { ascending: false });
                if (error) throw new Error(error.message);
                return (data || []).map((t) => ({ ...t, amount: Number(t.amount) }));
            }

            const list = readJson(KEYS.TX_PREFIX + userId, []);
            return list
                .map((t) => ({ ...t, amount: Number(t.amount) }))
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        },

        async addTransaction(userId, payload) {
            const record = {
                type: payload.type,
                category: payload.category,
                amount: Number(Number(payload.amount).toFixed(2)),
                date: payload.date,
                description: payload.description.trim()
            };

            if (mode === 'supabase') {
                const { data, error } = await supabaseClient
                    .from('transactions')
                    .insert([{ user_id: userId, ...record }])
                    .select()
                    .single();
                if (error) throw new Error(error.message);
                return { ...data, amount: Number(data.amount) };
            }

            const list = readJson(KEYS.TX_PREFIX + userId, []);
            const created = {
                id: Utils.generateId(),
                user_id: userId,
                ...record,
                created_at: new Date().toISOString()
            };
            list.unshift(created);
            writeJson(KEYS.TX_PREFIX + userId, list);
            return created;
        },

        async updateTransaction(userId, txId, payload) {
            const updates = {
                type: payload.type,
                category: payload.category,
                amount: Number(Number(payload.amount).toFixed(2)),
                date: payload.date,
                description: payload.description.trim()
            };

            if (mode === 'supabase') {
                const { data, error } = await supabaseClient
                    .from('transactions')
                    .update(updates)
                    .eq('id', txId)
                    .select()
                    .single();
                if (error) throw new Error(error.message);
                return { ...data, amount: Number(data.amount) };
            }

            const list = readJson(KEYS.TX_PREFIX + userId, []);
            const idx = list.findIndex((t) => t.id === txId);
            if (idx === -1) throw new Error('Transaction not found.');
            list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
            writeJson(KEYS.TX_PREFIX + userId, list);
            return list[idx];
        },

        async deleteTransaction(userId, txId) {
            if (mode === 'supabase') {
                const { error } = await supabaseClient
                    .from('transactions')
                    .delete()
                    .eq('id', txId);
                if (error) throw new Error(error.message);
                return;
            }

            const list = readJson(KEYS.TX_PREFIX + userId, []);
            writeJson(KEYS.TX_PREFIX + userId, list.filter((t) => t.id !== txId));
        },

        // -----------------------------------------------------------------
        // Budgets CRUD
        // -----------------------------------------------------------------
        async getBudgets(userId) {
            if (mode === 'supabase') {
                const { data, error } = await supabaseClient
                    .from('budgets')
                    .select('*');
                if (error) throw new Error(error.message);
                return (data || []).map((b) => ({ ...b, limit_amount: Number(b.limit_amount) }));
            }

            const list = readJson(KEYS.BUDGET_PREFIX + userId, []);
            return list.map((b) => ({ ...b, limit_amount: Number(b.limit_amount) }));
        },

        async upsertBudget(userId, { month, category, limit_amount }) {
            const cleanLimit = Number(Number(limit_amount).toFixed(2));

            if (mode === 'supabase') {
                const { data, error } = await supabaseClient
                    .from('budgets')
                    .upsert(
                        {
                            user_id: userId,
                            month,
                            category,
                            limit_amount: cleanLimit
                        },
                        { onConflict: 'user_id,month,category' }
                    )
                    .select()
                    .single();
                if (error) throw new Error(error.message);
                return { ...data, limit_amount: Number(data.limit_amount) };
            }

            const list = readJson(KEYS.BUDGET_PREFIX + userId, []);
            const idx = list.findIndex((b) => b.month === month && b.category === category);
            if (idx !== -1) {
                list[idx] = { ...list[idx], limit_amount: cleanLimit, updated_at: new Date().toISOString() };
                writeJson(KEYS.BUDGET_PREFIX + userId, list);
                return list[idx];
            }
            const created = {
                id: Utils.generateId(),
                user_id: userId,
                month,
                category,
                limit_amount: cleanLimit,
                created_at: new Date().toISOString()
            };
            list.push(created);
            writeJson(KEYS.BUDGET_PREFIX + userId, list);
            return created;
        },

        async deleteBudget(userId, budgetId) {
            if (mode === 'supabase') {
                const { error } = await supabaseClient
                    .from('budgets')
                    .delete()
                    .eq('id', budgetId);
                if (error) throw new Error(error.message);
                return;
            }

            const list = readJson(KEYS.BUDGET_PREFIX + userId, []);
            writeJson(KEYS.BUDGET_PREFIX + userId, list.filter((b) => b.id !== budgetId));
        },

        // Demo Helpers
        loadSampleData(userId) {
            if (mode !== 'demo') return;
            const sample = buildSampleDataset(userId);
            writeJson(KEYS.TX_PREFIX + userId, sample.transactions);
            writeJson(KEYS.BUDGET_PREFIX + userId, sample.budgets);
        },

        clearDemoData(userId) {
            if (mode !== 'demo') return;
            writeJson(KEYS.TX_PREFIX + userId, []);
            writeJson(KEYS.BUDGET_PREFIX + userId, []);
        }
    };
})();
