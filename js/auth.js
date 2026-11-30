/**
 * SpendWise Authentication Controller
 * -----------------------------------
 * Handles Registration, Login, Logout, Password Visibility, and Validation.
 */

window.SpendWise = window.SpendWise || {};

(function () {
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function clearErrors(ids) {
        ids.forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = '';
        });
        document.querySelectorAll('.input-invalid').forEach((input) => {
            input.classList.remove('input-invalid');
        });
    }

    function setFieldError(inputId, errorId, message) {
        const input = document.getElementById(inputId);
        const err = document.getElementById(errorId);
        if (input) input.classList.add('input-invalid');
        if (err) err.textContent = message;
    }

    function showFormAlert(elId, message, isSuccess = false) {
        const el = document.getElementById(elId);
        if (!el) return;
        el.textContent = message;
        el.classList.remove('hidden', 'success');
        if (isSuccess) el.classList.add('success');
    }

    function hideFormAlert(elId) {
        const el = document.getElementById(elId);
        if (el) {
            el.classList.add('hidden');
            el.textContent = '';
        }
    }

    function togglePasswordField(inputId, btnId) {
        const input = document.getElementById(inputId);
        const btn = document.getElementById(btnId);
        if (!input || !btn) return;
        btn.addEventListener('click', () => {
            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';
            btn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}"></i>`;
            if (window.lucide) window.lucide.createIcons();
        });
    }

    window.SpendWise.Auth = {
        init(onAuthenticated) {
            const Storage = window.SpendWise.Storage;
            const mode = Storage.getMode();

            // Update Auth Mode Badge
            const badge = document.getElementById('auth-mode-badge');
            const modeText = document.getElementById('auth-mode-text');
            const modeHint = document.getElementById('auth-mode-hint');
            const demoSection = document.getElementById('demo-login-section');

            if (mode === 'supabase') {
                badge.classList.remove('mode-badge-demo');
                badge.classList.add('mode-badge-live');
                modeText.textContent = 'Supabase Cloud Connected';
                modeHint.textContent = 'Your account and financial records are encrypted and isolated with Supabase RLS.';
                demoSection.classList.add('hidden');
            } else {
                badge.classList.add('mode-badge-demo');
                badge.classList.remove('mode-badge-live');
                modeText.textContent = 'Demo Mode (LocalStorage)';
                modeHint.textContent = 'Supabase keys are not configured. Accounts and data are saved locally in your browser.';
                demoSection.classList.remove('hidden');
            }

            // Tab switching
            const tabLogin = document.getElementById('tab-login');
            const tabRegister = document.getElementById('tab-register');
            const loginForm = document.getElementById('login-form');
            const registerForm = document.getElementById('register-form');

            function switchTab(target) {
                const isLogin = target === 'login';
                tabLogin.classList.toggle('active', isLogin);
                tabRegister.classList.toggle('active', !isLogin);
                tabLogin.setAttribute('aria-selected', String(isLogin));
                tabRegister.setAttribute('aria-selected', String(!isLogin));
                loginForm.classList.toggle('hidden', !isLogin);
                registerForm.classList.toggle('hidden', isLogin);
                hideFormAlert('login-form-error');
                hideFormAlert('register-form-error');
            }

            tabLogin.addEventListener('click', () => switchTab('login'));
            tabRegister.addEventListener('click', () => switchTab('register'));

            togglePasswordField('login-password', 'login-password-toggle');
            togglePasswordField('register-password', 'register-password-toggle');

            // Login Form Submit
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                clearErrors(['login-email-error', 'login-password-error']);
                hideFormAlert('login-form-error');

                const email = document.getElementById('login-email').value.trim();
                const password = document.getElementById('login-password').value;

                let valid = true;
                if (!email || !EMAIL_REGEX.test(email)) {
                    setFieldError('login-email', 'login-email-error', 'Please enter a valid email address.');
                    valid = false;
                }
                if (!password || password.length < 6) {
                    setFieldError('login-password', 'login-password-error', 'Password must be at least 6 characters.');
                    valid = false;
                }
                if (!valid) return;

                const btn = document.getElementById('login-submit-btn');
                btn.disabled = true;
                try {
                    const user = await Storage.login({ email, password });
                    loginForm.reset();
                    await onAuthenticated(user);
                } catch (err) {
                    showFormAlert('login-form-error', err.message || 'Unable to sign in.');
                } finally {
                    btn.disabled = false;
                }
            });

            // Register Form Submit
            registerForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                clearErrors([
                    'register-name-error',
                    'register-email-error',
                    'register-password-error',
                    'register-confirm-error'
                ]);
                hideFormAlert('register-form-error');

                const name = document.getElementById('register-name').value.trim();
                const email = document.getElementById('register-email').value.trim();
                const password = document.getElementById('register-password').value;
                const confirm = document.getElementById('register-confirm').value;

                let valid = true;
                if (!name || name.length < 2) {
                    setFieldError('register-name', 'register-name-error', 'Please enter your full name (min 2 chars).');
                    valid = false;
                }
                if (!email || !EMAIL_REGEX.test(email)) {
                    setFieldError('register-email', 'register-email-error', 'Please enter a valid email address.');
                    valid = false;
                }
                if (!password || password.length < 6) {
                    setFieldError('register-password', 'register-password-error', 'Password must be at least 6 characters.');
                    valid = false;
                }
                if (confirm !== password) {
                    setFieldError('register-confirm', 'register-confirm-error', 'Passwords do not match.');
                    valid = false;
                }
                if (!valid) return;

                const btn = document.getElementById('register-submit-btn');
                btn.disabled = true;
                try {
                    const result = await Storage.register({ name, email, password });
                    if (result.requiresConfirmation) {
                        showFormAlert(
                            'register-form-error',
                            'Account created! Please check your email inbox to confirm your address before signing in.',
                            true
                        );
                        registerForm.reset();
                    } else {
                        registerForm.reset();
                        await onAuthenticated(result.user);
                    }
                } catch (err) {
                    showFormAlert('register-form-error', err.message || 'Registration failed.');
                } finally {
                    btn.disabled = false;
                }
            });

            // Quick Demo Login
            const demoBtn = document.getElementById('demo-quick-login-btn');
            demoBtn.addEventListener('click', async () => {
                demoBtn.disabled = true;
                try {
                    const user = await Storage.loginDemoQuick();
                    await onAuthenticated(user, { isQuickDemo: true });
                } catch (err) {
                    showFormAlert('login-form-error', err.message || 'Could not start demo session.');
                } finally {
                    demoBtn.disabled = false;
                }
            });
        }
    };
})();
