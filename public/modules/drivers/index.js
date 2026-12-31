import { apiRequest, esc, fmtInr, fmtDateTime, statusBadge } from '/js/api.js';

function renderKpis(s) {
  return `
    <div class="kpi-grid">
      <div class="kpi-card" style="--kpi-color:#be123c"><div class="kpi-label">Registered Drivers</div><div class="kpi-value">${s.totalDrivers}</div><div class="kpi-sub">Active EV accounts</div></div>
      <div class="kpi-card" style="--kpi-color:#059669"><div class="kpi-label">Active RFID Cards</div><div class="kpi-value">${s.activeRfidCards}</div><div class="kpi-sub">${s.blockedRfidCards} blocked</div></div>
      <div class="kpi-card" style="--kpi-color:#1d4ed8"><div class="kpi-label">Wallet Float</div><div class="kpi-value">${fmtInr(s.totalWalletFloat)}</div><div class="kpi-sub">Total prepaid balance</div></div>
      <div class="kpi-card" style="--kpi-color:#d97706"><div class="kpi-label">Open Support</div><div class="kpi-value">${s.openSupportTickets}</div><div class="kpi-sub">Pending disputes / RFID</div></div>
      <div class="kpi-card" style="--kpi-color:#0e7490"><div class="kpi-label">Avg CO₂ Saved</div><div class="kpi-value">${s.avgCo2SavedKg} <span style="font-size:14px">kg</span></div><div class="kpi-sub">Per driver lifetime</div></div>
    </div>`;
}

