import type { PublishedProject } from '@/types';

const SAAS_LANDING_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>PulseFlow — SaaS Landing Page</title>
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
  <header class="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur sticky top-0 z-20">
    <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
      <div class="flex items-center gap-2.5">
        <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 font-black text-slate-950">P</div>
        <span class="text-lg font-extrabold tracking-tight">PulseFlow</span>
      </div>
      <nav class="hidden gap-6 text-sm font-medium text-slate-300 sm:flex">
        <a href="#pricing" class="hover:text-white transition">Pricing</a>
        <a href="#roi" class="hover:text-white transition">ROI Calculator</a>
        <a href="#waitlist" class="hover:text-white transition">Waitlist</a>
      </nav>
      <a href="#waitlist" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition">Get Early Access</a>
    </div>
  </header>

  <main class="mx-auto max-w-6xl px-6 py-14 space-y-16">
    <section class="text-center max-w-3xl mx-auto space-y-5">
      <span class="inline-block rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">2026 Product Ops Platform</span>
      <h1 class="text-4xl font-extrabold tracking-tight sm:text-5xl bg-gradient-to-r from-white via-indigo-200 to-cyan-300 bg-clip-text text-transparent">
        Ship customer workflows 4x faster with live telemetry
      </h1>
      <p class="text-slate-400 text-base leading-relaxed">
        Automate onboarding, track retention cohorts, and calculate net expansion in one streamlined SaaS workspace.
      </p>
      <div class="flex flex-wrap justify-center gap-3 pt-2">
        <a href="#pricing" class="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-indigo-500/20 hover:brightness-110 transition">Explore Plans</a>
        <a href="#roi" class="rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 transition">Estimate ROI</a>
      </div>
    </section>

    <section id="roi" class="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
      <div class="grid gap-8 md:grid-cols-2 md:items-center">
        <div class="space-y-4">
          <h2 class="text-2xl font-bold">Interactive ROI Calculator</h2>
          <p class="text-sm text-slate-400">Adjust your active team seats and weekly ops hours saved to see annual savings.</p>
          <div class="space-y-3 pt-2">
            <div>
              <div class="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                <span>Team Members</span>
                <span id="seatsLabel">18 seats</span>
              </div>
              <input id="seatsRange" type="range" min="3" max="100" value="18" class="w-full accent-indigo-500 cursor-pointer" />
            </div>
            <div>
              <div class="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                <span>Hours Saved / Seat / Month</span>
                <span id="hoursLabel">8 hrs</span>
              </div>
              <input id="hoursRange" type="range" min="2" max="25" value="8" class="w-full accent-cyan-400 cursor-pointer" />
            </div>
          </div>
        </div>
        <div class="rounded-2xl border border-indigo-500/30 bg-slate-950/80 p-6 text-center space-y-2">
          <div class="text-xs font-semibold uppercase tracking-wider text-indigo-300">Estimated Annual Savings</div>
          <div id="roiTotal" class="text-4xl font-black text-emerald-400 tabular-nums">$103,680</div>
          <div id="roiBreakdown" class="text-xs text-slate-400">1,728 hours reclaimed per year at $60/hr avg cost</div>
        </div>
      </div>
    </section>

    <section id="pricing" class="space-y-6">
      <div class="flex flex-col items-center gap-3 text-center">
        <h2 class="text-2xl font-bold">Simple, transparent pricing</h2>
        <div class="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button id="billMonthly" type="button" class="rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-400 transition">Monthly</button>
          <button id="billAnnual" type="button" class="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white transition">Annual (Save 25%)</button>
        </div>
      </div>

      <div class="grid gap-5 md:grid-cols-3" id="planGrid">
        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
          <div class="text-sm font-bold text-slate-300">Starter</div>
          <div class="text-3xl font-black tabular-nums"><span data-price data-m="29" data-y="22">$22</span><span class="text-xs font-normal text-slate-400">/mo</span></div>
          <ul class="space-y-2 text-xs text-slate-400">
            <li>• Up to 5 team seats</li>
            <li>• 25k tracked events/mo</li>
            <li>• Email digest alerts</li>
          </ul>
          <button data-select-plan="Starter" type="button" class="w-full rounded-xl border border-slate-700 py-2.5 text-xs font-bold hover:bg-slate-800 transition">Choose Starter</button>
        </div>
        <div class="rounded-2xl border-2 border-indigo-500 bg-slate-900 p-6 space-y-4 shadow-xl shadow-indigo-500/10">
          <div class="flex items-center justify-between">
            <span class="text-sm font-bold text-indigo-300">Growth</span>
            <span class="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">POPULAR</span>
          </div>
          <div class="text-3xl font-black tabular-nums"><span data-price data-m="79" data-y="59">$59</span><span class="text-xs font-normal text-slate-400">/mo</span></div>
          <ul class="space-y-2 text-xs text-slate-300">
            <li>• Up to 25 team seats</li>
            <li>• 500k tracked events/mo</li>
            <li>• Automated cohort playbooks</li>
          </ul>
          <button data-select-plan="Growth" type="button" class="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 transition">Choose Growth</button>
        </div>
        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
          <div class="text-sm font-bold text-slate-300">Scale</div>
          <div class="text-3xl font-black tabular-nums"><span data-price data-m="199" data-y="149">$149</span><span class="text-xs font-normal text-slate-400">/mo</span></div>
          <ul class="space-y-2 text-xs text-slate-400">
            <li>• Unlimited team seats</li>
            <li>• Custom SLA &amp; SSO</li>
            <li>• Dedicated telemetry pipeline</li>
          </ul>
          <button data-select-plan="Scale" type="button" class="w-full rounded-xl border border-slate-700 py-2.5 text-xs font-bold hover:bg-slate-800 transition">Choose Scale</button>
        </div>
      </div>
    </section>

    <section id="waitlist" class="rounded-3xl border border-slate-800 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-950 p-6 sm:p-8">
      <div class="mx-auto max-w-xl text-center space-y-4">
        <h2 class="text-2xl font-bold">Join the Priority Waitlist</h2>
        <p id="selectedPlanNote" class="text-xs text-indigo-300">Selected plan: Growth (Annual)</p>
        <form id="waitlistForm" class="flex flex-col gap-2.5 sm:flex-row">
          <input id="waitlistEmail" type="email" required placeholder="founder@company.com" class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none" />
          <button type="submit" class="rounded-xl bg-cyan-400 px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-cyan-300 transition">Reserve Spot</button>
        </form>
        <p id="waitlistStatus" class="hidden text-xs font-semibold text-emerald-400"></p>
      </div>
    </section>
  </main>

  <script>
  document.addEventListener('DOMContentLoaded', () => {
    const seatsRange = document.getElementById('seatsRange');
    const hoursRange = document.getElementById('hoursRange');
    const seatsLabel = document.getElementById('seatsLabel');
    const hoursLabel = document.getElementById('hoursLabel');
    const roiTotal = document.getElementById('roiTotal');
    const roiBreakdown = document.getElementById('roiBreakdown');
    const billMonthly = document.getElementById('billMonthly');
    const billAnnual = document.getElementById('billAnnual');
    const planGrid = document.getElementById('planGrid');
    const selectedPlanNote = document.getElementById('selectedPlanNote');
    const waitlistForm = document.getElementById('waitlistForm');
    const waitlistEmail = document.getElementById('waitlistEmail');
    const waitlistStatus = document.getElementById('waitlistStatus');

    let isAnnual = true;
    let selectedPlan = 'Growth';

    function updateRoi() {
      const seats = Number(seatsRange?.value || 18);
      const hrs = Number(hoursRange?.value || 8);
      const totalHrs = seats * hrs * 12;
      const savings = totalHrs * 60;
      if (seatsLabel) seatsLabel.textContent = seats + ' seats';
      if (hoursLabel) hoursLabel.textContent = hrs + ' hrs';
      if (roiTotal) roiTotal.textContent = '$' + savings.toLocaleString();
      if (roiBreakdown) roiBreakdown.textContent = totalHrs.toLocaleString() + ' hours reclaimed per year at $60/hr avg cost';
    }

    function updatePricing() {
      document.querySelectorAll('[data-price]').forEach((el) => {
        const val = isAnnual ? el.getAttribute('data-y') : el.getAttribute('data-m');
        el.textContent = '$' + val;
      });
      if (billAnnual && billMonthly) {
        billAnnual.className = isAnnual
          ? 'rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white transition'
          : 'rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-400 transition';
        billMonthly.className = !isAnnual
          ? 'rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white transition'
          : 'rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-400 transition';
      }
      if (selectedPlanNote) {
        selectedPlanNote.textContent = 'Selected plan: ' + selectedPlan + ' (' + (isAnnual ? 'Annual' : 'Monthly') + ')';
      }
    }

    seatsRange?.addEventListener('input', updateRoi);
    hoursRange?.addEventListener('input', updateRoi);
    billMonthly?.addEventListener('click', () => { isAnnual = false; updatePricing(); });
    billAnnual?.addEventListener('click', () => { isAnnual = true; updatePricing(); });

    planGrid?.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('[data-select-plan]');
      if (!btn) return;
      selectedPlan = btn.getAttribute('data-select-plan') || 'Growth';
      updatePricing();
      document.getElementById('waitlist')?.scrollIntoView({ behavior: 'smooth' });
    });

    waitlistForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = waitlistEmail?.value?.trim();
      if (!email || !waitlistStatus) return;
      waitlistStatus.textContent = 'Spot reserved for ' + email + ' on the ' + selectedPlan + ' plan!';
      waitlistStatus.classList.remove('hidden');
      if (waitlistEmail) waitlistEmail.value = '';
    });

    updateRoi();
    updatePricing();
  });
  </script>
