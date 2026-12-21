const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseAmount,
  convertPlan,
  comparePlans,
  formatCny
} = require("./calc.js");

const RATES = { USD: 7.2, CNY: 1, EUR: 7.8, HKD: 0.92 };

function plan(n, price, currency, cycle) {
  return convertPlan({ n, price, currency, cycle }, RATES);
}

describe("parseAmount", () => {
  it("rejects empty, negative, and non-numeric prices", () => {
    assert.equal(parseAmount("", "价格不能留空。").ok, false);
    assert.equal(parseAmount("-3", "价格不能留空。").message, "不能填写负数。");
    assert.equal(parseAmount("abc", "价格不能留空。").ok, false);
  });

  it("accepts decimal prices", () => {
    assert.deepEqual(parseAmount("6.5", "价格不能留空。"), { ok: true, value: 6.5 });
  });
});

describe("convertPlan", () => {
  it("skips an empty second plan", () => {
    assert.deepEqual(convertPlan({ n: 2, price: "", currency: "USD", cycle: "1" }, RATES), { skipped: true });
  });

  it("converts the README yearly plan", () => {
    const result = plan(1, "60", "USD", "12");
    assert.equal(result.ok, true);
    assert.equal(result.name, "套餐一");
    assert.equal(result.cycle, "年付");
    assert.equal(result.yearlyOrigin, 60);
    assert.equal(result.monthlyCny, 36);
    assert.equal(result.yearlyCny, 432);
  });
});

describe("comparePlans copy text", () => {
  it("uses the README example savings in origin currency", () => {
    const result = comparePlans(plan(1, "60", "USD", "12"), plan(2, "6", "USD", "1"));
    assert.equal(result.ready, true);
    assert.equal(result.equal, false);
    assert.equal(result.title, "套餐一（年付）更划算。");
    assert.equal(result.save, "套餐一一年能省 ¥86.40，也就是一年省 12 美元。");
    assert.equal(result.copyText, "套餐一更划算，一年省 12 美元（折合 ¥86.40）。");
    assert.equal(formatCny(result.saveCny), "¥86.40");
  });

  it("names plan two when it is cheaper", () => {
    const result = comparePlans(plan(1, "10", "USD", "1"), plan(2, "60", "USD", "12"));
    assert.equal(result.copyText, "套餐二更划算，一年省 60 美元（折合 ¥432.00）。");
  });

  it("handles equal yearly prices", () => {
    const result = comparePlans(plan(1, "60", "USD", "12"), plan(2, "5", "USD", "1"));
    assert.equal(result.equal, true);
    assert.equal(result.title, "两个套餐折合每年的价格相同。");
    assert.equal(result.save, "一年节省 ¥0.00");
    assert.equal(result.copyText, "两个套餐折合每年的价格相同，一年节省 ¥0.00。");
  });

  it("treats a sub-cent yearly difference as a tie", () => {
    const a = plan(1, "60", "USD", "12");
    const b = plan(2, "60.0004", "USD", "12");
    const result = comparePlans(a, b);
    assert.equal(result.equal, true);
    assert.equal(result.copyText, "两个套餐折合每年的价格相同，一年节省 ¥0.00。");
  });

  it("falls back to CNY when currencies differ", () => {
    const result = comparePlans(plan(1, "60", "USD", "12"), plan(2, "50", "CNY", "1"));
    assert.equal(result.equal, false);
    assert.match(result.copyText, /^套餐一更划算，一年省 ¥/);
    assert.equal(result.copyText, "套餐一更划算，一年省 ¥168.00。");
  });

  it("keeps fractional origin savings", () => {
    const result = comparePlans(plan(1, "59.5", "USD", "12"), plan(2, "6", "USD", "1"));
    assert.equal(result.copyText, "套餐一更划算，一年省 12.50 美元（折合 ¥90.00）。");
  });

  it("is not ready until both plans convert", () => {
    assert.deepEqual(comparePlans(plan(1, "60", "USD", "12"), { skipped: true }), { ready: false });
    assert.deepEqual(comparePlans(plan(1, "", "USD", "12"), plan(2, "6", "USD", "1")), { ready: false });
  });
});
