// Paths shared by the client tests.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(here, "..", "..", "..");
export const WEB_DIR = join(ROOT, "src", "back-to-ur", "web");
export const WEB_SRC = join(WEB_DIR, "src");
export const CONTENT_DIR = join(ROOT, "src", "back-to-ur", "content", "data");