</body>
</html>`;

const EXPENSE_BUDGET_TRACKER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>LedgerPulse — Expense &amp; Budget Tracker</title>
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-50 text-slate-900 antialiased">
  <div class="mx-auto max-w-4xl px-5 py-8 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Expense &amp; Budget Tracker</h1>
        <p class="text-xs text-slate-500">Track monthly spending, filter categories, and monitor budget health live.</p>
      </div>
      <div class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <span class="text-xs font-semibold text-slate-500">Monthly Limit ($)</span>
        <input id="limitInput" type="number" min="100" step="50" value="2500" class="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none" />
      </div>
    </header>

    <section class="grid gap-4 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="text-xs font-semibold text-slate-500">Total Spent</div>
        <div id="totalSpent" class="mt-1 text-2xl font-black text-slate-900 tabular-nums">$0.00</div>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="text-xs font-semibold text-slate-500">Remaining Budget</div>
        <div id="remainingBudget" class="mt-1 text-2xl font-black text-emerald-600 tabular-nums">$0.00</div>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="flex justify-between text-xs font-semibold text-slate-500 mb-2">
          <span>Budget Usage</span>
          <span id="usagePct" class="tabular-nums">0%</span>
        </div>
        <div class="h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div id="usageBar" class="h-full rounded-full bg-indigo-600 transition-all duration-300" style="width:0%"></div>
        </div>
      </div>
    </section>

    <form id="expenseForm" class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
      <input id="descInput" type="text" required placeholder="Expense title (e.g. Cloud Hosting)" class="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:col-span-2" />
      <div class="flex gap-2">
        <input id="amountInput" type="number" min="0.01" step="0.01" required placeholder="Amount" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
        <select id="catInput" class="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none">
          <option value="Software">Software</option>
          <option value="Food">Food</option>
          <option value="Travel">Travel</option>
          <option value="Utilities">Utilities</option>
        </select>
      </div>
      <button type="submit" class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-500 transition">+ Add Expense</button>
    </form>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div id="filterRow" class="flex flex-wrap gap-1.5">
          <button data-cat="All" type="button" class="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white">All</button>
          <button data-cat="Software" type="button" class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200">Software</button>
          <button data-cat="Food" type="button" class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200">Food</button>
          <button data-cat="Travel" type="button" class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200">Travel</button>
          <button data-cat="Utilities" type="button" class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200">Utilities</button>
        </div>
        <span id="itemCount" class="text-xs font-semibold text-slate-400">0 items</span>
      </div>
      <ul id="expenseList" class="divide-y divide-slate-100"></ul>
    </section>
  </div>

  <script>
  document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'ledger_pulse_expenses_v1';
    const LIMIT_KEY = 'ledger_pulse_limit_v1';
    let expenses = [
      { id: '1', desc: 'Cloud API & Hosting', amount: 145.00, cat: 'Software', date: 'Today' },
      { id: '2', desc: 'Team Working Lunch', amount: 64.50, cat: 'Food', date: 'Yesterday' },
      { id: '3', desc: 'Fiber Internet', amount: 89.00, cat: 'Utilities', date: 'Mar 12' },
    ];
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length > 0) expenses = saved;
    } catch (e) {}

    let monthlyLimit = Number(localStorage.getItem(LIMIT_KEY)) || 2500;
    let activeFilter = 'All';

    const limitInput = document.getElementById('limitInput');
    const totalSpentEl = document.getElementById('totalSpent');
    const remainingEl = document.getElementById('remainingBudget');
    const usagePctEl = document.getElementById('usagePct');
    const usageBarEl = document.getElementById('usageBar');
    const form = document.getElementById('expenseForm');
    const descInput = document.getElementById('descInput');
    const amountInput = document.getElementById('amountInput');
    const catInput = document.getElementById('catInput');
    const filterRow = document.getElementById('filterRow');
    const listEl = document.getElementById('expenseList');
    const countEl = document.getElementById('itemCount');

    if (limitInput) limitInput.value = String(monthlyLimit);

    function persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
        localStorage.setItem(LIMIT_KEY, String(monthlyLimit));
      } catch (e) {}
    }

    function render() {
      const total = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const remaining = monthlyLimit - total;
      const pct = monthlyLimit > 0 ? Math.min(100, Math.round((total / monthlyLimit) * 100)) : 0;

      if (totalSpentEl) totalSpentEl.textContent = '$' + total.toFixed(2);
      if (remainingEl) {
        remainingEl.textContent = (remaining < 0 ? '-$' : '$') + Math.abs(remaining).toFixed(2);
        remainingEl.className = 'mt-1 text-2xl font-black tabular-nums ' + (remaining < 0 ? 'text-rose-600' : 'text-emerald-600');
      }
      if (usagePctEl) usagePctEl.textContent = pct + '%';
      if (usageBarEl) {
        usageBarEl.style.width = pct + '%';
        usageBarEl.className = 'h-full rounded-full transition-all duration-300 ' + (pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-indigo-600');
      }

      const filtered = activeFilter === 'All' ? expenses : expenses.filter((x) => x.cat === activeFilter);
      if (countEl) countEl.textContent = filtered.length + ' item' + (filtered.length === 1 ? '' : 's');

      if (!listEl) return;
      if (filtered.length === 0) {
        listEl.innerHTML = '<li class="py-8 text-center text-xs text-slate-400">No expenses in this category yet.</li>';
        return;
      }
      listEl.innerHTML = filtered.map((item) =>
        '<li class="flex items-center justify-between py-3 gap-3">' +
          '<div class="min-w-0">' +
            '<div class="font-semibold text-sm text-slate-800 truncate">' + String(item.desc).replace(/</g, '&lt;') + '</div>' +
            '<div class="text-[11px] text-slate-400">' + item.cat + ' • ' + item.date + '</div>' +
          '</div>' +
          '<div class="flex items-center gap-3 shrink-0">' +
            '<span class="font-bold text-sm text-slate-900 tabular-nums">$' + Number(item.amount).toFixed(2) + '</span>' +
            '<button data-del-id="' + item.id + '" type="button" class="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600">Delete</button>' +
          '</div>' +
        '</li>'
      ).join('');
    }

    limitInput?.addEventListener('input', () => {
      monthlyLimit = Math.max(1, Number(limitInput.value) || 0);
      persist();
      render();
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const desc = descInput?.value?.trim();
      const amount = parseFloat(amountInput?.value || '0');
      const cat = catInput?.value || 'Software';
      if (!desc || !(amount > 0)) return;
      expenses.unshift({ id: String(Date.now()), desc, amount, cat, date: 'Just now' });
      if (descInput) descInput.value = '';
      if (amountInput) amountInput.value = '';
      persist();
      render();
    });

    filterRow?.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('[data-cat]');
      if (!btn) return;
      activeFilter = btn.getAttribute('data-cat') || 'All';
      filterRow.querySelectorAll('[data-cat]').forEach((b) => {
        const active = b.getAttribute('data-cat') === activeFilter;
        b.className = active
          ? 'rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white'
          : 'rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200';
      });
      render();
    });

    listEl?.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('[data-del-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-del-id');
      expenses = expenses.filter((x) => x.id !== id);
      persist();
      render();
    });

    render();
  });
  </script>
</body>
</html>`;

