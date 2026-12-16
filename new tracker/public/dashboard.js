if (!localStorage.getItem('token')) location.href = '/';
const $ = id => document.getElementById(id);
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const PAL = ['#0B7A5A','#F5B83D','#1FBF8F','#0B3D36','#8ADBB9','#C98A12','#5BA08A','#E8D08A'];
let all = [], shown = [], budget = 0, editingId = null, charts = {}, wOff = 0;

// ---------- helpers ----------
const localKey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const sum = list => list.reduce((a, e) => a + e.amount, 0);
const fmt = key => new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const inMonth = ym => all.filter(e => localKey(e.date).startsWith(ym));
const byCategory = list => { const o = {}; list.forEach(e => o[e.category] = (o[e.category] || 0) + e.amount); return o; };
function weekDays(offset) { // Mon..Sun date keys; offset 0 = this week, 1 = last week ...
  const s = new Date(); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - (s.getDay() + 6) % 7 - 7 * offset);
  return [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return localKey(d); });
}
const dailyTotals = keys => keys.map(k => sum(all.filter(e => localKey(e.date) === k)));
function toast(msg, bad) { const t = $('toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(t.h); t.h = setTimeout(() => t.className = 'toast', 2500); }
function mk(key, id, cfg) {
  if (!window.Chart) return;
  charts[key]?.destroy();
  cfg.options = { maintainAspectRatio: false, ...cfg.options };
  charts[key] = new Chart($(id), cfg);
}
if (window.Chart) { Chart.defaults.font.family = '"Plus Jakarta Sans", sans-serif'; Chart.defaults.color = '#12211D'; Chart.defaults.borderColor = '#DDE7E2'; }
const rupeeAxis = { beginAtZero: true, ticks: { callback: v => '₹' + v } };
const pieOpts = { plugins: { legend: { position: 'bottom' } } };

// ---------- pages ----------
const PAGES = ['dashboard', 'expenses', 'weekly', 'monthly', 'yearly', 'recurring', 'profile'];
const SUBS = { dashboard: "Here's your spending overview.", expenses: 'Add, edit, search and export expenses.', weekly: 'Track every day of the week.', monthly: 'See where your month went.', yearly: 'Your spending across the year.', recurring: 'Bills that repeat every month.', profile: 'Your account and budget.' };
function route() {
  const p = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
  PAGES.forEach(x => { $('page-' + x).hidden = x !== p; document.querySelector(`a[href="#${x}"]`).classList.toggle('active', x === p); });
  $('sub').textContent = SUBS[p];
  renderPage(p);
}
function renderPage(p = location.hash.slice(1) || 'dashboard') {
  ({ dashboard: renderDashboard, weekly: renderWeekly, monthly: renderMonthly, yearly: renderYearly }[p] || (() => {}))();
}
window.addEventListener('hashchange', route);
$('hello').textContent = `Hi ${localStorage.getItem('name') || ''}`;
$('logout').onclick = () => { localStorage.clear(); location.href = '/'; };

// ---------- dashboard ----------
function renderDashboard() {
  const now = new Date(), ym = localKey(now).slice(0, 7), month = inMonth(ym), spent = sum(month);
  $('total').textContent = money(sum(all)); $('month').textContent = money(spent);
  $('avg').textContent = money(Math.round(spent / now.getDate()));
  if (budget) {
    const pct = spent / budget * 100;
    $('budgetFill').style.width = Math.min(pct, 100) + '%';
    $('budgetFill').className = pct >= 100 ? 'red' : pct >= 70 ? 'yellow' : '';
    $('budgetText').textContent = `${money(spent)} of ${money(budget)} used (${Math.round(pct)}%)`;
    $('budgetLeft').textContent = money(budget - spent);
  } else { $('budgetFill').style.width = '0'; $('budgetLeft').textContent = 'Not set'; $('budgetText').textContent = 'Set a monthly budget in Profile.'; }

  const tw = sum(dailyTotals(weekDays(0)).map(a => ({ amount: a }))), lw = sum(dailyTotals(weekDays(1)).map(a => ({ amount: a })));
  const big = [...month].sort((a, b) => b.amount - a.amount)[0];
  const top = Object.entries(byCategory(month)).sort((a, b) => b[1] - a[1])[0];
  const ins = [];
  if (lw) ins.push(tw > lw ? `You spent ${Math.round((tw - lw) / lw * 100)}% more this week than last week.` : `Good going! You spent ${Math.round((lw - tw) / lw * 100)}% less this week than last week.`);
  if (top) ins.push(`${top[0]} is your biggest spending category this month (${money(top[1])}).`);
  if (big) ins.push(`Your biggest expense this month was "${big.title}" for ${money(big.amount)}.`);
  if (budget && spent > budget) ins.push(`You are ${money(spent - budget)} over your monthly budget.`);
  else if (budget && spent >= budget * 0.7) ins.push('You have used more than 70% of your monthly budget.');
  $('insights').innerHTML = (ins.length ? ins : ['Add a few expenses to see insights here.']).map(i => `<li>${esc(i)}</li>`).join('');

  mk('dash1', 'weekChart', { type: 'bar', options: { scales: { y: rupeeAxis } }, data: { labels: DAYS, datasets: [
    { label: 'This week', data: dailyTotals(weekDays(0)), backgroundColor: '#0B7A5A', borderRadius: 6 },
    { label: 'Last week', data: dailyTotals(weekDays(1)), backgroundColor: '#F5B83D', borderRadius: 6 }] } });
  const c = byCategory(month);
  mk('dash2', 'pieChart', { type: 'doughnut', options: pieOpts, data: { labels: Object.keys(c), datasets: [{ data: Object.values(c), backgroundColor: PAL }] } });
}

// ---------- weekly tracker ----------
function renderWeekly() {
  const keys = weekDays(wOff), day = dailyTotals(keys), pday = dailyTotals(weekDays(wOff + 1));
  const tot = day.reduce((a, b) => a + b, 0), ptot = pday.reduce((a, b) => a + b, 0), mx = Math.max(...day);
  $('wLabel').textContent = `${fmt(keys[0])} – ${fmt(keys[6])}`;
  $('wNextBtn').disabled = wOff === 0;
  $('wTotal').textContent = money(tot); $('wPrev').textContent = money(ptot); $('wAvg').textContent = money(Math.round(tot / 7));
  $('wHigh').textContent = mx ? `${DAYS[day.indexOf(mx)]} · ${money(mx)}` : '–';
  mk('w', 'wChart', { type: 'bar', options: { scales: { y: rupeeAxis } }, data: { labels: DAYS, datasets: [
    { label: 'Selected week', data: day, backgroundColor: '#0B7A5A', borderRadius: 6 },
    { label: 'Previous week', data: pday, type: 'line', borderColor: '#1FBF8F', backgroundColor: '#1FBF8F', tension: .3 }] } });
  $('wTable').innerHTML = keys.map((k, i) => `<tr><td><b>${DAYS[i]}</b></td><td>${fmt(k)}</td><td>${all.filter(e => localKey(e.date) === k).length} items</td><td class="amt">${money(day[i])}</td><td style="width:32%"><div class="bar"><i style="width:${mx ? day[i] / mx * 100 : 0}%"></i></div></td></tr>`).join('');
}
$('wPrevBtn').onclick = () => { wOff++; renderWeekly(); };
$('wNextBtn').onclick = () => { if (wOff > 0) { wOff--; renderWeekly(); } };

// ---------- monthly report ----------
function renderMonthly() {
  const ym = $('mPick').value || localKey(new Date()).slice(0, 7), [y, m] = ym.split('-').map(Number);
  const list = inMonth(ym), dim = new Date(y, m, 0).getDate(), days = Array(dim).fill(0);
  list.forEach(e => days[+localKey(e.date).slice(8, 10) - 1] += e.amount);
  const tot = sum(list), cats = byCategory(list), top = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
  $('mTotal').textContent = money(tot); $('mAvg').textContent = money(Math.round(tot / dim));
  $('mBudget').textContent = budget ? `${Math.round(tot / budget * 100)}%` : 'Not set';
  $('mTop').textContent = top ? `${top[0]} · ${money(top[1])}` : '–';
  mk('mDaily', 'mChart', { type: 'bar', options: { scales: { y: rupeeAxis }, plugins: { legend: { display: false } } }, data: { labels: days.map((_, i) => i + 1), datasets: [{ label: 'Spent', data: days, backgroundColor: '#1FBF8F', borderRadius: 4 }] } });
  mk('mCat', 'mPie', { type: 'doughnut', options: pieOpts, data: { labels: Object.keys(cats), datasets: [{ data: Object.values(cats), backgroundColor: PAL }] } });
}
$('mPick').onchange = renderMonthly;

// ---------- yearly report ----------
function renderYearly() {
  const years = [...new Set(all.map(e => +localKey(e.date).slice(0, 4)).concat(new Date().getFullYear()))].sort((a, b) => b - a);
  const prev = +$('yPick').value; $('yPick').innerHTML = years.map(y => `<option>${y}</option>`).join('');
  $('yPick').value = years.includes(prev) ? prev : years[0];
  const y = +$('yPick').value, list = all.filter(e => localKey(e.date).startsWith(y + '-')), months = Array(12).fill(0);
  list.forEach(e => months[+localKey(e.date).slice(5, 7) - 1] += e.amount);
  const tot = sum(list), mx = Math.max(...months), cats = byCategory(list);
  $('yTotal').textContent = money(tot); $('yAvg').textContent = money(Math.round(tot / 12));
  $('yHigh').textContent = mx ? `${MONTHS[months.indexOf(mx)]} · ${money(mx)}` : '–'; $('yCount').textContent = list.length;
  const sets = [{ label: 'Spent', data: months, backgroundColor: '#1FBF8F', borderRadius: 6 }];
  if (budget) sets.push({ label: 'Monthly budget', data: Array(12).fill(budget), type: 'line', borderColor: '#C8372D', borderDash: [6, 4], pointRadius: 0 });
  mk('y', 'yChart', { type: 'bar', options: { scales: { y: rupeeAxis } }, data: { labels: MONTHS, datasets: sets } });
  const ce = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  mk('yc', 'yCatChart', { type: 'bar', options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: rupeeAxis } }, data: { labels: ce.map(c => c[0]), datasets: [{ data: ce.map(c => c[1]), backgroundColor: '#0B7A5A', borderRadius: 6 }] } });
}
$('yPick').onchange = renderYearly;

