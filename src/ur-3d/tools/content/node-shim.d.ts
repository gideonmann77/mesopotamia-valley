// The few Node calls the content converter uses, so the typecheck needs no @types/node
// (whose globals would change setTimeout & co. for the browser code).
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function writeFileSync(path: string, data: string): void;
  export function mkdirSync(path: string, opts: { recursive: boolean }): void;
}