const AI_STUDY_DASHBOARD_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>FocusMind — AI Study Dashboard</title>
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-950 text-slate-100 antialiased">
  <div class="mx-auto max-w-5xl px-5 py-8 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-4">
      <div>
        <h1 class="text-xl font-extrabold tracking-tight text-white">AI Study Dashboard</h1>
        <p class="text-xs text-slate-400">Pomodoro focus timer, active-recall flashcards, and daily streak tracker</p>
      </div>
      <div class="flex items-center gap-3">
        <div class="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300">
          Streak: <span id="streakVal">5</span> days
        </div>
        <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300">
          Sessions: <span id="sessionsVal">2</span>
        </div>
      </div>
    </header>

    <div class="grid gap-6 md:grid-cols-2">
      <section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 flex flex-col justify-between space-y-5">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold uppercase tracking-wider text-indigo-300">Pomodoro Focus Timer</h2>
          <div id="modeGroup" class="flex gap-1 rounded-lg bg-slate-950 p-1">
            <button data-mins="25" type="button" class="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white">25m Focus</button>
            <button data-mins="5" type="button" class="rounded-md px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-white">5m Break</button>
          </div>
        </div>
        <div class="py-6 text-center">
          <div id="timerDisplay" class="text-6xl font-black tracking-tight text-white tabular-nums">25:00</div>
          <p id="timerHint" class="mt-2 text-xs text-slate-400">Stay locked in until the timer completes</p>
        </div>
        <div class="flex gap-2.5">
          <button id="toggleTimerBtn" type="button" class="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 py-3 text-sm font-extrabold text-slate-950 hover:brightness-110 transition">Start Focus</button>
          <button id="resetTimerBtn" type="button" class="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800 transition">Reset</button>
        </div>
      </section>

      <section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 flex flex-col justify-between space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold uppercase tracking-wider text-cyan-300">Active-Recall Flashcards</h2>
          <span id="cardCounter" class="text-xs font-semibold text-slate-400">1 / 4</span>
        </div>

        <button id="flashcardBox" type="button" class="group min-h-[168px] w-full rounded-2xl border border-indigo-500/30 bg-slate-950 p-6 text-center transition hover:border-cyan-400/60">
          <div id="cardSideLabel" class="mb-2 text-[10px] font-bold uppercase tracking-widest text-indigo-400">Question (Click to flip)</div>
          <div id="cardText" class="text-base font-bold leading-relaxed text-slate-100"></div>
        </button>

        <div class="flex items-center justify-between gap-2">
          <button id="prevCardBtn" type="button" class="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800">Previous</button>
          <button id="masterCardBtn" type="button" class="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25">Mark Mastered</button>
          <button id="nextCardBtn" type="button" class="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800">Next</button>
        </div>

        <form id="addCardForm" class="flex gap-2 border-t border-slate-800 pt-3">
          <input id="newQ" type="text" required placeholder="New question..." class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none" />
          <input id="newA" type="text" required placeholder="Answer..." class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none" />
          <button type="submit" class="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500">Add</button>
        </form>
      </section>
    </div>
  </div>

  <script>
  document.addEventListener('DOMContentLoaded', () => {
    const cards = [
      { q: 'What is Spaced Repetition?', a: 'Reviewing concepts at increasing intervals right before forgetting them.', mastered: false },
      { q: 'What does Big-O O(log n) represent?', a: 'Runtime grows logarithmically as input doubles (e.g. binary search).', mastered: false },
      { q: 'Why use active recall instead of rereading?', a: 'Retrieving answers from memory strengthens neural pathways.', mastered: false },
      { q: 'What is the Pomodoro cadence?', a: '25 minutes of uninterrupted deep work followed by a 5-minute break.', mastered: false },
    ];
    let cardIdx = 0;
    let flipped = false;
    let totalSeconds = 25 * 60;
    let baseMinutes = 25;
    let running = false;
    let timerId = null;
    let sessions = 2;
    let streak = 5;

    const timerDisplay = document.getElementById('timerDisplay');
    const toggleTimerBtn = document.getElementById('toggleTimerBtn');
    const resetTimerBtn = document.getElementById('resetTimerBtn');
    const modeGroup = document.getElementById('modeGroup');
    const sessionsVal = document.getElementById('sessionsVal');
    const streakVal = document.getElementById('streakVal');
    const cardCounter = document.getElementById('cardCounter');
    const flashcardBox = document.getElementById('flashcardBox');
    const cardSideLabel = document.getElementById('cardSideLabel');
    const cardText = document.getElementById('cardText');
    const prevCardBtn = document.getElementById('prevCardBtn');
    const nextCardBtn = document.getElementById('nextCardBtn');
    const masterCardBtn = document.getElementById('masterCardBtn');
    const addCardForm = document.getElementById('addCardForm');
    const newQ = document.getElementById('newQ');
    const newA = document.getElementById('newA');

    function renderTimer() {
      const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
      const s = String(totalSeconds % 60).padStart(2, '0');
      if (timerDisplay) timerDisplay.textContent = m + ':' + s;
      if (toggleTimerBtn) toggleTimerBtn.textContent = running ? 'Pause' : 'Start Focus';
    }

    function renderCard() {
      const c = cards[cardIdx];
      if (!c) return;
      if (cardCounter) cardCounter.textContent = (cardIdx + 1) + ' / ' + cards.length + (c.mastered ? ' • Mastered' : '');
      if (cardSideLabel) cardSideLabel.textContent = flipped ? 'Answer (Click to flip)' : 'Question (Click to flip)';
      if (cardText) cardText.textContent = flipped ? c.a : c.q;
    }

    toggleTimerBtn?.addEventListener('click', () => {
      if (running) {
        running = false;
        clearInterval(timerId);
        renderTimer();
        return;
      }
      running = true;
      timerId = setInterval(() => {
        if (totalSeconds > 0) {
          totalSeconds--;
          renderTimer();
        } else {
          running = false;
          clearInterval(timerId);
          sessions++;
          if (sessionsVal) sessionsVal.textContent = String(sessions);
          if (streakVal) streakVal.textContent = String(streak);
          totalSeconds = baseMinutes * 60;
          renderTimer();
        }
      }, 1000);
      renderTimer();
    });

    resetTimerBtn?.addEventListener('click', () => {
      running = false;
      clearInterval(timerId);
      totalSeconds = baseMinutes * 60;
      renderTimer();
    });

    modeGroup?.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('[data-mins]');
      if (!btn) return;
      baseMinutes = Number(btn.getAttribute('data-mins')) || 25;
      running = false;
      clearInterval(timerId);
      totalSeconds = baseMinutes * 60;
      modeGroup.querySelectorAll('[data-mins]').forEach((b) => {
        const active = Number(b.getAttribute('data-mins')) === baseMinutes;
        b.className = active
          ? 'rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white'
          : 'rounded-md px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-white';
      });
      renderTimer();
    });

    flashcardBox?.addEventListener('click', () => { flipped = !flipped; renderCard(); });
    prevCardBtn?.addEventListener('click', () => { cardIdx = (cardIdx - 1 + cards.length) % cards.length; flipped = false; renderCard(); });
    nextCardBtn?.addEventListener('click', () => { cardIdx = (cardIdx + 1) % cards.length; flipped = false; renderCard(); });
    masterCardBtn?.addEventListener('click', () => {
      if (cards[cardIdx]) cards[cardIdx].mastered = !cards[cardIdx].mastered;
      renderCard();
    });

    addCardForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = newQ?.value?.trim();
      const a = newA?.value?.trim();
      if (!q || !a) return;
      cards.push({ q, a, mastered: false });
      cardIdx = cards.length - 1;
      flipped = false;
      if (newQ) newQ.value = '';
      if (newA) newA.value = '';
      renderCard();
    });

    renderTimer();
    renderCard();
  });
  </script>