// ---------- expenses page ----------
async function loadCategories() {
  const cats = await api('/categories'), opts = cats.map(c => `<option>${esc(c)}</option>`).join('');
  $('category').innerHTML = opts; $('rCategory').innerHTML = opts;
  $('fCat').innerHTML = '<option value="">All categories</option>' + opts;
}
async function loadList() {
  const q = new URLSearchParams({ search: $('search').value, category: $('fCat').value, from: $('from').value, to: $('to').value });
  shown = await api('/expenses?' + q);
  $('list').innerHTML = shown.length ? shown.map(e => `<tr>
    <td>${new Date(e.date).toLocaleDateString('en-IN')}</td>
    <td>${esc(e.title)}${e.note ? `<br><small>${esc(e.note)}</small>` : ''}</td>
    <td><span class="pill">${esc(e.category)}</span></td>
    <td class="amt">${money(e.amount)}</td>
    <td><div class="row"><button class="ghost" onclick="startEdit('${e._id}')">Edit</button><button class="danger" onclick="removeExpense('${e._id}')">Delete</button></div></td>
  </tr>`).join('') : '<tr><td colspan="5">No expenses match. Add one or clear the filters.</td></tr>';
}
$('plus').onclick = () => $('amount').value = (+$('amount').value || 0) + 100;
$('minus').onclick = () => $('amount').value = Math.max(0, (+$('amount').value || 0) - 100);
$('amount').onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); (e.key === 'ArrowUp' ? $('plus') : $('minus')).click(); } };
$('amount').onwheel = e => e.preventDefault();
function resetForm() { editingId = null; $('expForm').reset(); $('date').valueAsDate = new Date(); $('formTitle').textContent = $('saveBtn').textContent = 'Add expense'; $('cancelEdit').hidden = true; }
$('expForm').onsubmit = async e => {
  e.preventDefault();
  const body = { title: $('title').value, amount: Math.round(+$('amount').value), category: $('category').value, date: $('date').value, note: $('note').value };
  try {
    if (editingId) { await api('/expense/' + editingId, 'PUT', body); toast('Expense updated ✓'); }
    else { await api('/expense', 'POST', body); toast('Expense added ✓'); }
    resetForm(); refresh();
  } catch (err) { toast(err.message, true); }
};
window.startEdit = id => {
  const e = shown.find(x => x._id === id); editingId = id;
  $('title').value = e.title; $('amount').value = e.amount; $('category').value = e.category; $('date').value = e.date.slice(0, 10); $('note').value = e.note || '';
  $('formTitle').textContent = 'Edit expense'; $('saveBtn').textContent = 'Save changes'; $('cancelEdit').hidden = false; scrollTo({ top: 0, behavior: 'smooth' });
};
$('cancelEdit').onclick = resetForm;
window.removeExpense = async id => { if (!confirm('Delete this expense?')) return; await api('/expense/' + id, 'DELETE'); toast('Expense deleted'); refresh(); };
$('addCat').onclick = async () => { try { await api('/categories', 'POST', { name: $('newCat').value }); toast('Category added ✓'); $('newCat').value = ''; loadCategories(); } catch (err) { toast(err.message, true); } };
let t; $('search').oninput = () => { clearTimeout(t); t = setTimeout(loadList, 300); };
['fCat', 'from', 'to'].forEach(id => $(id).onchange = loadList);
$('clear').onclick = () => { ['search', 'fCat', 'from', 'to'].forEach(id => $(id).value = ''); loadList(); };
$('exportBtn').onclick = () => {
  const rows = [['Date', 'Title', 'Category', 'Amount', 'Note'], ...shown.map(e => [localKey(e.date), e.title, e.category, e.amount, e.note || ''])];
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'expenses.csv'; a.click();
  toast('Downloaded expenses.csv ✓');
};

