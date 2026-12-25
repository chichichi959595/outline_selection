import { describe, expect, it } from "vitest";
import { applyShape, Box, buildPath, groupRows, mergeCoincidentRows, rectsToRows, Row } from "./geometry";

const row = (left: number, right: number, top: number): Row => ({ left, right, top, bottom: top + 20 });

describe("applyShape", () => {
	it("leaves rows untouched for stair", () => {
		const rows = [row(50, 120, 0), row(0, 80, 20)];
		expect(applyShape(rows, "stair", 500)).toEqual(rows);
	});

	it("fills the middle edge to edge and keeps the first and last row ends for rect", () => {
		const rows = [row(50, 120, 0), row(0, 80, 20), row(0, 90, 40), row(10, 70, 60)];
		const out = applyShape(rows, "rect", 500);
		expect(out.map((r) => [r.left, r.right])).toEqual([
			[50, 500], // starts at the selection start, runs to the right edge
			[0, 500],
			[0, 500],
			[0, 70], // ends at the selection end
		]);
	});

	it("keeps a single row as it is", () => {
		expect(applyShape([row(30, 90, 0)], "rect", 500)).toEqual([row(30, 90, 0)]);
	});

	it("handles an empty list", () => {
		expect(applyShape([], "rect", 500)).toEqual([]);
	});
});

describe("mergeCoincidentRows", () => {
	it("joins the hidden lines of a fold with the folded heading", () => {
		const rows = [row(0, 100, 0), row(110, 120, 0), row(120, 120, 0), row(0, 80, 20)];
		expect(mergeCoincidentRows(rows)).toEqual([row(0, 120, 0), row(0, 80, 20)]);
	});

	it("keeps lines that only overlap slightly apart", () => {
		const rows = [row(0, 100, 0), row(0, 80, 15)];
		expect(mergeCoincidentRows(rows)).toEqual(rows);
	});
});

describe("groupRows", () => {
	it("keeps overlapping neighbours together", () => {
		expect(groupRows([row(0, 100, 0), row(0, 50, 20)])).toHaveLength(1);
	});

	it("splits rows that do not overlap horizontally", () => {
		// first line starts mid-way, second line stops before that point
		const groups = groupRows([row(300, 500, 0), row(0, 200, 20)]);
		expect(groups).toHaveLength(2);
	});

	it("returns nothing for no rows", () => {
		expect(groupRows([])).toEqual([]);
	});
});

describe("buildPath", () => {
	it("draws a plain rectangle when the radius is 0", () => {
		expect(buildPath([row(0, 100, 0)], 0)).toBe("M100 0Q100 0 100 0L100 20Q100 20 100 20L0 20Q0 20 0 20L0 0Q0 0 0 0Z");
	});

	it("rounds a corner by the radius", () => {
		const d = buildPath([row(0, 100, 0)], 4);
		// the path starts at the top-right corner: 4 along the top edge, curving to 4 down the right edge
		expect(d.startsWith("M96 0Q100 0 100 4")).toBe(true);
	});

	it("limits the radius to half of a short edge", () => {
		// a 2px-wide step cannot be rounded by more than 1px
		const d = buildPath([row(0, 100, 0), row(0, 98, 20)], 10);
		expect(d).toContain("99 ");
	});

	it("merges collinear points of rows that share an edge", () => {
		const d = buildPath([row(0, 100, 0), row(0, 100, 20), row(0, 100, 40)], 0);
		// still four corners: M + 3 L
		expect(d.match(/L/g)).toHaveLength(3);
	});

	it("returns an empty string for no rows", () => {
		expect(buildPath([], 4)).toBe("");
	});
});

const box = (left: number, right: number, top: number, bottom = top + 20): Box => ({
	left,
	right,
	top,
	bottom,
	width: right - left,
	height: bottom - top,
});

describe("rectsToRows", () => {
	it("joins rectangles of the same line into one row", () => {
		const rows = rectsToRows([box(0, 40, 0), box(42, 90, 1, 21), box(0, 60, 20)]);
		expect(rows).toEqual([
			{ left: 0, right: 90, top: 0, bottom: 21 },
			{ left: 0, right: 60, top: 20, bottom: 40 },
		]);
	});

	it("keeps rectangles that are far apart on the same line as separate rows", () => {
		const rows = rectsToRows([box(0, 40, 0), box(200, 260, 0)]);
		expect(rows).toHaveLength(2);
	});

	it("joins everything on a line when the gap is unlimited (cells of a table row)", () => {
		const rows = rectsToRows([box(0, 40, 0), box(200, 260, 0), box(500, 560, 1, 21)], Infinity);
		expect(rows).toEqual([{ left: 0, right: 560, top: 0, bottom: 21 }]);
	});

	it("drops empty rectangles", () => {
		expect(rectsToRows([box(10, 10, 0), box(0, 30, 5, 5)])).toEqual([]);
	});
});
