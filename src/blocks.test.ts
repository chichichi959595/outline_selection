import { describe, expect, it } from "vitest";
import { clampOutsideBlocks, findFencedBlocks } from "./blocks";

function linesOf(text: string) {
	let from = 0;
	return text.split("\n").map((t) => {
		const line = { from, to: from + t.length, text: t };
		from += t.length + 1;
		return line;
	});
}

describe("findFencedBlocks", () => {
	it("finds only blocks of the given language", () => {
		const text = ["a", "```mermaid", "graph TD", "```", "b", "```js", "x", "```"].join("\n");
		expect(findFencedBlocks(linesOf(text), "mermaid")).toEqual([{ from: 2, to: 25 }]);
	});

	it("is not fooled by a mermaid fence inside another block", () => {
		const text = ["````md", "```mermaid", "x", "```", "````"].join("\n");
		expect(findFencedBlocks(linesOf(text), "mermaid")).toEqual([]);
	});

	it("runs an unclosed block to the end of the document", () => {
		const text = ["```mermaid", "graph TD"].join("\n");
		expect(findFencedBlocks(linesOf(text), "mermaid")).toEqual([{ from: 0, to: 19 }]);
	});
});

describe("clampOutsideBlocks", () => {
	const block = { from: 100, to: 200 };

	it("leaves a selection that does not touch the block", () => {
		expect(clampOutsideBlocks(10, 50, [block])).toEqual({ from: 10, to: 50 });
		expect(clampOutsideBlocks(300, 400, [block])).toEqual({ from: 300, to: 400 });
	});

	it("cuts back a selection that ends inside the block", () => {
		expect(clampOutsideBlocks(10, 150, [block])).toEqual({ from: 10, to: 99 });
	});

	it("cuts back a selection that starts inside the block", () => {
		expect(clampOutsideBlocks(150, 300, [block])).toEqual({ from: 201, to: 300 });
	});

	it("keeps a selection that covers the whole block", () => {
		expect(clampOutsideBlocks(10, 300, [block])).toEqual({ from: 10, to: 300 });
	});

	it("leaves a selection entirely inside the block", () => {
		expect(clampOutsideBlocks(120, 150, [block])).toEqual({ from: 120, to: 150 });
	});

	it("handles several blocks: partial at both ends, whole one in the middle", () => {
		const blocks = [{ from: 10, to: 20 }, { from: 50, to: 60 }, { from: 90, to: 100 }];
		expect(clampOutsideBlocks(15, 95, blocks)).toEqual({ from: 21, to: 89 });
	});
});
