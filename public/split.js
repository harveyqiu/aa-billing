// AA 分账的纯计算函数（无 DOM 依赖，浏览器和 Node/Vitest 均可使用）
// 所有金额内部按「分」（整数）计算，避免浮点误差，保证分摊后合计严格等于总额。
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AASplit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    const toCents = (yuan) => {
        const n = Number(yuan);
        return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
    };
    const toYuan = (cents) => cents / 100;

    // 第二件半价：两件商品中价格较低的一件打五折。
    // 平台按价格决定哪件算"第二件"，与谁购买无关，所以优惠金额只取决于两个价格。
    // 半价不足 1 分时四舍五入到分。
    function secondHalfDiscount(priceA, priceB) {
        const a = toCents(priceA);
        const b = toCents(priceB);
        if (a === 0 || b === 0) return 0; // 只有一件，凑不成第二件
        return toYuan(Math.round(Math.min(a, b) / 2));
    }

    // 按原价比例分摊优惠：每人优惠 = 总优惠 × 个人原价 / 总原价。
    // 用最大余数法把分摊到"分"，所有人的优惠之和严格等于总优惠。
    // 返回 { discounts, finals }，与 amounts 一一对应（单位：元）。
    function allocateProportionally(amounts, discount) {
        const base = amounts.map(toCents);
        const total = base.reduce((s, c) => s + c, 0);
        const discountCents = Math.min(toCents(discount), total);

        if (total === 0 || discountCents === 0) {
            return { discounts: base.map(() => 0), finals: base.map(toYuan) };
        }

        const parts = base.map((c, i) => {
            const numerator = c * discountCents;
            return { i, floor: Math.floor(numerator / total), rem: numerator % total };
        });
        let left = discountCents - parts.reduce((s, p) => s + p.floor, 0);
        [...parts]
            .sort((x, y) => y.rem - x.rem || x.i - y.i)
            .forEach((p) => {
                if (left > 0 && p.rem > 0) {
                    p.floor += 1;
                    left -= 1;
                }
            });

        return {
            discounts: parts.map((p) => toYuan(p.floor)),
            finals: parts.map((p) => toYuan(base[p.i] - p.floor)),
        };
    }

    const fmt = (yuan) => `¥${yuan.toFixed(2)}`;

    // 生成"计算逻辑"说明，页面直接展示。
    // names/amounts：每人原价；discount：总优惠；prices：第二件半价时的两件商品价格（可选）
    function explain({ names, amounts, discount, prices }) {
        const lines = [];
        const total = toYuan(amounts.map(toCents).reduce((s, c) => s + c, 0));
        if (prices) {
            const [a, b] = prices;
            const low = Math.min(toCents(a), toCents(b)) / 100;
            lines.push(`① 优惠金额：两件商品 ${fmt(toYuan(toCents(a)))} 和 ${fmt(toYuan(toCents(b)))}，较低价 ${fmt(low)} 的那件半价，优惠 = ${fmt(low)} × 50% = ${fmt(discount)}`);
        } else {
            lines.push(`① 优惠金额：${fmt(discount)}`);
        }
        lines.push(`② 分摊规则：按原价比例分摊，每人优惠 = 总优惠 × 个人原价 ÷ 总原价（总原价 ${fmt(total)}）`);
        const { discounts, finals } = allocateProportionally(amounts, discount);
        names.forEach((name, i) => {
            const own = toYuan(toCents(amounts[i]));
            const pct = total > 0 ? ((own / total) * 100).toFixed(2) : '0.00';
            lines.push(`③ ${name}：原价 ${fmt(own)}（占 ${pct}%），优惠 ${fmt(discount)} × ${fmt(own)} ÷ ${fmt(total)} = ${fmt(discounts[i])}，应付 ${fmt(own)} − ${fmt(discounts[i])} = ${fmt(finals[i])}`);
        });
        lines.push('④ 取整：精确到「分」，不足 1 分的尾差按最大余数法补给小数部分最大的人，保证所有人应付之和 = 总原价 − 总优惠');
        return lines;
    }

    return { secondHalfDiscount, allocateProportionally, explain };
});
