 // ui/index.js
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
export const distDir = path.join(here, 'dist');