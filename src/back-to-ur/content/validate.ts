// JSON Schema validator for exactly the subset of draft 2020-12 named in docs/engine/README.md §3:
// type, properties, required, additionalProperties, enum, const, pattern, minimum, maximum,
// minItems, maxItems, items, $ref (to #/$defs/...), oneOf. No external validator is used.

export const ALLOWED_KEYWORDS = new Set([
  "type", "properties", "required", "additionalProperties", "enum", "const", "pattern", "minimum",
  "maximum", "minItems", "maxItems", "items", "$ref", "oneOf", "$defs",
]);
/** Annotations that carry no validation meaning and may appear in schema files. */
const ANNOTATIONS = new Set(["$schema", "$id", "title", "description", "$comment"]);

export type Schema = Record<string, unknown>;
export interface SchemaError {
  path: string;
  message: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function typeMatches(t: string, v: unknown): boolean {
  switch (t) {
    case "object": return isObject(v);
    case "array": return Array.isArray(v);
    case "string": return typeof v === "string";
    case "boolean": return typeof v === "boolean";
    case "null": return v === null;
    case "integer": return typeof v === "number" && Number.isSafeInteger(v);
    case "number": return typeof v === "number" && Number.isFinite(v);
    default: throw new Error(`unknown schema type ${t}`);
  }
}

const deepEqual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const fmt = (v: unknown) => JSON.stringify(v);

function propPath(path: string, key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
}

function check(root: Schema, schema: Schema, v: unknown, path: string, out: SchemaError[]): void {
  for (const k of Object.keys(schema)) {
    if (!ALLOWED_KEYWORDS.has(k) && !ANNOTATIONS.has(k)) throw new Error(`schema keyword "${k}" is outside the allowed subset`);
  }
  if (typeof schema.$ref === "string") {
    const m = /^#\/\$defs\/(.+)$/.exec(schema.$ref);
    const defs = root.$defs as Record<string, Schema> | undefined;
    if (!m || !defs || !defs[m[1]]) throw new Error(`unresolvable $ref ${schema.$ref}`);
    check(root, defs[m[1]], v, path, out);
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? (schema.type as string[]) : [schema.type as string];
    if (!types.some((t) => typeMatches(t, v))) {
      out.push({ path, message: `expected ${types.join(" or ")}` });
      return;
    }
  }
  if (schema.const !== undefined && !deepEqual(schema.const, v)) out.push({ path, message: `must equal ${fmt(schema.const)}` });
  if (Array.isArray(schema.enum) && !schema.enum.some((e) => deepEqual(e, v))) {
    out.push({ path, message: `not one of ${schema.enum.map(fmt).join(", ")}` });
  }
  if (typeof v === "string" && typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(v)) {
    out.push({ path, message: `does not match ${schema.pattern}` });
  }
  if (typeof v === "number") {
    if (typeof schema.minimum === "number" && v < schema.minimum) out.push({ path, message: `below minimum ${schema.minimum}` });
    if (typeof schema.maximum === "number" && v > schema.maximum) out.push({ path, message: `above maximum ${schema.maximum}` });
  }
  if (Array.isArray(v)) {
    if (typeof schema.minItems === "number" && v.length < schema.minItems) out.push({ path, message: `fewer than ${schema.minItems} items` });
    if (typeof schema.maxItems === "number" && v.length > schema.maxItems) out.push({ path, message: `more than ${schema.maxItems} items` });
    if (isObject(schema.items)) v.forEach((item, i) => check(root, schema.items as Schema, item, `${path}[${i}]`, out));
  }
  if (isObject(v)) {
    const props = (schema.properties ?? {}) as Record<string, Schema>;
    if (Array.isArray(schema.required)) {
      for (const r of schema.required as string[]) if (!(r in v)) out.push({ path: propPath(path, r), message: "required property missing" });
    }
    for (const [k, val] of Object.entries(v)) {
      if (props[k]) check(root, props[k], val, propPath(path, k), out);
      else if (schema.additionalProperties === false) out.push({ path: propPath(path, k), message: "unknown property" });
      else if (isObject(schema.additionalProperties)) check(root, schema.additionalProperties as Schema, val, propPath(path, k), out);
    }
  }
  if (Array.isArray(schema.oneOf)) {
    let matches = 0;
    for (const branch of schema.oneOf as Schema[]) {
      const sub: SchemaError[] = [];
      check(root, branch, v, path, sub);
      if (sub.length === 0) matches++;
    }
    if (matches === 0) out.push({ path, message: "matches none of the oneOf branches" });
    else if (matches > 1) out.push({ path, message: "matches more than one oneOf branch" });
  }
}

/** Validate a value against a schema; returns every error found (empty when valid). */
export function validate(schema: Schema, value: unknown): SchemaError[] {
  const out: SchemaError[] = [];
  check(schema, schema, value, "$", out);
  return out;
}
