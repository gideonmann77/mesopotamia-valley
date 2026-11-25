import { describe, expect, it } from "vitest";
import { validate, ALLOWED_KEYWORDS } from "../../../src/back-to-ur/content/validate.ts";

const schema = {
  $defs: {
    watch: { enum: ["dawn", "morning"] },
    token: { oneOf: [{ type: "string", pattern: "^sign\\.[a-z0-9_]+$" }, { type: "object", properties: { unlisted: { type: "string" } }, required: ["unlisted"], additionalProperties: false }] },
  },
  type: "object",
  properties: {
    id: { type: "string", pattern: "^place\\.[a-z0-9_]{1,47}$" },
    n: { type: "integer", minimum: 0, maximum: 10 },
    w: { $ref: "#/$defs/watch" },
    tags: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 2 },
    k: { const: 3 },
    x: { type: ["string", "null"] },
    signs: { type: "array", items: { $ref: "#/$defs/token" } },
    free: { type: "object", additionalProperties: { type: "integer" } },
  },
  required: ["id", "n"],
  additionalProperties: false,
};

const errs = (v: unknown) => validate(schema, v).map((e) => `${e.path}: ${e.message}`);

describe("content/validate: the JSON Schema subset of §3", () => {
  it("lists exactly the allowed keywords", () => {
    expect([...ALLOWED_KEYWORDS].sort()).toEqual(
      ["$defs", "$ref", "additionalProperties", "const", "enum", "items", "maxItems", "maximum", "minItems", "minimum", "oneOf", "pattern", "properties", "required", "type"].sort(),
    );
  });

  it("accepts a valid object", () => {
    expect(errs({ id: "place.toll_station", n: 3, w: "dawn", tags: ["a"], k: 3, x: null, signs: ["sign.ku3", { unlisted: "na" }], free: { a: 1 } })).toEqual([]);
  });

  it("rejects unknown properties, missing required fields and wrong types", () => {
    expect(errs({ id: "place.a", n: 1, extra: 1 })).toEqual(["$.extra: unknown property"]);
    expect(errs({ id: "place.a" })).toEqual(["$.n: required property missing"]);
    expect(errs({ id: "place.a", n: "1" })).toEqual(["$.n: expected integer"]);
    expect(errs({ id: "place.a", n: 1.5 })).toEqual(["$.n: expected integer"]);
    expect(errs([])).toEqual(["$: expected object"]);
  });

  it("checks pattern, enum, const, minimum, maximum, minItems, maxItems", () => {
    expect(errs({ id: "place.A", n: 1 })).toEqual(["$.id: does not match ^place\\.[a-z0-9_]{1,47}$"]);
    expect(errs({ id: "place.a", n: 11 })).toEqual(["$.n: above maximum 10"]);
    expect(errs({ id: "place.a", n: -1 })).toEqual(["$.n: below minimum 0"]);
    expect(errs({ id: "place.a", n: 1, w: "noon" })).toEqual(['$.w: not one of "dawn", "morning"']);
    expect(errs({ id: "place.a", n: 1, k: 4 })).toEqual(["$.k: must equal 3"]);
    expect(errs({ id: "place.a", n: 1, tags: [] })).toEqual(["$.tags: fewer than 1 items"]);
    expect(errs({ id: "place.a", n: 1, tags: ["a", "b", "c"] })).toEqual(["$.tags: more than 2 items"]);
    expect(errs({ id: "place.a", n: 1, tags: [1] })).toEqual(["$.tags[0]: expected string"]);
  });

  it("supports oneOf (exactly one branch), $ref and additionalProperties schemas", () => {
    expect(errs({ id: "place.a", n: 1, signs: [{ unlisted: 3 }] })).toEqual(["$.signs[0]: matches none of the oneOf branches"]);
    expect(errs({ id: "place.a", n: 1, free: { a: "x" } })).toEqual(["$.free.a: expected integer"]);
    const both = { oneOf: [{ type: "integer" }, { type: "integer", minimum: 0 }] };
    expect(validate(both, 1).map((e) => e.message)).toEqual(["matches more than one oneOf branch"]);
  });

  it("refuses schemas that use keywords outside the subset", () => {
    expect(() => validate({ type: "string", minLength: 1 }, "a")).toThrow(/minLength/);
  });
});
