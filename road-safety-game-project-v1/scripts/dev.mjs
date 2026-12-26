// Development server: rebuilds when a source file changes; refresh the browser to see it.
import { context } from 'esbuild';
import { options, copyStatic } from './build.mjs';
copyStatic();
const ctx = await context({ ...options, sourcemap: true });
await ctx.watch();
const { port } = await ctx.serve({ servedir: 'dist', port: 5173 });
console.log(`Road Safety Game: http://localhost:${port}`);
