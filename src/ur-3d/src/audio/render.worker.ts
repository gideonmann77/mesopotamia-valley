/** Computes long sounds off the main thread. In: {name, take}. Out: {name, take, data, sr}. */
import { render } from './recipes';

const port = self as unknown as { onmessage: ((e: MessageEvent<{ name: string; take: number }>) => void) | null; postMessage(m: unknown, transfer: Transferable[]): void };
port.onmessage = ({ data: { name, take } }) => {
  const s = render(name, take);
  if (s) port.postMessage({ name, take, data: s.data, sr: s.sr }, [s.data.buffer as ArrayBuffer]);
};