</body>
</html>`;

const NEON_VOID_DODGER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>Neon Void Dodger</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#070b19;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;overflow:hidden;user-select:none}
  canvas{display:block;width:100vw;height:100vh}
  .hud{position:fixed;top:14px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;font-variant-numeric:tabular-nums}
  .pill{background:rgba(15,23,42,.78);border:1px solid rgba(56,189,248,.35);padding:8px 14px;border-radius:12px;font-size:13px;font-weight:700;backdrop-filter:blur(6px)}
  .overlay{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(7,11,25,.78);backdrop-filter:blur(6px);text-align:center;padding:24px}
  .card{background:rgba(15,23,42,.92);border:1px solid rgba(99,102,241,.4);border-radius:20px;padding:28px 32px;max-width:360px;box-shadow:0 24px 60px rgba(0,0,0,.45)}
  h1{font-size:24px;font-weight:800;background:linear-gradient(90deg,#38bdf8,#a855f7);-webkit-background-clip:text;color:transparent;margin-bottom:8px}
  p{font-size:13px;color:#94a3b8;line-height:1.5;margin-bottom:18px}
  button{background:linear-gradient(90deg,#4f46e5,#06b6d4);color:#fff;border:0;border-radius:12px;padding:11px 22px;font-size:14px;font-weight:700;cursor:pointer}
  button:hover{filter:brightness(1.1)}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud">
  <div class="pill">SCORE <span id="score">0</span> &nbsp;•&nbsp; COMBO <span id="combo">x1</span></div>
  <div class="pill">BEST <span id="best">0</span></div>
</div>
<div id="ov" class="overlay">
  <div class="card">
    <h1 id="ovTitle">Neon Void Dodger</h1>
    <p id="ovSub">Move with Mouse, WASD, or Arrow keys. Collect cyan cores for combo points and dodge crimson meteors!</p>
    <button id="startBtn">Launch Ship</button>
  </div>
</div>
<script>
document.addEventListener('DOMContentLoaded', () => {
  const c=document.getElementById('c'),ctx=c?.getContext?.('2d');
  if(!c||!ctx)return;
  const scoreEl=document.getElementById('score'),comboEl=document.getElementById('combo'),bestEl=document.getElementById('best');
  const ov=document.getElementById('ov'),ovTitle=document.getElementById('ovTitle'),ovSub=document.getElementById('ovSub'),startBtn=document.getElementById('startBtn');
  let W=0,H=0;function resize(){W=c.width=innerWidth;H=c.height=innerHeight}addEventListener('resize',resize);resize();
  let best=+localStorage.getItem('nvd_best')||0;if(bestEl)bestEl.textContent=best;
  let audioCtx=null;function beep(f,d,t='sine',v=.08){try{if(!audioCtx)audioCtx=new(AudioContext||webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=t;o.frequency.value=f;g.gain.setValueAtTime(v,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+d);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+d)}catch(e){}}
  const keys={};addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  let mouseTarget=null;c?.addEventListener('mousemove',e=>{mouseTarget={x:e.clientX,y:e.clientY}});c?.addEventListener('touchmove',e=>{if(e.touches[0])mouseTarget={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});
  let running=false,score=0,combo=1,comboTimer=0,player,meteors=[],cores=[],parts=[],stars=[],last=0,spawnT=0,coreT=0;
  for(let i=0;i<70;i++)stars.push({x:Math.random(),y:Math.random(),s:Math.random()*2+.5,sp:Math.random()*40+20});
  function burst(x,y,col,n=16){for(let i=0;i<n;i++){const a=Math.random()*6.283,sp=Math.random()*180+40;parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1,col})}}
  function start(){score=0;combo=1;comboTimer=0;player={x:W/2,y:H*.78,r:14};meteors=[];cores=[];parts=[];running=true;if(ov)ov.style.display='none';if(scoreEl)scoreEl.textContent='0';if(comboEl)comboEl.textContent='x1';beep(440,.12,'triangle');last=performance.now()}
  startBtn?.addEventListener('click',start);
  function loop(now){
    requestAnimationFrame(loop);
    const dt=Math.min(.04,(now-last)/1000||.016);last=now;
    ctx.fillStyle='#070b19';ctx.fillRect(0,0,W,H);
    for(const s of stars){s.y=(s.y+s.sp*dt/H)%1;ctx.fillStyle='rgba(148,163,184,.45)';ctx.fillRect(s.x*W,s.y*H,s.s,s.s)}
    if(running){
      const spd=340;
      let dx=0,dy=0;
      if(keys['a']||keys['arrowleft'])dx-=1;if(keys['d']||keys['arrowright'])dx+=1;
      if(keys['w']||keys['arrowup'])dy-=1;if(keys['s']||keys['arrowdown'])dy+=1;
      if(dx||dy){mouseTarget=null;const l=Math.hypot(dx,dy);player.x+=dx/l*spd*dt;player.y+=dy/l*spd*dt}
      else if(mouseTarget){player.x+=(mouseTarget.x-player.x)*Math.min(1,dt*12);player.y+=(mouseTarget.y-player.y)*Math.min(1,dt*12)}
      player.x=Math.max(20,Math.min(W-20,player.x));player.y=Math.max(20,Math.min(H-20,player.y));
      score+=dt*10;if(scoreEl)scoreEl.textContent=Math.floor(score);
      if(comboTimer>0){comboTimer-=dt;if(comboTimer<=0){combo=1;if(comboEl)comboEl.textContent='x1'}}
      spawnT-=dt;if(spawnT<=0){spawnT=Math.max(.18,.62-score/2200);meteors.push({x:Math.random()*(W-40)+20,y:-24,vx:(Math.random()-.5)*70,vy:170+Math.min(280,score*.25)+Math.random()*90,r:13+Math.random()*14})}
      coreT-=dt;if(coreT<=0){coreT=1.4;cores.push({x:Math.random()*(W-60)+30,y:-20,vy:140,r:10})}
      for(let i=cores.length-1;i>=0;i--){
        const k=cores[i];k.y+=k.vy*dt;
        ctx.save();ctx.shadowBlur=16;ctx.shadowColor='#22d3ee';ctx.fillStyle='#22d3ee';ctx.beginPath();ctx.arc(k.x,k.y,k.r,0,6.283);ctx.fill();ctx.restore();
        if(Math.hypot(k.x-player.x,k.y-player.y)<k.r+player.r){cores.splice(i,1);combo=Math.min(8,combo+1);comboTimer=4;score+=25*combo;if(comboEl)comboEl.textContent='x'+combo;burst(k.x,k.y,'#22d3ee',14);beep(660+combo*55,.09,'sine');continue}
        if(k.y>H+30)cores.splice(i,1);
      }
      for(let i=meteors.length-1;i>=0;i--){
        const m=meteors[i];m.x+=m.vx*dt;m.y+=m.vy*dt;
        ctx.save();ctx.shadowBlur=18;ctx.shadowColor='#f43f5e';ctx.fillStyle='#fb7185';ctx.beginPath();ctx.arc(m.x,m.y,m.r,0,6.283);ctx.fill();ctx.restore();
        if(Math.hypot(m.x-player.x,m.y-player.y)<m.r+player.r-3){
          running=false;burst(player.x,player.y,'#fb7185',28);beep(140,.35,'sawtooth',.12);
          const fs=Math.floor(score);if(fs>best){best=fs;localStorage.setItem('nvd_best',best);if(bestEl)bestEl.textContent=best}
          if(ovTitle)ovTitle.textContent='Ship Wrecked!';if(ovSub)ovSub.textContent='Final Score: '+fs+' • Best: '+best;if(startBtn)startBtn.textContent='Play Again';if(ov)ov.style.display='flex';break;
        }
        if(m.y>H+40)meteors.splice(i,1);
      }
      ctx.save();ctx.shadowBlur=20;ctx.shadowColor='#6366f1';ctx.fillStyle='#e0e7ff';ctx.beginPath();ctx.moveTo(player.x,player.y-16);ctx.lineTo(player.x+13,player.y+13);ctx.lineTo(player.x,player.y+7);ctx.lineTo(player.x-13,player.y+13);ctx.closePath();ctx.fill();ctx.restore();
    }
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*1.9;
      if(p.life<=0){parts.splice(i,1);continue}
      ctx.globalAlpha=p.life;ctx.fillStyle=p.col;ctx.fillRect(p.x-2,p.y-2,4,4);ctx.globalAlpha=1;
    }
  }
  requestAnimationFrame(loop);
});
</script>
</body>
</html>`;