function openAddDriverModal(ctx, onCreated) {
  ctx.openModal('Register EV Driver', `
    <form id="drv-add-form" class="form-grid">
      <div class="field"><label>Full Name</label><input class="input" name="name" required minlength="2" placeholder="e.g. Rohan Sharma" /></div>
      <div class="form-row">
        <div class="field"><label>Email</label><input class="input" type="email" name="email" required placeholder="rohan@example.com" /></div>
        <div class="field"><label>Phone</label><input class="input" name="phone" placeholder="+91-98..." /></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Membership Tier</label><select class="select" name="tier"><option>Standard</option><option>Plus</option><option>Fleet</option></select></div>
        <div class="field"><label>Opening Wallet (INR)</label><input class="input" type="number" name="walletBalanceInr" value="500" min="0" max="100000" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="drv-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary">Register & Issue RFID</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#drv-cancel').addEventListener('click', close);
    body.querySelector('#drv-add-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await apiRequest('/api/drivers/accounts', {
          method: 'POST',
          body: { ...raw, walletBalanceInr: Number(raw.walletBalanceInr) }
        });
        close();
        ctx.toast(`Driver ${res.driver.name} registered (${res.driver.rfidTag})`);
        onCreated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function openTopUpModal(ctx, driver, onSaved) {
  ctx.openModal(`Top Up Wallet — ${driver.name}`, `
    <form id="drv-topup-form" class="form-grid">
      <div class="muted" style="font-size:12px">Current balance: <strong>${fmtInr(driver.walletBalanceInr)}</strong></div>
      <div class="form-row">
        <div class="field"><label>Amount (INR)</label><input class="input" type="number" name="amountInr" value="500" min="1" max="50000" required /></div>
        <div class="field"><label>Note</label><input class="input" name="note" value="UPI wallet reload" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="tu-cancel">Cancel</button>
        <button type="submit" class="btn btn-emerald">Credit Wallet</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#tu-cancel').addEventListener('click', close);
    body.querySelector('#drv-topup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      try {
        await apiRequest(`/api/drivers/accounts/${encodeURIComponent(driver.id)}/topup`, {
          method: 'POST',
          body: { amountInr: Number(raw.amountInr), note: raw.note }
        });
        close();
        ctx.toast(`Credited ${fmtInr(raw.amountInr)} to ${driver.name}`);
        onSaved();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

function openSupportModal(ctx, drivers, onCreated) {
  ctx.openModal('New Driver Support Ticket', `
    <form id="sup-form" class="form-grid">
      <div class="field"><label>Driver</label><select class="select" name="driverId">${drivers.map((d) => `<option value="${esc(d.id)}">${esc(d.name)} (${esc(d.id)})</option>`).join('')}</select></div>
      <div class="field"><label>Subject</label><input class="input" name="subject" required minlength="3" placeholder="e.g. Refund request for aborted session" /></div>
      <div class="form-row">
        <div class="field"><label>Category</label><select class="select" name="category"><option>Billing</option><option>RFID / Hardware</option><option>App / Account</option></select></div>
        <div class="field"><label>Refund Request (INR)</label><input class="input" type="number" name="refundAmountInr" value="0" min="0" max="50000" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="sup-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Ticket</button>
      </div>
    </form>`, (body, close) => {
    body.querySelector('#sup-cancel').addEventListener('click', close);
    body.querySelector('#sup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(new FormData(e.target).entries());
      try {
        await apiRequest('/api/drivers/support', {
          method: 'POST',
          body: { ...raw, refundAmountInr: Number(raw.refundAmountInr) }
        });
        close();
        ctx.toast('Support ticket created');
        onCreated();
      } catch (err) { ctx.toast(err.message, 'error'); }
    });
  });
}

export async function mount(root, ctx) {
  let state = { tier: 'All', search: '' };

  async function loadAndRender() {
    const qs = new URLSearchParams();
    if (state.tier !== 'All') qs.set('tier', state.tier);
    if (state.search.trim()) qs.set('search', state.search.trim());

    const [summary, accRes, supRes, txnRes] = await Promise.all([
      apiRequest('/api/drivers/summary'),
      apiRequest(`/api/drivers/accounts?${qs.toString()}`),
      apiRequest('/api/drivers/support'),
      apiRequest('/api/drivers/transactions')
    ]);
    const drivers = accRes.drivers || [];
    const tickets = supRes.tickets || [];
    const txns = txnRes.transactions || [];

    root.innerHTML = `
      <div class="mod-drivers">
        ${renderKpis(summary)}

        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Driver Accounts & RFID Tags</h2><div class="card-sub">Manage prepaid wallets, membership tiers & RFID access</div></div>
            <div class="toolbar">
              <input id="drv-search" class="input" placeholder="Search name, email, RFID..." value="${esc(state.search)}" />
              <select id="drv-tier" class="select">${['All', 'Standard', 'Plus', 'Fleet'].map((t) => `<option ${state.tier === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
              <button id="drv-add-btn" class="btn btn-primary btn-sm" type="button">+ Register Driver</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Driver</th><th>Tier</th><th>RFID Tag</th><th>Wallet</th><th>Usage</th><th>Favorite Hub</th><th>Actions</th></tr></thead>
              <tbody>
                ${drivers.length ? drivers.map((d) => `<tr>
                  <td><strong>${esc(d.name)}</strong><div class="muted" style="font-size:11.5px">${esc(d.id)} · ${esc(d.email)}</div></td>
                  <td><span class="badge ${d.tier === 'Fleet' ? 'badge-violet' : d.tier === 'Plus' ? 'badge-blue' : 'badge-gray'}">${esc(d.tier)}</span></td>
                  <td><span class="rfid-chip">${esc(d.rfidTag)}</span><div style="margin-top:3px">${statusBadge(d.rfidStatus)}</div></td>
                  <td class="mono"><strong>${fmtInr(d.walletBalanceInr)}</strong></td>
                  <td class="muted">${d.totalSessions} sess · ${d.totalKwh} kWh</td>
                  <td>${esc(d.favoriteStation)}</td>
                  <td class="flex-row">
                    <button class="btn btn-emerald btn-sm" data-topup="${esc(d.id)}">+ Top Up</button>
                    <button class="btn btn-secondary btn-sm" data-rfid="${esc(d.id)}">${d.rfidStatus === 'Active' ? 'Block RFID' : 'Unblock'}</button>
                  </td>
                </tr>`).join('') : '<tr><td colspan="7" class="empty-state">No drivers match filter</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-even">
          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Support & Refund Disputes</h2><div class="card-sub">Refunding credits driver wallet automatically</div></div>
              <button id="sup-add-btn" class="btn btn-secondary btn-sm" type="button">+ New Ticket</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Ticket</th><th>Driver</th><th>Refund</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${tickets.map((t) => `<tr>
                    <td><strong class="mono">${esc(t.id)}</strong><div style="font-size:11.5px">${esc(t.subject)}</div></td>
                    <td>${esc(t.driverName)}</td>
                    <td class="mono">${fmtInr(t.refundAmountInr)}</td>
                    <td>${statusBadge(t.status)}</td>
                    <td class="flex-row">
                      ${t.status !== 'Resolved' && t.status !== 'Refunded' ? `<button class="btn btn-emerald btn-sm" data-sup="${esc(t.id)}|Resolved">Resolve</button>` : ''}
                      ${t.status !== 'Refunded' && t.refundAmountInr > 0 ? `<button class="btn btn-amber btn-sm" data-sup="${esc(t.id)}|Refunded">Refund</button>` : ''}
                    </td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-header">
              <div><h2 class="card-title">Wallet Transaction Ledger</h2><div class="card-sub">Recent reloads, session debits & refunds</div></div>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Txn</th><th>Driver</th><th>Type</th><th>Amount</th><th>Time</th></tr></thead>
                <tbody>
                  ${txns.map((tx) => `<tr>
                    <td class="mono"><strong>${esc(tx.id)}</strong><div class="muted" style="font-size:11px">${esc(tx.note)}</div></td>
                    <td class="mono">${esc(tx.driverId)}</td>
                    <td>${esc(tx.type)}</td>
                    <td class="mono ${tx.amountInr >= 0 ? 'txn-pos' : 'txn-neg'}">${tx.amountInr >= 0 ? '+' : ''}${fmtInr(tx.amountInr)}</td>
                    <td class="muted">${fmtDateTime(tx.createdAt)}</td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;

    let searchTimer = null;
    root.querySelector('#drv-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadAndRender(), 250);
    });
    root.querySelector('#drv-tier')?.addEventListener('change', (e) => { state.tier = e.target.value; loadAndRender(); });
    root.querySelector('#drv-add-btn')?.addEventListener('click', () => openAddDriverModal(ctx, loadAndRender));
    root.querySelector('#sup-add-btn')?.addEventListener('click', () => openSupportModal(ctx, drivers, loadAndRender));
    root.querySelectorAll('[data-topup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = drivers.find((x) => x.id === btn.dataset.topup);
        if (d) openTopUpModal(ctx, d, loadAndRender);
      });
    });
    root.querySelectorAll('[data-rfid]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const r = await apiRequest(`/api/drivers/accounts/${encodeURIComponent(btn.dataset.rfid)}/rfid-toggle`, { method: 'PATCH' });
          ctx.toast(`RFID ${r.driver.rfidTag} is now ${r.driver.rfidStatus}`);
          loadAndRender();
        } catch (err) { ctx.toast(err.message, 'error'); }
      });
    });
    root.querySelectorAll('[data-sup]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const [id, status] = btn.dataset.sup.split('|');
        try {
          await apiRequest(`/api/drivers/support/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } });
          ctx.toast(`Ticket ${id} marked ${status}`);
          loadAndRender();
        } catch (err) { ctx.toast(err.message, 'error'); }
      });
    });
  }

  await loadAndRender();
  return loadAndRender;
}
