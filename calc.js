(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.VpsCalc = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CURRENCY_NAME = { USD: "美元", CNY: "人民币", EUR: "欧元", HKD: "港币" };
  const CYCLE_NAME = { 1: "月付", 3: "季付", 6: "半年付", 12: "年付", 24: "两年付", 36: "三年付" };

  function parseAmount(raw, emptyMessage) {
    const text = String(raw == null ? "" : raw).trim();
    if (text === "") return { ok: false, message: emptyMessage };
    if (!/^[+]?(?:\d+\.?\d*|\.\d+)$/.test(text)) {
      if (/^-/.test(text) && /^-\d*\.?\d*$/.test(text)) {
        return { ok: false, message: "不能填写负数。" };
      }
      return { ok: false, message: "请填写数字，不能填写字母或其他字符。" };
    }
    const value = Number(text);
    if (!Number.isFinite(value)) return { ok: false, message: "请填写有效数字。" };
    if (value < 0) return { ok: false, message: "不能填写负数。" };
    return { ok: true, value };
  }

  function formatCny(value) {
    if (!Number.isFinite(value) || value < 0) return "—";
    return "¥" + value.toFixed(2);
  }

  function formatOrigin(value, currency) {
    if (!Number.isFinite(value) || value < 0) return "";
    return value.toFixed(2) + " " + CURRENCY_NAME[currency];
  }

  function formatOriginSave(value) {
    return value.toFixed(2).replace(/\.00$/, "");
  }

  function convertPlan(input, rates) {
    const n = input.n;
    const raw = input.price;
    if (String(raw == null ? "" : raw).trim() === "" && n === 2) {
      return { skipped: true };
    }
    const parsed = parseAmount(raw, "价格不能留空。");
    if (!parsed.ok) return { ok: false, message: parsed.message };
    const months = Number(input.cycle);
    const currency = input.currency;
    const periodCny = parsed.value * rates[currency];
    const monthlyCny = periodCny / months;
    const yearlyCny = monthlyCny * 12;
    const dailyCny = yearlyCny / 365;
    const monthlyOrigin = parsed.value / months;
    const yearlyOrigin = monthlyOrigin * 12;
    const dailyOrigin = yearlyOrigin / 365;
    if (![periodCny, monthlyCny, yearlyCny, dailyCny, monthlyOrigin, yearlyOrigin, dailyOrigin].every((v) => Number.isFinite(v) && v >= 0)) {
      return { ok: false, message: "计算结果无效，请检查输入。" };
    }
    return {
      ok: true,
      name: "套餐" + (n === 1 ? "一" : "二"),
      cycle: CYCLE_NAME[months],
      currency,
      monthlyCny,
      yearlyCny,
      dailyCny,
      monthlyOrigin,
      yearlyOrigin,
      dailyOrigin
    };
  }

  function comparePlans(a, b) {
    if (!a || !b || !a.ok || !b.ok) {
      return { ready: false };
    }
    const diff = Math.abs(a.yearlyCny - b.yearlyCny);
    if (diff < 0.005) {
      return {
        ready: true,
        equal: true,
        title: "两个套餐折合每年的价格相同。",
        save: "一年节省 ¥0.00",
        copyText: "两个套餐折合每年的价格相同，一年节省 ¥0.00。"
      };
    }
    const cheaper = a.yearlyCny < b.yearlyCny ? a : b;
    const dearer = cheaper === a ? b : a;
    const saveCny = dearer.yearlyCny - cheaper.yearlyCny;
    let originText = "";
    let originSave = "";
    if (cheaper.currency === dearer.currency) {
      const saveOrigin = dearer.yearlyOrigin - cheaper.yearlyOrigin;
      if (Number.isFinite(saveOrigin) && saveOrigin >= 0) {
        originSave = formatOriginSave(saveOrigin) + " " + CURRENCY_NAME[cheaper.currency];
        originText = "，也就是一年省 " + originSave;
      }
    }
    const title = cheaper.name + "（" + cheaper.cycle + "）更划算。";
    const save = cheaper.name + "一年能省 " + formatCny(saveCny) + originText + "。";
    const copyText = originSave
      ? cheaper.name + "更划算，一年省 " + originSave + "（折合 " + formatCny(saveCny) + "）。"
      : cheaper.name + "更划算，一年省 " + formatCny(saveCny) + "。";
    return {
      ready: true,
      equal: false,
      cheaper,
      dearer,
      saveCny,
      title,
      save,
      copyText
    };
  }

  return {
    CURRENCY_NAME,
    CYCLE_NAME,
    parseAmount,
    formatCny,
    formatOrigin,
    convertPlan,
    comparePlans
  };
});