// ---------- tables from the API (monthly summary, category totals) ----------
async function loadReports() {
  const [monthly, cats] = await Promise.all([api('/expense/monthly'), api('/expense/category')]);
  $('monthly').innerHTML = monthly.map(m => `<tr><td>${MONTHS[m.month - 1]} ${m.year}</td><td>${m.count} items</td><td class="amt">${money(m.total)}</td></tr>`).join('') || '<tr><td>No data yet</td></tr>';
  const max = cats[0] ? cats[0].total : 1;
  $('byCat').innerHTML = cats.map(c => `<p><span>${esc(c.category)}</span><b>${money(c.total)}</b></p><div class="bar"><i style="width:${c.total / max * 100}%"></i></div>`).join('') || '<p>No data yet</p>';
}

// ---------- recurring ----------
async function loadRecurring() {
  const list = await api('/recurring');
  $('recList').innerHTML = list.map(r => `<tr><td>${esc(r.title)}<br><small>Every month on day ${r.day}</small></td><td><span class="pill">${esc(r.category)}</span></td><td class="amt">${money(r.amount)}</td><td><button class="danger" onclick="removeRec('${r._id}')">Remove</button></td></tr>`).join('') || '<tr><td>No recurring expenses yet.</td></tr>';
}
$('recForm').onsubmit = async e => {
  e.preventDefault();
  try {
    await api('/recurring', 'POST', { title: $('rTitle').value, amount: Math.round(+$('rAmount').value), category: $('rCategory').value, day: +$('rDay').value });
    $('recForm').reset(); toast('Recurring expense saved ✓');
    const r = await api('/recurring/run', 'POST'); if (r.added) toast(`${r.added} recurring expense added for this month ✓`);
    refresh();
  } catch (err) { toast(err.message, true); }
};
window.removeRec = async id => { if (!confirm('Remove this recurring expense?')) return; await api('/recurring/' + id, 'DELETE'); toast('Removed'); loadRecurring(); };

// ---------- profile ----------
$('profileForm').onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await api('/profile', 'PUT', { name: $('pName').value, monthlyBudget: $('pBudget').value, currentPassword: $('pCur').value, newPassword: $('pNew').value });
    localStorage.setItem('name', r.user.name); $('hello').textContent = `Hi ${r.user.name}`;
    $('pCur').value = $('pNew').value = ''; toast('Profile saved ✓'); refresh();
  } catch (err) { toast(err.message, true); }
};

// ---------- load everything ----------
async function refresh() {
  try {
    const [expenses, profile] = await Promise.all([api('/expenses'), api('/profile')]);
    all = expenses; budget = profile.monthlyBudget || 0;
    $('pName').value = profile.name; $('pBudget').value = budget || '';
    renderPage(); loadList(); loadReports(); loadRecurring();
  } catch (err) { toast(err.message, true); }
}
$('date').valueAsDate = new Date();
$('mPick').value = localKey(new Date()).slice(0, 7);
route();
api('/recurring/run', 'POST').then(r => { if (r.added) toast(`${r.added} recurring expense added for this month ✓`); })
  .catch(() => {}).finally(() => loadCategories().then(refresh));
