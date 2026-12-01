import { describe, expect, it } from 'vitest';
import split from '../public/split.js';

const { secondHalfDiscount, allocateProportionally } = split;
const sum = (xs) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;

describe('secondHalfDiscount', () => {
	it('halves the cheaper item', () => {
		expect(secondHalfDiscount(100, 60)).toBe(30);
		expect(secondHalfDiscount(60, 100)).toBe(30);
	});
	it('returns 0 when there is no second item or invalid input', () => {
		expect(secondHalfDiscount(100, 0)).toBe(0);
		expect(secondHalfDiscount('', '50')).toBe(0);
		expect(secondHalfDiscount(-5, 50)).toBe(0);
	});
	it('rounds half a cent to the nearest cent', () => {
		expect(secondHalfDiscount(10.01, 20)).toBe(5.01);
	});
});

describe('allocateProportionally', () => {
	it('splits by original price (100 / 60, discount 30)', () => {
		const r = allocateProportionally([100, 60], 30);
		expect(r.discounts).toEqual([18.75, 11.25]);
		expect(r.finals).toEqual([81.25, 48.75]);
	});
	it('keeps the total exact after cent rounding', () => {
		const r = allocateProportionally([10, 10, 10], 1);
		expect(sum(r.discounts)).toBe(1);
		expect(sum(r.finals)).toBe(29);
	});
	it('gives the leftover cent to the largest remainder', () => {
		const r = allocateProportionally([1, 2], 1); // 0.3333 / 0.6667
		expect(r.discounts).toEqual([0.33, 0.67]);
	});
	it('caps discount at the total and handles empty totals', () => {
		expect(allocateProportionally([10, 20], 999).finals).toEqual([0, 0]);
		expect(allocateProportionally([0, 0], 5).discounts).toEqual([0, 0]);
		expect(allocateProportionally([50, 50], 0).finals).toEqual([50, 50]);
	});
	it('works end to end with the coupon', () => {
		const d = secondHalfDiscount(100, 60);
		const r = allocateProportionally([100, 60], d);
		expect(sum(r.finals)).toBe(130);
	});
});

describe('explain', () => {
	const { explain } = split;
	it('describes each step with concrete numbers', () => {
		const lines = explain({ names: ['A', 'B'], amounts: [100, 60], discount: 30, prices: [100, 60] });
		const text = lines.join('\n');
		expect(text).toContain('¥60.00 的那件半价');
		expect(text).toContain('A：原价 ¥100.00（占 62.50%）');
		expect(text).toContain('应付 ¥100.00 − ¥18.75 = ¥81.25');
		expect(text).toContain('最大余数法');
	});
});
