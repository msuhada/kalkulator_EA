(function () {
  window.EA_REGISTRY = window.EA_REGISTRY || [];

  function roundMoney(v) {
    if (v >= 100) return Math.round(v);
    if (v >= 10) return Math.round(v * 2) / 2;
    return Math.round(v * 10) / 10;
  }

  function lotAtLevel(baseLot, mult, maxLot, lv) {
    let l = baseLot;
    for (let i = 1; i < lv; i++) l *= mult;
    l = Math.min(l, maxLot);
    l = Math.max(l, 0.01);
    return Math.floor(l * 100 + 1e-9) / 100;
  }

  function buildStyleValues(style, spread, gridStep) {
    const step = Math.max(50, gridStep);
    if (style === "aggressive") {
      return {
        trailStartPts: Math.max(spread + 100, Math.round((step * 0.17) / 50) * 50),
        trailMinLockPts: Math.max(100, Math.round((step * 0.056) / 50) * 50),
        retracePct: 45,
        bepTriggerPts: Math.round((step * 0.67) / 50) * 50,
        bepOffsetPts: Math.max(100, Math.round((step * 0.083) / 50) * 50),
        sl1Pts: Math.round((step * 2.78) / 100) * 100,
        sl2Pts: Math.round((step * 1.39) / 100) * 100,
        prevMinLayer: 2,
        prevBufferPts: Math.max(100, Math.round((step * 0.11) / 50) * 50),
        useN4Tp: false
      };
    }
    if (style === "n4") {
      return {
        trailStartPts: Math.round((step * 1.67) / 100) * 100,
        trailMinLockPts: Math.round((step * 0.56) / 100) * 100,
        retracePct: 45,
        bepTriggerPts: Math.round((step * 1.11) / 100) * 100,
        bepOffsetPts: Math.round((step * 0.167) / 50) * 50,
        sl1Pts: Math.round((step * 2.78) / 100) * 100,
        sl2Pts: Math.round((step * 1.39) / 100) * 100,
        prevMinLayer: 4,
        prevBufferPts: Math.max(100, Math.round((step * 0.11) / 50) * 50),
        useN4Tp: true
      };
    }
    const trailStart = Math.max(
      Math.round((spread * 2.6) / 100) * 100,
      Math.round((step * 0.45) / 100) * 100
    );
    return {
      trailStartPts: trailStart,
      trailMinLockPts: Math.max(
        Math.round((spread * 1.0) / 50) * 50,
        Math.round((trailStart * 0.35) / 50) * 50
      ),
      retracePct: 45,
      bepTriggerPts: Math.round((step * 0.67) / 50) * 50,
      bepOffsetPts: Math.max(150, Math.round((step * 0.11) / 50) * 50),
      sl1Pts: Math.round((step * 2.78) / 100) * 100,
      sl2Pts: Math.round((step * 1.39) / 100) * 100,
      prevMinLayer: 2,
      prevBufferPts: Math.max(100, Math.round((step * 0.11) / 50) * 50),
      useN4Tp: false
    };
  }

  function getDefaultState() {
    return {
      style: "balanced",
      balance: 5000,
      val1000_001: 1.0,
      baseLot: 0.10,
      lotMult: 1.0,
      maxLot: 10.0,
      spread: 200,
      gridStep: 1800,
      sessionPreset: "ny",
      maxDdPct: 10,
      ...buildStyleValues("balanced", 200, 1800)
    };
  }

  const state = getDefaultState();

  function applyStyle(styleKey, cur) {
    cur.style = styleKey;
    Object.assign(cur, buildStyleValues(styleKey, cur.spread, cur.gridStep));
  }

  function compute(cur) {
    const moneyPerPt001 = cur.val1000_001 / 1000.0;
    const lotFactorBase = cur.baseLot / 0.01;
    const baseMoneyPerPt = moneyPerPt001 * lotFactorBase;

    const maxSpread = Math.max(cur.spread + 150, Math.ceil((cur.spread * 1.65) / 50) * 50);
    const overshoot = Math.max(100, Math.round((cur.gridStep * 0.45) / 100) * 100);

    const layers = [];
    let cumLot = 0;
    for (let lv = 1; lv <= 8; lv++) {
      const lot = lotAtLevel(cur.baseLot, cur.lotMult, cur.maxLot, lv);
      const distPts = (lv - 1) * cur.gridStep;
      cumLot = Math.round((cumLot + lot) * 100) / 100;

      let grossAtReachPts = 0;
      let prevSpreadCostPts = 0;
      for (let k = 1; k < lv; k++) {
        const kLot = lotAtLevel(cur.baseLot, cur.lotMult, cur.maxLot, k);
        grossAtReachPts += kLot * (lv - k) * cur.gridStep;
        prevSpreadCostPts += kLot * cur.spread;
      }
      const netMoney = ((grossAtReachPts - prevSpreadCostPts) / 0.01) * moneyPerPt001;

      let revNetMoney = null;
      if (lv >= 2) {
        const exitPts = (lv - 2) * cur.gridStep + cur.prevBufferPts;
        let revPts = 0;
        for (let k = 1; k <= lv; k++) {
          const kLot = lotAtLevel(cur.baseLot, cur.lotMult, cur.maxLot, k);
          const kOpenPts = (k - 1) * cur.gridStep;
          revPts += kLot * (exitPts - kOpenPts - cur.spread);
        }
        revNetMoney = (revPts / 0.01) * moneyPerPt001;
      }

      const l1SlRiskMoney = cur.sl1Pts * baseMoneyPerPt + cur.spread * baseMoneyPerPt;
      const riskPct = cur.balance > 0 ? (l1SlRiskMoney / cur.balance) * 100 : 0;

      layers.push({
        lv,
        lot,
        cumLot,
        distPts,
        netMoney,
        revNetMoney,
        riskPct
      });
    }

    const n4Net = layers[3].netMoney;
    const trailStartMoney = roundMoney(cur.trailStartPts * baseMoneyPerPt);
    const trailMinLockMoney = roundMoney(cur.trailMinLockPts * baseMoneyPerPt);
    const basketTpMoney = cur.useN4Tp ? Math.max(1, roundMoney(n4Net * 0.95)) : 0;
    const l1SlMoney = cur.sl1Pts * baseMoneyPerPt;
    const l1RiskPct = cur.balance > 0 ? (l1SlMoney / cur.balance) * 100 : 0;

    let startTime = "13:00";
    let endTime = "18:00";
    if (cur.sessionPreset === "asia_london") {
      startTime = "02:00";
      endTime = "14:00";
    } else if (cur.sessionPreset === "london_ny") {
      startTime = "08:00";
      endTime = "17:00";
    } else if (cur.sessionPreset === "full") {
      startTime = "01:00";
      endTime = "18:00";
    }

    const alerts = [];
    if (cur.trailMinLockPts <= cur.spread) {
      alerts.push({
        type: "danger",
        msg: `MinLock Trailing (${cur.trailMinLockPts} pts) <= Spread (${cur.spread} pts). Rawan slippage saat live — naikkan Trail MinLock atau pilih gaya Seimbang.`
      });
    } else if (cur.trailStartPts < cur.spread * 2) {
      alerts.push({
        type: "warn",
        msg: `TrailStart (${cur.trailStartPts} pts) kurang dari 2× spread (${cur.spread * 2} pts). Rawan cepat tertutup saat volatil.`
      });
    }
    if (l1RiskPct > 5) {
      alerts.push({
        type: "danger",
        msg: `Risiko SL L1 (${l1RiskPct.toFixed(1)}% dari saldo) terlalu besar. Turunkan Base Lot atau tambah modal.`
      });
    } else if (l1RiskPct > 2.5) {
      alerts.push({
        type: "warn",
        msg: `Risiko SL L1 = ${l1RiskPct.toFixed(1)}% per posisi. Batas aman ideal untuk pyramid biasanya 1%–2% per L1.`
      });
    } else {
      alerts.push({
        type: "ok",
        msg: `Risiko SL L1 terkendali (${l1RiskPct.toFixed(2)}% per posisi) dan jarak trailing aman di atas spread (${cur.spread} pts).`
      });
    }

    if (cur.bepOffsetPts > 0 && cur.bepTriggerPts <= cur.bepOffsetPts) {
      alerts.push({
        type: "danger",
        msg: "BEP Trigger harus lebih besar dari BEP Buffer."
      });
    }

    const fmtMoney = (v) => `$${v.toFixed(2)}`;

    return {
      kpis: [
        { label: "Profit / 1 Step (L1)", val: fmtMoney(cur.gridStep * baseMoneyPerPt), cls: "text-cyan" },
        { label: "Risiko SL L1", val: `${fmtMoney(l1SlMoney)} (${l1RiskPct.toFixed(2)}%)`, cls: l1RiskPct > 3 ? "text-red" : "text-green" },
        { label: "Estimasi Net saat N4", val: fmtMoney(n4Net), cls: "text-gold" }
      ],
      groups: [
        {
          title: "===== PYRAMID & MONEY =====",
          rows: [
            { key: "InpBaseLot", label: "InpBaseLot", val: cur.baseLot.toFixed(2) },
            { key: "InpLotMultiplier", label: "1.0 = Flat Lot", val: cur.lotMult.toFixed(2) },
            { key: "InpMaxSpreadPoints", label: "InpMaxSpreadPoints", val: String(maxSpread) },
            { key: "InpGridStepPoints", label: "Jarak minimal tambah layer (Points)", val: String(cur.gridStep) },
            { key: "InpUseATRStep", label: "Step dinamis berbasis ATR", val: "false" },
            { key: "InpMaxAddOvershootPoints", label: "Anti-spike max loncat (Points)", val: String(overshoot) },
            { key: "InpStopLossPoints", label: "SL posisi awal L1 (Points)", val: String(cur.sl1Pts) },
            { key: "InpAddLayerSLPoints", label: "SL layer L2+ (Points)", val: String(cur.sl2Pts) },
            { key: "InpCloseAllOnPrevLevel", label: "Close semua saat berbalik ke N-1", val: "true" },
            { key: "InpPrevLevelMinLayer", label: "CloseAll(N-1) mulai layer >= N", val: String(cur.prevMinLayer) },
            { key: "InpPrevLevelBufferPoints", label: "Geser titik exit N-1 (Points)", val: String(cur.prevBufferPts) },
            { key: "InpCloseAllOnOrphanSL", label: "Tutup sisa layer jika bawah kena SL/BEP", val: "true" }
          ]
        },
        {
          title: "===== AUTO BREAK-EVEN =====",
          rows: [
            { key: "InpEnableAutoBEP", label: "Aktifkan Auto BEP per posisi", val: "true" },
            { key: "InpBEPTriggerPoints", label: "Profit minimal geser SL (Points)", val: String(cur.bepTriggerPts) },
            { key: "InpBEPOffsetPoints", label: "Buffer profit BEP dari open (Points)", val: String(cur.bepOffsetPts) }
          ]
        },
        {
          title: "===== BASKET & TIME =====",
          rows: [
            { key: "InpBasketTakeProfitMoney", label: "Target TP Basket $ (0=OFF)", val: basketTpMoney.toFixed(1) },
            { key: "InpEnableBasketTrailing", label: "Kunci profit basket saat floating naik", val: "true" },
            { key: "InpBasketTrailStartMoney", label: "Mulai trailing basket >= $", val: trailStartMoney.toFixed(1) },
            { key: "InpBasketTrailRetracePct", label: "Close jika profit turun X% dari puncak", val: Number(cur.retracePct).toFixed(1) },
            { key: "InpBasketTrailMinLockMoney", label: "Minimal profit $ yang dikunci", val: trailMinLockMoney.toFixed(1) },
            { key: "InpMaxDrawdownPercent", label: "InpMaxDrawdownPercent (%)", val: Number(cur.maxDdPct).toFixed(1) },
            { key: "InpStartTime", label: "InpStartTime (Server UTC)", val: startTime },
            { key: "InpEndTime", label: "InpEndTime (Server UTC)", val: endTime }
          ]
        }
      ],
      setParams: {
        InpMode: 0,
        InpSignalTimeframe: 10,
        InpMagic: 26051602,
        InpDeviationPoints: 300,
        InpMaxSpreadPoints: maxSpread,
        InpAggressionProfile: 2,
        InpBaseLot: cur.baseLot.toFixed(2),
        InpLotMultiplier: cur.lotMult.toFixed(2),
        InpMaxLot: cur.maxLot.toFixed(2),
        InpMaxLevels: 99,
        InpGridStepPoints: cur.gridStep,
        InpUseATRStep: "false",
        InpATRStepMultiplier: "1.2",
        InpConfirmAddOnBarClose: "false",
        InpMaxAddOvershootPoints: overshoot,
        InpStopLossPoints: cur.sl1Pts,
        InpAddLayerSLPoints: cur.sl2Pts,
        InpCloseAllOnPrevLevel: "true",
        InpPrevLevelMinLayer: cur.prevMinLayer,
        InpPrevLevelBufferPoints: cur.prevBufferPts,
        InpCloseAllOnOrphanSL: "true",
        InpMinSecondsBetweenAdds: 5,
        InpEnableAutoBEP: "true",
        InpBEPTriggerPoints: cur.bepTriggerPts,
        InpBEPOffsetPoints: cur.bepOffsetPts,
        InpBasketTakeProfitMoney: basketTpMoney.toFixed(1),
        InpBasketStopLossMoney: "0.0",
        InpEnableBasketTrailing: "true",
        InpBasketTrailStartMoney: trailStartMoney.toFixed(1),
        InpBasketTrailRetracePct: Number(cur.retracePct).toFixed(1),
        InpBasketTrailMinLockMoney: trailMinLockMoney.toFixed(1),
        InpCloseAllOnEquityStop: "true",
        InpMaxDrawdownPercent: Number(cur.maxDdPct).toFixed(1),
        InpUseTradingHours: "true",
        InpStartTime: startTime,
        InpEndTime: endTime,
        InpDayResetHour: 17,
        InpEnableATRKillSwitch: "true",
        InpATRLookbackBars: 50,
        InpATRKillMultiplier: "1.8",
        InpEnableTrendFilter: "false",
        InpEnableADXFilter: "true",
        InpADXPeriod: 14,
        InpADXMinLevel: "20.0",
        InpEnableEMASeparation: "true",
        InpMinEMASepPts: 150,
        InpOneEntryPerBar: "true",
        InpEnableHardGridLimit: "false",
        InpHardMaxLevels: 8,
        InpEnableCooldownAfterLoss: "false",
        InpCooldownMinutes: 120
      },
      alerts,
      layers,
      fmtMoney,
      simSubtitle: `Exness 3-digit | Spread ${cur.spread} pts | Step ${cur.gridStep} pts | N-1 >= L${cur.prevMinLayer} (+${cur.prevBufferPts} pts)`
    };
  }

  window.EA_REGISTRY.push({
    id: "ahdapyramid_v2",
    name: "AHDAPYRAMID v2.00",
    subtitle: "Trend-Following Pyramid (Exness 3-digit • EMA8/21 + ADX + Auto BEP + Basket Trailing)",
    badge: "MT5 • EXNESS 3-DIGIT",
    state,
    getDefaultState,
    applyStyle,
    compute
  });
})();