export const FEATURED_ARCADE_SAMPLES: PublishedProject[] = [
  {
    id: 'showcase-sample-saas-landing',
    title: 'SaaS Landing Page',
    creator: 'Endlock Studio',
    desc: 'High-converting SaaS landing page with live Monthly/Annual pricing toggle, interactive ROI calculator, and waitlist signup.',
    code: SAAS_LANDING_PAGE_HTML,
    creationType: 'app',
    likes: 164,
    dislikes: 2,
    views: 1240,
    shares: 58,
    comments: [
      {
        id: 'sample-app-c1',
        author: 'DesignOps',
        text: 'Clean pricing toggle and instant ROI slider out of the box!',
        createdAt: Date.now() - 2_400_000,
      },
    ],
    createdAt: Date.now() - 86_400_000 * 1,
    gradient: 'from-indigo-500/25 via-sky-500/20 to-cyan-500/25',
    userCreated: false,
  },
  {
    id: 'showcase-sample-expense-tracker',
    title: 'Expense & Budget Tracker',
    creator: 'LedgerLab',
    desc: 'Interactive monthly budget tracker with category filters, live progress meter, and persistent local expense history.',
    code: EXPENSE_BUDGET_TRACKER_HTML,
    creationType: 'app',
    likes: 142,
    dislikes: 1,
    views: 1080,
    shares: 47,
    comments: [],
    createdAt: Date.now() - 86_400_000 * 2,
    gradient: 'from-emerald-500/25 via-teal-500/20 to-cyan-500/25',
    userCreated: false,
  },
  {
    id: 'showcase-sample-study-dashboard',
    title: 'AI Study Dashboard',
    creator: 'FocusFlow',
    desc: 'Productivity study workspace featuring a Pomodoro focus timer, active-recall flashcards, and daily streak tracking.',
    code: AI_STUDY_DASHBOARD_HTML,
    creationType: 'app',
    likes: 135,
    dislikes: 2,
    views: 990,
    shares: 44,
    comments: [],
    createdAt: Date.now() - 86_400_000 * 3,
    gradient: 'from-violet-500/25 via-indigo-500/20 to-blue-500/25',
    userCreated: false,
  },
  {
    id: 'arcade-sample-void-dodger',
    title: 'Neon Void Dodger',
    creator: 'NovaArcade',
    desc: 'Experimental 60fps Canvas2D space survival mini-game with glowing cores, combo multipliers, and Web Audio synth SFX.',
    code: NEON_VOID_DODGER_HTML,
    creationType: 'game',
    likes: 128,
    dislikes: 3,
    views: 940,
    shares: 42,
    comments: [
      {
        id: 'sample-c1',
        author: 'PixelAce',
        text: 'Super smooth controls — hit x8 combo right before a meteor wave!',
        createdAt: Date.now() - 3_600_000,
      },
    ],
    createdAt: Date.now() - 86_400_000 * 4,
    gradient: 'from-cyan-500/25 via-indigo-500/20 to-violet-500/25',
    userCreated: false,
  },
];
