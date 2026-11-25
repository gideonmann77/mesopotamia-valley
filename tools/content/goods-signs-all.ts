// Runs every converter of the goods / signs / tablets / laws / lessons / heavens / rites / events
// group (each script renders its files when imported). Run: npx tsx tools/content/goods-signs-all.ts
await import("./goods.ts");
await import("./signs.ts");
await import("./tablet_templates.ts");
await import("./laws.ts");
await import("./lessons.ts");
await import("./heavens.ts");
await import("./rites.ts");
await import("./events.ts");
export {};
