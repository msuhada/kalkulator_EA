(function () {
  const registry = window.EA_REGISTRY || [];
  if (!registry.length) return;

  const eaSelect = document.getElementById("eaSelect");
  const eaHeader = document.getElementById("eaHeader");
  const inputsContainer = document.getElementById("inputsContainer");
  const outputsContainer = document.getElementById("outputsContainer");
  const alertsContainer = document.getElementById("alertsContainer");
  const simTable = document.getElementById("simTable");
  const simSubtitle = document.getElementById("simSubtitle");
  const btnReset = document.getElementById("btnReset");
  const btnCopy = document.getElementById("btnCopy");
  const btnDownloadSet = document.getElementById("btnDownloadSet");
  const toastEl = document.getElementById("toast");

  let activeIndex = 0;

  function getActiveEA() {
    return registry[activeIndex];
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function loadSavedState(ea) {
    try {
      const raw = localStorage.getItem("ahda_calc_" + ea.id);
      if (raw) Object.assign(ea.state, JSON.parse(raw));
    } catch (_) {}
  }

  function saveState(ea) {
    try {
      localStorage.setItem("ahda_calc_" + ea.id, JSON.stringify(ea.state));
    } catch (_) {}
  }

  function renderHeader(ea) {
    eaHeader.innerHTML = `
      <div>
        <h1>${ea.name}</h1>
        <p>${ea.subtitle}</p>
      </div>
      <span class="badge">${ea.badge}</span>
    `;
  }

  function renderInputs(ea) {
    const s = ea.state;
    const presetOptions = Object.entries(ea.brokerPresets)
      .map(([k, p]) => `<option value="${k}" ${s.brokerPreset === k ? "selected" : ""}>${p.label}</option>`)
      .join("");
    const activePreset = ea.brokerPresets[s.brokerPreset];

    const styles = [
      { key: "balanced", label: "Seimbang (Tahan 3 Pip)" },
      { key: "aggressive", label: "Agresif (Gaya PF 3.08)" },
      { key: "n4", label: "Target N4 (Swing)" }
    ];

    const sessions = [
      { key: "ny", label: "New York (13:00–18:00)" },
      { key: "asia_london", label: "Asia–London (02:00–14:00)" },
      { key: "london_ny", label: "London–NY (08:00–17:00)" },
      { key: "full", label: "Full Aktif (01:00–18:00)" }
    ];

    inputsContainer.innerHTML = `
      <div class="section-label">Profil Broker &amp; Akun</div>
      <div class="field">
        <label for="fBrokerPreset">Preset Pair / Tipe Akun</label>
        <select id="fBrokerPreset">${presetOptions}</select>
        <small>${activePreset ? activePreset.hint : ""}</small>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="fBalance">Modal di MT5 (${s.currency})</label>
          <input id="fBalance" type="number" step="any" min="1" value="${s.balance}" />
          <small>Akun Cent: isi angka USC (mis. $100 = 10000)</small>
        </div>
        <div class="field">
          <label for="fVal1000">Profit 0.01 lot / 1000 pts (${s.currency})</label>
          <input id="fVal1000" type="number" step="any" min="0.01" value="${s.val1000_001}" />
          <small>XAUUSDm = 1.0 | Cent 100oz = 100 | Cent 1oz = 1</small>
        </div>
      </div>

      <div class="section-label">Lot &amp; Jarak Market</div>
      <div class="field-row">
        <div class="field">
          <label for="fBaseLot">Base Lot (InpBaseLot)</label>
          <input id="fBaseLot" type="number" step="0.01" min="0.01" value="${s.baseLot}" />
        </div>
        <div class="field">
          <label for="fLotMult">Lot Multiplier (1.0 = Flat)</label>
          <input id="fLotMult" type="number" step="0.05" min="1" value="${s.lotMult}" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="fSpread">Spread Normal Broker (Points)</label>
          <input id="fSpread" type="number" step="10" min="1" value="${s.spread}" />
          <small>XAU 3-digit: 3 pip = 300 pts | 2-digit: 30 pts</small>
        </div>
        <div class="field">
          <label for="fGridStep">Grid Step (Points)</label>
          <input id="fGridStep" type="number" step="50" min="50" value="${s.gridStep}" />
        </div>
      </div>

      <div class="section-label">Gaya Setting Rekomendasi</div>
      <div class="chip-group" id="styleChips">
        ${styles.map((st) => `<button type="button" class="chip ${s.style === st.key ? "active" : ""}" data-style="${st.key}">${st.label}</button>`).join("")}
      </div>

      <div class="section-label">Fine-Tuning Manual (Opsional)</div>
      <div class="field-row">
        <div class="field">
          <label for="fTrailStartPts">Trail Start (Points)</label>
          <input id="fTrailStartPts" type="number" step="50" min="50" value="${s.trailStartPts}" />
        </div>
        <div class="field">
          <label for="fTrailMinPts">Trail Min Lock (Points)</label>
          <input id="fTrailMinPts" type="number" step="50" min="10" value="${s.trailMinLockPts}" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="fBepTrig">BEP Trigger (Points)</label>
          <input id="fBepTrig" type="number" step="50" min="0" value="${s.bepTriggerPts}" />
        </div>
        <div class="field">
          <label for="fBepOff">BEP Buffer (Points)</label>
          <input id="fBepOff" type="number" step="50" min="0" value="${s.bepOffsetPts}" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="fPrevMin">N-1 Mulai Layer &gt;= N</label>
          <input id="fPrevMin" type="number" step="1" min="2" max="10" value="${s.prevMinLayer}" />
        </div>
        <div class="field">
          <label for="fMaxDd">Max Drawdown Stop (%)</label>
          <input id="fMaxDd" type="number" step="1" min="1" max="100" value="${s.maxDdPct}" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="fSessionPreset">Jam Trading (Server UTC)</label>
          <select id="fSessionPreset">
            ${sessions.map((sn) => `<option value="${sn.key}" ${s.sessionPreset === sn.key ? "selected" : ""}>${sn.label}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="fUseN4Tp">Auto TP di Level N4?</label>
          <select id="fUseN4Tp">
            <option value="false" ${!s.useN4Tp ? "selected" : ""}>Tidak (0.0 — ikut Trailing)</option>
            <option value="true" ${s.useN4Tp ? "selected" : ""}>Ya (Close Profit saat N4)</option>
          </select>
        </div>
      </div>
    `;

    bindInputEvents(ea);
  }

  function bindInputEvents(ea) {
    const s = ea.state;
    const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);

    on("fBrokerPreset", "change", (e) => {
      ea.applyBrokerPreset(e.target.value, s);
      saveState(ea);
      renderInputs(ea);
      renderResults(ea);
    });

    document.querySelectorAll("#styleChips .chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        ea.applyStyle(btn.dataset.style, s);
        saveState(ea);
        renderInputs(ea);
        renderResults(ea);
      });
    });

    const numBind = (id, field, minVal) => {
      on(id, "input", (e) => {
        const v = parseFloat(e.target.value);
        if (!isNaN(v) && v >= minVal) {
          s[field] = v;
          saveState(ea);
          renderResults(ea);
        }
      });
    };

    numBind("fBalance", "balance", 1);
    numBind("fVal1000", "val1000_001", 0.001);
    numBind("fBaseLot", "baseLot", 0.01);
    numBind("fLotMult", "lotMult", 1);
    numBind("fSpread", "spread", 1);
    numBind("fGridStep", "gridStep", 50);
    numBind("fTrailStartPts", "trailStartPts", 10);
    numBind("fTrailMinPts", "trailMinLockPts", 1);
    numBind("fBepTrig", "bepTriggerPts", 0);
    numBind("fBepOff", "bepOffsetPts", 0);
    numBind("fPrevMin", "prevMinLayer", 2);
    numBind("fMaxDd", "maxDdPct", 1);

    on("fSessionPreset", "change", (e) => {
      s.sessionPreset = e.target.value;
      saveState(ea);
      renderResults(ea);
    });

    on("fUseN4Tp", "change", (e) => {
      s.useN4Tp = e.target.value === "true";
      saveState(ea);
      renderResults(ea);
    });
  }

  function renderResults(ea) {
    const res = ea.compute(ea.state);

    alertsContainer.innerHTML = res.alerts
      .map((a) => `<div class="alert alert-${a.type}">${a.msg}</div>`)
      .join("");

    const kpiHtml = `
      <div class="kpi-grid">
        ${res.kpis.map((k) => `
          <div class="kpi-box">
            <div class="kpi-label">${k.label}</div>
            <div class="kpi-val ${k.cls || ""}">${k.val}</div>
          </div>
        `).join("")}
      </div>
    `;

    const groupsHtml = res.groups
      .map((g) => `
        <div class="out-group">
          <div class="out-group-title">${g.title}</div>
          ${g.rows.map((r) => `
            <div class="out-row">
              <span class="out-name">${r.label}</span>
              <span class="out-val">${r.val}</span>
            </div>
          `).join("")}
        </div>
      `)
      .join("");

    outputsContainer.innerHTML = kpiHtml + groupsHtml;

    simSubtitle.textContent = res.simSubtitle;
    simTable.innerHTML = `
      <thead>
        <tr>
          <th>Layer</th>
          <th>Lot Layer</th>
          <th>Total Lot</th>
          <th>Jarak dr L1</th>
          <th>Profit Saat Sentuh (Net)</th>
          <th>Jika Balik ke N-1 (+Buf)</th>
          <th>Risiko SL L1</th>
        </tr>
      </thead>
      <tbody>
        ${res.layers.map((row) => {
          const touchTxt = row.lv === 1 ? "Entry Awal" : res.fmtMoney(row.netMoney);
          const touchCls = row.lv === 1 ? "muted-note" : (row.netMoney >= 0 ? "text-green" : "text-red");
          const revTxt = row.revNetMoney === null ? "—" : res.fmtMoney(row.revNetMoney);
          const revCls = row.revNetMoney === null ? "muted-note" : (row.revNetMoney >= 0 ? "text-green" : "text-red");
          return `
            <tr>
              <td><strong>L${row.lv}</strong></td>
              <td>${row.lot.toFixed(2)}</td>
              <td>${row.cumLot.toFixed(2)}</td>
              <td>+${row.distPts} pts</td>
              <td class="${touchCls}">${touchTxt}</td>
              <td class="${revCls}">${revTxt}</td>
              <td>${row.lv === 1 ? row.riskPct.toFixed(2) + "%" : "—"}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    `;
  }

  function populateSelect() {
    eaSelect.innerHTML = registry
      .map((ea, idx) => `<option value="${idx}">${ea.name}</option>`)
      .join("");
  }

  eaSelect.addEventListener("change", (e) => {
    activeIndex = Number(e.target.value) || 0;
    const ea = getActiveEA();
    renderHeader(ea);
    renderInputs(ea);
    renderResults(ea);
  });

  btnReset.addEventListener("click", () => {
    const ea = getActiveEA();
    Object.assign(ea.state, ea.getDefaultState());
    saveState(ea);
    renderInputs(ea);
    renderResults(ea);
    showToast("Setting dikembalikan ke default");
  });

  btnCopy.addEventListener("click", async () => {
    const ea = getActiveEA();
    const res = ea.compute(ea.state);
    const lines = [`=== ${ea.name} (${ea.state.currency} ${ea.state.balance}) ===`];
    res.groups.forEach((g) => {
      lines.push("", g.title);
      g.rows.forEach((r) => lines.push(`${r.label}: ${r.val}`));
    });
    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Setting disalin ke clipboard");
    } catch (_) {
      showToast("Gagal menyalin otomatis, silakan salin manual");
    }
  });

  btnDownloadSet.addEventListener("click", () => {
    const ea = getActiveEA();
    const res = ea.compute(ea.state);
    const lines = [`; ${ea.name} Preset generated by AHDA EA Calculator`];
    Object.entries(res.setParams).forEach(([k, v]) => {
      lines.push(`${k}=${v}`);
    });
    const blob = new Blob([lines.join("\r\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ea.id}_lot${ea.state.baseLot.toFixed(2)}.set`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("File .set berhasil diunduh");
  });

  // Init
  registry.forEach(loadSavedState);
  populateSelect();
  const ea = getActiveEA();
  renderHeader(ea);
  renderInputs(ea);
  renderResults(ea);
})();
