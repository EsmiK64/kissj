/* ==========================================================================
   kissj Mockups — Interactive Participant Flow & Admin Helper Engine
   Pure vanilla JS + localStorage; works on both serve.php (.twig) and
   static GitHub Pages (.html) builds.
   ========================================================================== */

(() => {
    const STORAGE_KEY = 'kissj_participant_demo_v1';
    const isStatic = document.documentElement.dataset.static === 'true';
    const prefix = document.documentElement.dataset.prefix || '/';

    const pageUrl = (name, query = '') => {
        if (name === 'landing') {
            return isStatic ? `${prefix}index.html${query}` : `/landing.twig${query}`;
        }
        if (name === 'admin') {
            return isStatic ? `${prefix}admin.html${query}` : `/alt-1-command-tiles.twig${query}`;
        }
        return isStatic ? `${prefix}pages/${name}.html${query}` : `/pages/${name}.twig${query}`;
    };

    const ROLE_LABELS = {
        pl: 'Vedoucí patroly (PL)',
        tp: 'Účastník družiny (TP)',
        ist: 'Servis tým (IST)',
        guest: 'Host (Guest)',
        ttl: 'Vedoucí technického týmu (TTL)',
        ot: 'Organizační tým (OT)',
    };

    const STATUS_LABELS = {
        open: 'Otevřená – lze upravovat',
        closed: 'Uzamčená – čeká na schválení',
        approved: 'Schválená – čeká na platbu',
        paid: 'Zaplacená – připraveno na akci',
        cancelled: 'Zrušená – nejede',
    };

    const DEFAULT_STATE = () => ({
        eventName: 'Obrok 27',
        email: 'jan.novak@skaut.cz',
        loginType: 'skautis',
        role: 'pl',
        contingent: 'Český kontingent (CZ)',
        status: 'open',
        tieCode: 'OBR-4829',
        profile: {
            groupName: 'Lišáci z Brna',
            firstName: 'Jan',
            lastName: 'Novák',
            nickname: 'Vlk',
            birthDate: '2005-06-14',
            gender: 'male',
            permanentResidence: 'Kounicova 18, 602 00 Brno',
            telephoneNumber: '+420 777 123 456',
            email: 'jan.novak@skaut.cz',
            scoutUnit: '42. oddíl Junáka Brno',
            foodPreferences: 'bez omezení',
            healthProblems: '',
            medicaments: '',
            tshirtShape: 'pánské',
            tshirtSize: 'L',
            arrivalDate: '2027-05-14',
            departureDate: '2027-05-16',
            skills: 'Zdravotník zotavovacích akcí, stavba tábořiště',
            preferredPosition: ['program', 'zazemi'],
            driversLicense: 'B',
            notes: '',
            parentalConsentFile: '',
        },
        members: [
            { id: 101, firstName: 'Anna', lastName: 'Dvořáková', nickname: 'Liška', birthDate: '2009-04-10', foodPreferences: 'vegetarián', arrivalDate: '2027-05-14', departureDate: '2027-05-16', tshirtSize: 'M', notes: '' },
            { id: 102, firstName: 'Petr', lastName: 'Svoboda', nickname: 'Medvěd', birthDate: '2008-11-22', foodPreferences: 'bez omezení', arrivalDate: '2027-05-14', departureDate: '2027-05-16', tshirtSize: 'L', notes: '' },
        ],
        troopTiedTo: null, // for TP: { leaderName, patrolName, code }
        programmes: [1], // registered programme IDs
        transferredTo: null,
        flash: null,
    });

    const loadState = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return DEFAULT_STATE();
            const parsed = JSON.parse(raw);
            if (parsed.role === 'tl') parsed.role = 'pl';
            return { ...DEFAULT_STATE(), ...parsed, profile: { ...DEFAULT_STATE().profile, ...(parsed.profile || {}) } };
        } catch {
            return DEFAULT_STATE();
        }
    };

    const saveState = (state) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    };

    const setFlash = (msg, type = 'success') => {
        const s = loadState();
        s.flash = { msg, type };
        saveState(s);
    };

    const renderFlash = () => {
        const area = document.getElementById('p-flash-area');
        if (!area) return;
        const s = loadState();
        if (s.flash) {
            area.innerHTML = `<div class="alert alert-${s.flash.type}" role="status" style="margin-bottom: 16px;">${s.flash.msg}</div>`;
            s.flash = null;
            saveState(s);
        }
    };

    const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const PROGRAMMES_CATALOG = [
        { id: 1, title: 'Lanové centrum & slaňování', section: 'Outdoor', exclusive: 'blok-so-dop', time: 'So 09:00–11:30', place: 'Skály sever', cap: 24, used: 18, desc: 'Zajištěné cesty a slaňování pod vedením instruktorů.' },
        { id: 2, title: 'Kanoistika na řece', section: 'Outdoor', exclusive: 'blok-so-dop', time: 'So 09:00–11:30', place: 'Přístaviště', cap: 16, used: 14, desc: 'Základy ovládání kánoe a sjezd 6 km úseku.' },
        { id: 3, title: 'Debata: Skauting v roce 2035', section: 'Debaty', exclusive: 'blok-so-odp', time: 'So 14:00–15:30', place: 'Velký stan', cap: 80, used: 42, desc: 'Otevřená diskuze o budoucnosti roverského kmene.' },
        { id: 4, title: 'Kovářská dílna', section: 'Dílny', exclusive: 'blok-so-odp', time: 'So 14:00–16:00', place: 'Louka jih', cap: 12, used: 12, desc: 'Ukuj si vlastní skautský hřebík nebo přívěsek.' },
        { id: 5, title: 'Večerní koncert & oheň', section: 'Povinné', exclusive: null, time: 'So 20:00–22:30', place: 'Hlavní pódium', cap: 999, used: 842, preregistered: true, desc: 'Společný program pro všechny účastníky akce.' },
    ];

    // ----------------------------------------------------------------------
    // Global Landing Event Picker
    // ----------------------------------------------------------------------
    document.querySelectorAll('[data-pick-event]').forEach((el) => {
        el.addEventListener('click', () => {
            const s = loadState();
            s.eventName = el.dataset.pickEvent || 'Obrok 27';
            saveState(s);
            if (el.dataset.pickTheme !== undefined) {
                localStorage.setItem('kissj_mockup_theme', el.dataset.pickTheme);
            }
        });
    });

    // ----------------------------------------------------------------------
    // Shared Participant Shell Bindings & Mockup Controls Bar
    // ----------------------------------------------------------------------
    const state = loadState();
    document.querySelectorAll('[data-bind="eventName"]').forEach((el) => { el.textContent = state.eventName; });
    document.querySelectorAll('[data-bind="userEmail"]').forEach((el) => { el.textContent = state.email; });
    document.querySelectorAll('[data-bind="roleLabel"]').forEach((el) => { el.textContent = ROLE_LABELS[state.role] || state.role; });
    document.querySelectorAll('[data-bind="statusLabel"]').forEach((el) => { el.textContent = STATUS_LABELS[state.status] || state.status; });
    document.querySelectorAll('[data-bind="tieCode"]').forEach((el) => { el.textContent = state.tieCode; });
    document.querySelectorAll('[data-bind="fullName"]').forEach((el) => {
        const fn = `${state.profile.firstName || ''} ${state.profile.lastName || ''}`.trim();
        el.textContent = fn || '(prozatím bez jména)';
    });

    // Update steps bar
    const stepsBar = document.getElementById('p-steps-bar');
    if (stepsBar) {
        const order = ['login', 'open', 'closed', 'approved', 'paid'];
        const currentStep = document.body.dataset.pageStep || (state.status === 'cancelled' ? 'paid' : state.status);
        const idx = order.indexOf(currentStep);
        stepsBar.querySelectorAll('.step').forEach((li, i) => {
            li.classList.remove('is-active', 'is-done');
            if (i < idx) li.classList.add('is-done');
            if (i === idx) {
                li.classList.add('is-active');
                li.setAttribute('aria-current', 'step');
            }
        });
    }

    // Mockup Controls Bar
    const roleSelect = document.getElementById('demo-role-select');
    const statusSelect = document.getElementById('demo-status-select');
    if (roleSelect) {
        roleSelect.value = state.role;
        roleSelect.addEventListener('change', () => {
            const s = loadState();
            s.role = roleSelect.value;
            saveState(s);
            window.location.reload();
        });
    }
    if (statusSelect) {
        statusSelect.value = state.status;
        statusSelect.addEventListener('change', () => {
            const s = loadState();
            s.status = statusSelect.value;
            saveState(s);
            window.location.reload();
        });
    }
    document.getElementById('demo-fill-sample')?.addEventListener('click', () => {
        const current = loadState();
        const fresh = DEFAULT_STATE();
        fresh.eventName = current.eventName;
        fresh.role = current.role;
        fresh.status = current.status;
        saveState(fresh);
        setFlash('Vzorová data byla vyplněna.', 'info');
        window.location.reload();
    });
    document.getElementById('demo-reset-state')?.addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        setFlash('Demo stav byl resetován do výchozího stavu.', 'info');
        window.location.reload();
    });
    document.querySelectorAll('[data-action="p-logout"]').forEach((el) => {
        el.addEventListener('click', () => {
            setFlash('Byl/a jsi odhlášen/a.', 'info');
        });
    });

    renderFlash();

    // Highlight active navigation link in topbar
    const currentFile = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.admin-topbar-meta a').forEach((a) => {
        const hrefFile = (a.getAttribute('href') || '').split('/').pop()?.split('#')[0];
        if (hrefFile && hrefFile === currentFile) {
            a.classList.add('is-current');
            a.setAttribute('aria-current', 'page');
        }
    });

    // ----------------------------------------------------------------------
    // Page: Login (p-login.twig)
    // ----------------------------------------------------------------------
    const loginForm = document.getElementById('p-login-email-form');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const emailInput = document.getElementById('p-login-email');
            const email = (emailInput?.value || '').trim();
            if (!email || !email.includes('@')) {
                emailInput?.focus();
                emailInput?.setCustomValidity('Zadej platný e-mail');
                emailInput?.reportValidity();
                return;
            }
            const s = loadState();
            s.email = email;
            s.profile.email = email;
            s.loginType = 'email';
            saveState(s);
            window.location.href = pageUrl('p-login-link-sent');
        });
    }
    document.getElementById('p-login-skautis-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        const s = loadState();
        s.loginType = 'skautis';
        s.email = 'jan.novak@skaut.cz';
        saveState(s);
        setFlash('Přihlášení přes SkautIS proběhlo úspěšně (členství v Junáku ověřeno).', 'success');
        window.location.href = pageUrl('p-choose-role');
    });

    // ----------------------------------------------------------------------
    // Page: Choose Role (p-choose-role.twig)
    // ----------------------------------------------------------------------
    document.querySelectorAll('[data-choose-role]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const s = loadState();
            s.role = btn.dataset.chooseRole;
            const cont = document.getElementById('p-contingent-select');
            if (cont) s.contingent = cont.value;
            s.status = 'open';
            saveState(s);
            setFlash(`Zvolena role: ${ROLE_LABELS[s.role]}. Teď vyplň své údaje.`, 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    });

    // ----------------------------------------------------------------------
    // Page: Dashboard (p-dashboard.twig)
    // ----------------------------------------------------------------------
    const dashRoot = document.getElementById('p-dashboard-root');
    if (dashRoot) {
        const s = loadState();
        const isGroupLeader = s.role === 'pl' || s.role === 'ttl';
        const isPatrolMember = s.role === 'tp';

        // Status banner
        const bannerEl = document.getElementById('p-status-banner');
        if (bannerEl) {
            const banners = {
                open: `<div class="alert alert-info" style="margin:0;"><strong>Registrace je otevřená.</strong> Vyplň údaje${isGroupLeader ? ' a přidej členy' : ''}, potom ji uzamkni ke schválení.</div>`,
                closed: `<div class="alert alert-warning" style="margin:0;"><strong>Registrace je uzamčená.</strong> Čeká na kontrolu a schválení organizátory. Údaje už nelze běžně upravovat.</div>`,
                approved: `<div class="alert alert-info" style="margin:0;"><strong>Registrace byla schválena!</strong> Uhraď prosím účastnický poplatek níže – po připsání se odemkne vstupenka a programy.</div>`,
                paid: `<div class="alert alert-success" style="margin:0;"><strong>Vše je zaplaceno a hotovo!</strong> Těšíme se na tebe na ${esc(s.eventName)}. Níže najdeš vstupenku, potvrzení, SFH a programy.</div>`,
                cancelled: `<div class="alert alert-danger" style="margin:0;"><strong>Registrace je zrušena (nejedeš).</strong> V případě omylu kontaktuj organizátory akce.</div>`,
            };
            bannerEl.innerHTML = banners[s.status] || '';
        }

        // Live UX Checklist ("Co udělat teď?")
        const checklistEl = document.getElementById('p-ux-checklist');
        if (checklistEl && s.status === 'open') {
            const profileDone = Boolean(s.profile.firstName && s.profile.lastName && s.profile.birthDate);
            const groupDone = isGroupLeader ? s.members.length > 0 : isPatrolMember ? Boolean(s.troopTiedTo) : true;
            const steps = [
                {
                    done: profileDone,
                    title: '1. Osobní údaje',
                    sub: profileDone ? `${s.profile.firstName} ${s.profile.lastName}` : 'Chybí povinná pole',
                    href: pageUrl('p-change-details'),
                },
                ...(isGroupLeader ? [{
                    done: groupDone,
                    title: s.role === 'ttl' ? '2. Členové týmu' : '2. Členové družiny',
                    sub: groupDone ? `Přidáno: ${s.members.length}` : 'Přidej alespoň 1 člena',
                    href: pageUrl('p-member-edit'),
                }] : []),
                ...(isPatrolMember ? [{
                    done: groupDone,
                    title: '2. Připojení k družině',
                    sub: groupDone ? s.troopTiedTo.patrolName : 'Zadej kód vedoucího družiny',
                    href: '#p-tp-join-form',
                }] : []),
                {
                    done: false,
                    title: isGroupLeader || isPatrolMember ? '3. Uzamknout registraci' : '2. Uzamknout registraci',
                    sub: profileDone && groupDone ? 'Připraveno k odeslání' : 'Nejprve dokonči kroky výše',
                    href: pageUrl('p-close-registration'),
                },
            ];
            let nextMarked = false;
            checklistEl.innerHTML = steps.map((st) => {
                const isNext = !st.done && !nextMarked;
                if (isNext) nextMarked = true;
                const cls = st.done ? 'is-done' : (isNext ? 'is-next' : '');
                const icon = st.done ? 'check_circle' : (isNext ? 'arrow_forward' : 'radio_button_unchecked');
                return `<a href="${st.href}" class="ux-check-item ${cls}">
                    <i class="material-icons" aria-hidden="true">${icon}</i>
                    <div><strong>${esc(st.title)}</strong><div class="text-small">${esc(st.sub)}</div></div>
                </a>`;
            }).join('');
        }

        // Toggle status-specific cards
        document.querySelectorAll('[data-show-status]').forEach((el) => {
            const allowed = el.dataset.showStatus.split(',');
            el.style.display = allowed.includes(s.status) ? '' : 'none';
        });

        // Toggle role-specific sections
        document.querySelectorAll('[data-show-role]').forEach((el) => {
            const allowed = el.dataset.showRole.split(',');
            el.style.display = allowed.includes(s.role) ? '' : 'none';
        });

        // Populate profile summary
        const summaryEl = document.getElementById('p-profile-summary');
        if (summaryEl) {
            const p = s.profile;
            const rows = [
                ['Role', ROLE_LABELS[s.role]],
                ['Kontingent', s.contingent],
                ...(isGroupLeader ? [[s.role === 'ttl' ? 'Název týmu' : 'Název družiny', p.groupName || '—']] : []),
                ['Jméno a příjmení', `${p.firstName} ${p.lastName}`.trim() || '—'],
                ['Přezdívka', p.nickname || '—'],
                ['Datum narození', p.birthDate || '—'],
                ['Středisko / oddíl', p.scoutUnit || '—'],
                ['Strava', p.foodPreferences || '—'],
                ['Tričko', `${p.tshirtShape || ''} ${p.tshirtSize || ''}`.trim() || '—'],
                ['Osobní kód (tieCode)', `<code>${esc(s.tieCode)}</code>`],
            ];
            summaryEl.innerHTML = rows.map(([k, v]) => `<div class="kv-row"><span class="text-muted">${esc(k)}</span><strong>${v}</strong></div>`).join('');
        }

        // Populate PL / TTL members list
        const membersList = document.getElementById('p-members-list');
        if (membersList && isGroupLeader) {
            const memberLabel = s.role === 'ttl' ? 'Člen týmu' : 'Člen družiny';
            if (s.members.length === 0) {
                membersList.innerHTML = '<p class="text-muted">Zatím nemáš přidané žádné členy.</p>';
            } else {
                membersList.innerHTML = s.members.map((m) => {
                    const name = `${m.firstName || ''} ${m.lastName || ''}`.trim() || '(bez jména)';
                    const actions = s.status === 'open'
                        ? `<a href="${pageUrl('p-member-edit', `?id=${m.id}`)}" class="btn btn-icon btn-grey" aria-label="Upravit ${esc(name)}" title="Upravit"><i class="material-icons" aria-hidden="true">edit</i></a>
                           <a href="${pageUrl('p-member-delete', `?id=${m.id}`)}" class="btn btn-icon btn-grey" aria-label="Smazat ${esc(name)}" title="Smazat"><i class="material-icons" aria-hidden="true">delete</i></a>`
                        : `<a href="${pageUrl('p-member-show', `?id=${m.id}`)}" class="btn btn-icon btn-grey" aria-label="Zobrazit ${esc(name)}" title="Detail"><i class="material-icons" aria-hidden="true">search</i></a>`
                          + (s.role === 'ttl' && s.status !== 'cancelled'
                              ? ` <a href="${pageUrl('p-change-details-after-lock', `?member=${m.id}`)}" class="btn btn-icon btn-grey" aria-label="Upravit údaje po zamčení pro ${esc(name)}" title="Upravit po zamčení"><i class="material-icons" aria-hidden="true">edit_calendar</i></a>`
                              : '');
                    return `<div class="kv-row">
                        <div><strong>${esc(memberLabel)}: ${esc(name)}</strong><div class="text-small text-muted">${esc(m.nickname || '')} · ${esc(m.foodPreferences || '')}</div></div>
                        <div class="row-wrap" style="gap: 6px;">${actions}</div>
                    </div>`;
                }).join('');
            }
        }

        // Populate TP patrol connection status
        const tpBox = document.getElementById('p-tp-troop-box');
        if (tpBox && isPatrolMember) {
            if (s.troopTiedTo) {
                tpBox.innerHTML = `<p>Jsi připojen/a k družině <strong>${esc(s.troopTiedTo.patrolName)}</strong> (vedoucí ${esc(s.troopTiedTo.leaderName)}, kód <code>${esc(s.troopTiedTo.code)}</code>).</p>`;
            } else {
                tpBox.innerHTML = `<p class="text-muted">Zatím nejsi připojen/a k žádné družině. Zadej kód vedoucího družiny nebo mu předej svůj kód <code>${esc(s.tieCode)}</code>.</p>`;
            }
            document.getElementById('p-tp-join-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const code = (document.getElementById('p-tp-leader-code')?.value || '').trim().toUpperCase();
                if (!code) return;
                s.troopTiedTo = { leaderName: 'Jan Novák', patrolName: 'Lišáci z Brna', code };
                saveState(s);
                setFlash(`Úspěšně jsi se připojil/a k družině (${code}).`, 'success');
                window.location.reload();
            });
        }

        // Paid programmes widget
        const progSummary = document.getElementById('p-dash-programmes');
        if (progSummary) {
            const myProgs = PROGRAMMES_CATALOG.filter((p) => p.preregistered || s.programmes.includes(p.id));
            progSummary.innerHTML = myProgs.map((p) => `<div class="kv-row"><span>${esc(p.title)}</span><span class="text-small text-muted">${esc(p.time)}</span></div>`).join('');
        }

        // Quick simulate-payment button on Approved card
        document.getElementById('p-simulate-pay-btn')?.addEventListener('click', () => {
            s.status = 'paid';
            saveState(s);
            setFlash('Platba byla spárována! Odemkla se vstupenka, potvrzení a programy.', 'success');
            window.location.reload();
        });
    }

    // ----------------------------------------------------------------------
    // Page: Edit Details (p-change-details.twig)
    // ----------------------------------------------------------------------
    const detailsForm = document.getElementById('p-details-form');
    if (detailsForm) {
        const s = loadState();
        document.querySelectorAll('[data-show-role]').forEach((el) => {
            el.style.display = el.dataset.showRole.split(',').includes(s.role) ? '' : 'none';
        });

        // Pre-fill fields
        Object.entries(s.profile).forEach(([key, val]) => {
            if (key === 'preferredPosition' && Array.isArray(val)) {
                detailsForm.querySelectorAll('input[name="preferredPosition[]"]').forEach((cb) => {
                    cb.checked = val.includes(cb.value);
                });
                return;
            }
            const field = detailsForm.querySelector(`[name="${key}"]`);
            if (field && field.type !== 'file') field.value = val ?? '';
        });

        // Age-group toggle for parental consent (< 18 at 2027-05-14)
        const birthInput = detailsForm.querySelector('[name="birthDate"]');
        const consentWrap = document.getElementById('p-parental-consent-wrap');
        const updateAgeVisibility = () => {
            if (!birthInput || !consentWrap) return;
            const b = new Date(birthInput.value);
            const ev = new Date('2027-05-14');
            if (Number.isNaN(b.getTime())) return;
            let age = ev.getFullYear() - b.getFullYear();
            const m = ev.getMonth() - b.getMonth();
            if (m < 0 || (m === 0 && ev.getDate() < b.getDate())) age--;
            consentWrap.style.display = age < 18 ? '' : 'none';
        };
        updateAgeVisibility();
        birthInput?.addEventListener('change', updateAgeVisibility);

        detailsForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const errBox = document.getElementById('p-form-errors');
            detailsForm.querySelectorAll('.field-error').forEach((n) => n.remove());
            const missing = [];
            let firstInvalid = null;
            detailsForm.querySelectorAll('[data-required="true"]').forEach((input) => {
                if (input.closest('[style*="display: none"]')) return;
                if (!input.value.trim()) {
                    const label = input.dataset.label || input.name;
                    missing.push(label);
                    input.classList.add('is-invalid');
                    const msg = document.createElement('div');
                    msg.className = 'field-error';
                    msg.textContent = `Pole „${label}“ je povinné.`;
                    input.insertAdjacentElement('afterend', msg);
                    if (!firstInvalid) firstInvalid = input;
                } else {
                    input.classList.remove('is-invalid');
                }
            });
            if (missing.length > 0) {
                if (errBox) {
                    errBox.innerHTML = `<div class="alert alert-warning" role="alert">Vyplň prosím povinná pole: <strong>${esc(missing.join(', '))}</strong></div>`;
                }
                firstInvalid?.focus();
                firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }

            const fd = new FormData(detailsForm);
            for (const [k, v] of fd.entries()) {
                if (k === 'preferredPosition[]') continue;
                if (typeof v === 'string') s.profile[k] = v.trim();
            }
            s.profile.preferredPosition = fd.getAll('preferredPosition[]');
            s.email = s.profile.email || s.email;
            saveState(s);
            setFlash('Údaje byly úspěšně uloženy.', 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    }

    // ----------------------------------------------------------------------
    // Page: Edit Details After Lock (p-change-details-after-lock.twig)
    // ----------------------------------------------------------------------
    const afterLockForm = document.getElementById('p-after-lock-form');
    if (afterLockForm) {
        const s = loadState();
        const params = new URLSearchParams(window.location.search);
        const memberId = Number(params.get('member'));
        const target = memberId ? s.members.find((m) => m.id === memberId) : s.profile;
        const heading = document.getElementById('p-after-lock-target');
        if (heading && memberId && target) {
            heading.textContent = `Úprava po zamčení – ${target.firstName} ${target.lastName}`;
        }
        if (target) {
            ['arrivalDate', 'departureDate', 'foodPreferences', 'notes'].forEach((k) => {
                const input = afterLockForm.querySelector(`[name="${k}"]`);
                if (input) input.value = target[k] || '';
            });
        }
        afterLockForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (target) {
                ['arrivalDate', 'departureDate', 'foodPreferences', 'notes'].forEach((k) => {
                    const input = afterLockForm.querySelector(`[name="${k}"]`);
                    if (input) target[k] = input.value.trim();
                });
                saveState(s);
            }
            setFlash('Změny po zamčení byly uloženy.', 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    }

    // ----------------------------------------------------------------------
    // Page: Member Edit / Show / Delete / SkautIS Import
    // ----------------------------------------------------------------------
    const memberForm = document.getElementById('p-member-form');
    if (memberForm) {
        const s = loadState();
        const id = Number(new URLSearchParams(window.location.search).get('id'));
        const existing = id ? s.members.find((m) => m.id === id) : null;
        if (existing) {
            document.getElementById('p-member-title').textContent = `Upravit člena: ${existing.firstName} ${existing.lastName}`;
            Object.entries(existing).forEach(([k, v]) => {
                const inp = memberForm.querySelector(`[name="${k}"]`);
                if (inp) inp.value = v ?? '';
            });
        }
        memberForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(memberForm);
            const firstName = String(fd.get('firstName') || '').trim();
            const lastName = String(fd.get('lastName') || '').trim();
            if (!firstName || !lastName) {
                document.getElementById('p-member-errors').innerHTML = '<div class="alert alert-warning">Vyplň prosím jméno i příjmení člena.</div>';
                return;
            }
            const data = {
                id: existing ? existing.id : Date.now(),
                firstName,
                lastName,
                nickname: String(fd.get('nickname') || '').trim(),
                birthDate: String(fd.get('birthDate') || '').trim(),
                foodPreferences: String(fd.get('foodPreferences') || 'bez omezení').trim(),
                tshirtSize: String(fd.get('tshirtSize') || 'M').trim(),
                arrivalDate: String(fd.get('arrivalDate') || '2027-05-14').trim(),
                departureDate: String(fd.get('departureDate') || '2027-05-16').trim(),
                notes: String(fd.get('notes') || '').trim(),
            };
            if (existing) {
                Object.assign(existing, data);
            } else {
                s.members.push(data);
            }
            saveState(s);
            setFlash(`Člen ${firstName} ${lastName} byl uložen.`, 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    }

    const memberShowEl = document.getElementById('p-member-show-card');
    if (memberShowEl) {
        const s = loadState();
        const id = Number(new URLSearchParams(window.location.search).get('id'));
        const m = s.members.find((x) => x.id === id) || s.members[0];
        if (m) {
            memberShowEl.innerHTML = [
                ['Jméno a příjmení', `${m.firstName} ${m.lastName}`],
                ['Přezdívka', m.nickname || '—'],
                ['Datum narození', m.birthDate || '—'],
                ['Strava', m.foodPreferences || '—'],
                ['Velikost trička', m.tshirtSize || '—'],
                ['Příjezd / odjezd', `${m.arrivalDate || '—'} až ${m.departureDate || '—'}`],
                ['Poznámka', m.notes || '—'],
            ].map(([k, v]) => `<div class="kv-row"><span class="text-muted">${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
        }
    }

    const memberDeleteBtn = document.getElementById('p-member-delete-confirm');
    if (memberDeleteBtn) {
        const s = loadState();
        const id = Number(new URLSearchParams(window.location.search).get('id'));
        const nameEl = document.getElementById('p-member-delete-name');
        const m = s.members.find((x) => x.id === id) || s.members[0];
        if (nameEl && m) nameEl.textContent = `${m.firstName} ${m.lastName}`;
        memberDeleteBtn.addEventListener('click', () => {
            if (m) s.members = s.members.filter((x) => x.id !== m.id);
            saveState(s);
            setFlash('Člen byl odstraněn.', 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    }

    const skautisImportForm = document.getElementById('p-skautis-import-form');
    if (skautisImportForm) {
        skautisImportForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const checked = Array.from(skautisImportForm.querySelectorAll('input[name="skautisMember"]:checked'));
            if (checked.length === 0) {
                document.getElementById('p-skautis-errors').innerHTML = '<div class="alert alert-warning">Vyber alespoň jednoho člena ke stažení ze SkautISu.</div>';
                return;
            }
            const s = loadState();
            checked.forEach((cb, i) => {
                s.members.push({
                    id: Date.now() + i,
                    firstName: cb.dataset.firstName,
                    lastName: cb.dataset.lastName,
                    nickname: cb.dataset.nickname || '',
                    birthDate: cb.dataset.birthDate || '2009-05-01',
                    foodPreferences: 'bez omezení',
                    tshirtSize: 'M',
                    arrivalDate: '2027-05-14',
                    departureDate: '2027-05-16',
                    notes: 'Importováno ze SkautIS',
                });
            });
            saveState(s);
            setFlash(`Úspěšně přidáno ${checked.length} účastníků ze SkautISu.`, 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    }

    // ----------------------------------------------------------------------
    // Page: Close Registration (p-close-registration.twig)
    // ----------------------------------------------------------------------
    const closeBtn = document.getElementById('p-close-confirm-btn');
    if (closeBtn) {
        const s = loadState();
        const checksEl = document.getElementById('p-close-checks');
        const problems = [];
        if (!s.profile.firstName || !s.profile.lastName) problems.push('Chybí jméno nebo příjmení.');
        if (!s.profile.birthDate) problems.push('Chybí datum narození.');
        if (s.role === 'pl' && s.members.length < 1) problems.push('Patrola musí mít alespoň 1 člena.');
        if (checksEl) {
            if (problems.length > 0) {
                checksEl.innerHTML = `<div class="alert alert-warning"><strong>Registraci nelze uzamknout:</strong><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
                closeBtn.disabled = true;
            } else {
                checksEl.innerHTML = `<div class="alert alert-success">Všechny povinné údaje jsou v pořádku (${esc(s.profile.firstName)} ${esc(s.profile.lastName)}${s.role === 'pl' || s.role === 'ttl' ? `, ${s.members.length} členů` : ''}).</div>`;
            }
        }
        closeBtn.addEventListener('click', () => {
            s.status = 'closed';
            saveState(s);
            setFlash('Registrace byla úspěšně uzamčena a odeslána ke schválení!', 'success');
            window.location.href = pageUrl('p-dashboard');
        });
    }

    // ----------------------------------------------------------------------
    // Page: Participant Programmes (p-programmes.twig & p-programme-detail.twig)
    // ----------------------------------------------------------------------
    const progListEl = document.getElementById('p-programmes-list');
    if (progListEl) {
        const renderProgrammes = () => {
            const s = loadState();
            progListEl.innerHTML = PROGRAMMES_CATALOG.map((p) => {
                const isReg = p.preregistered || s.programmes.includes(p.id);
                const full = !isReg && p.used >= p.cap;
                const action = p.preregistered
                    ? '<span class="pill pill-neutral">Automaticky přihlášeno</span>'
                    : isReg
                        ? `<button type="button" class="btn btn-mini btn-grey" data-prog-toggle="${p.id}">Odhlásit</button>`
                        : full
                            ? '<span class="pill pill-danger">Obsazeno</span>'
                            : `<button type="button" class="btn btn-mini" data-prog-toggle="${p.id}">Přihlásit se</button>`;
                return `<div class="admin-card admin-card-nested" style="margin-bottom: 12px;">
                    <div class="row-wrap" style="justify-content: space-between; align-items: center;">
                        <div>
                            <a href="${pageUrl('p-programme-detail', `?id=${p.id}`)}" style="font-weight: 700; font-size: 1.05rem;">${esc(p.title)}</a>
                            <span class="pill pill-info" style="margin-left: 6px;">${esc(p.section)}</span>
                            ${isReg ? '<span class="pill pill-ok" style="margin-left: 6px;">Přihlášen/a</span>' : ''}
                            <div class="text-small text-muted">${esc(p.time)} · ${esc(p.place)} · Kapacita ${p.used + (s.programmes.includes(p.id) && p.id !== 1 ? 1 : 0)} / ${p.cap}</div>
                        </div>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <a href="${pageUrl('p-programme-detail', `?id=${p.id}`)}" class="btn btn-mini btn-grey">Detail</a>
                            ${action}
                        </div>
                    </div>
                </div>`;
            }).join('');

            progListEl.querySelectorAll('[data-prog-toggle]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const pid = Number(btn.dataset.progToggle);
                    const prog = PROGRAMMES_CATALOG.find((x) => x.id === pid);
                    const cur = loadState();
                    if (cur.programmes.includes(pid)) {
                        cur.programmes = cur.programmes.filter((x) => x !== pid);
                        saveState(cur);
                        setFlash(`Odhlášeno z programu „${prog.title}“.`, 'info');
                    } else {
                        if (prog.exclusive) {
                            const conflict = PROGRAMMES_CATALOG.find((x) => x.exclusive === prog.exclusive && cur.programmes.includes(x.id));
                            if (conflict) {
                                document.getElementById('p-flash-area').innerHTML = `<div class="alert alert-warning" role="alert">Časový konflikt ve výlučné sekci: už jsi přihlášen/a na <strong>${esc(conflict.title)}</strong>. Nejprve se z něj odhlas.</div>`;
                                return;
                            }
                        }
                        cur.programmes.push(pid);
                        saveState(cur);
                        setFlash(`Přihlášeno na program „${prog.title}“.`, 'success');
                    }
                    renderFlash();

    // Highlight active navigation link in topbar
    const currentFile = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.admin-topbar-meta a').forEach((a) => {
        const hrefFile = (a.getAttribute('href') || '').split('/').pop()?.split('#')[0];
        if (hrefFile && hrefFile === currentFile) {
            a.classList.add('is-current');
            a.setAttribute('aria-current', 'page');
        }
    });
                    renderProgrammes();
                });
            });
        };
        renderProgrammes();
    }

    const progDetailEl = document.getElementById('p-programme-detail-card');
    if (progDetailEl) {
        const id = Number(new URLSearchParams(window.location.search).get('id')) || 1;
        const p = PROGRAMMES_CATALOG.find((x) => x.id === id) || PROGRAMMES_CATALOG[0];
        const s = loadState();
        const isReg = p.preregistered || s.programmes.includes(p.id);
        progDetailEl.innerHTML = `
            <div class="admin-card-header">
                <div>
                    <h2>${esc(p.title)}</h2>
                    <span class="pill pill-info">${esc(p.section)}</span>
                    ${isReg ? '<span class="pill pill-ok">Přihlášen/a</span>' : ''}
                </div>
                <a href="${pageUrl('p-programmes')}" class="btn btn-small btn-grey">Zpět na programy</a>
            </div>
            <p>${esc(p.desc)}</p>
            <div class="kv-row"><span class="text-muted">Čas</span><strong>${esc(p.time)}</strong></div>
            <div class="kv-row"><span class="text-muted">Místo</span><strong>${esc(p.place)}</strong></div>
            <div class="kv-row"><span class="text-muted">Obsazenost</span><strong>${p.used} / ${p.cap}</strong></div>
        `;
    }

    // ----------------------------------------------------------------------
    // Page: Transfer Ticket (p-transfer-ticket.twig)
    // ----------------------------------------------------------------------
    const transferForm = document.getElementById('p-transfer-form');
    if (transferForm) {
        transferForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const code = (document.getElementById('p-transfer-code')?.value || '').trim().toUpperCase();
            if (!code) return;
            const preview = document.getElementById('p-transfer-preview');
            if (preview) {
                preview.style.display = '';
                preview.innerHTML = `
                    <div class="alert alert-info">Nalezen příjemce s kódem <strong>${esc(code)}</strong>: <strong>Tereza Malá (IST, schváleno – čeká na platbu)</strong>.</div>
                    <button type="button" class="btn" id="p-transfer-confirm-btn">Potvrdit převod lístku na Terezu Malou</button>
                `;
                document.getElementById('p-transfer-confirm-btn')?.addEventListener('click', () => {
                    const s = loadState();
                    s.status = 'open';
                    s.transferredTo = code;
                    saveState(s);
                    setFlash(`Lístek byl úspěšně převeden na příjemce ${code}. Tvoje registrace byla vrácena do stavu Otevřená.`, 'success');
                    window.location.href = pageUrl('p-dashboard');
                });
            }
        });
    }

    // ----------------------------------------------------------------------
    // Page: Receipt (p-receipt.twig)
    // ----------------------------------------------------------------------
    const receiptName = document.getElementById('p-receipt-name');
    if (receiptName) {
        const s = loadState();
        receiptName.textContent = `${s.profile.firstName} ${s.profile.lastName}`.trim() || 'Jan Novák';
        const addr = document.getElementById('p-receipt-address');
        if (addr) addr.textContent = s.profile.permanentResidence || 'Kounicova 18, Brno';
        const members = document.getElementById('p-receipt-members');
        if (members) {
            members.textContent = s.members.map((m) => `${m.firstName} ${m.lastName}`).join(', ') || '—';
        }
    }
})();
