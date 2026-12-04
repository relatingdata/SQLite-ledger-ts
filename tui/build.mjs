// The terminal front end: the web front end's own Svelte (frontend/src),
// compiled for svelterm's custom renderer and bundled into dist/app.mjs,
// which runs with plain node. Svelte and svelterm are the patched builds
// `make tui-renderer` makes in .vendor/ (docs/tui-design.md).
import { rolldown } from 'rolldown';
import { readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, '../frontend/src');
const vendor = path.join(here, '.vendor');
const svelteRoot = path.join(vendor, 'svelte/packages/svelte');
const sveltermRoot = path.join(vendor, 'svelterm');
const requireRoot = createRequire(path.resolve(here, '../package.json'));
const ts = requireRoot('typescript');
const { compile, compileModule } = await import(pathToFileURL(path.join(svelteRoot, 'src/compiler/index.js')).href);

// Every page of the web front end, by its path (frontend/src/routes/**/+page.svelte).
const routes = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name === '+page.svelte') routes.push('/' + path.relative(path.join(web, 'routes'), dir).split(path.sep).join('/'));
  }
})(path.join(web, 'routes'));
const routesModule = `${routes.map((r, i) => `import P${i} from ${JSON.stringify(path.join(web, 'routes', r, '+page.svelte'))};`).join('\n')}
export const pages = { ${routes.map((r, i) => `${JSON.stringify(r === '/' ? '/' : r.replace(/\/$/, ''))}: P${i}`).join(', ')} };
export { default as Layout } from ${JSON.stringify(path.join(web, 'routes/+layout.svelte'))};
`;

// A stylesheet registered with svelterm, which applies them all.
const register = (css) => `import { registerComponentCss } from '@svelterm/core/app';\nregisterComponentCss(${JSON.stringify(css)});\n`;

// A file as the web's bundler finds it: as named, or with an extension.
function withExtension(file) {
  for (const ext of ['', '.ts', '.js', '.svelte.ts', '.svelte.js', '/index.ts', '/index.js']) {
    try { if (statSync(file + ext).isFile()) return file + ext; } catch { /* next */ }
  }
  return null;
}
// A package's export, as a browser bundler picks it: svelte, browser, import, then default.
function exportOf(root, sub) {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  let target = typeof pkg.exports === 'object' ? (sub === '.' && !pkg.exports['.'] ? pkg.exports : pkg.exports[sub]) : undefined;
  while (target && typeof target === 'object') target = target.svelte ?? target.browser ?? target.import ?? target.default;
  if (!target && sub === '.') target = pkg.svelte ?? pkg.module ?? pkg.main ?? 'index.js';
  return target ? path.join(root, target) : null;
}
// A package the web front end imports, from the workspace's node_modules.
function packageEntry(id) {
  const parts = id.split('/');
  const name = id.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  const root = [path.join(here, '../frontend/node_modules'), path.join(here, '../node_modules')].map((d) => path.join(d, name)).find((d) => {
    try { return statSync(path.join(d, 'package.json')).isFile(); } catch { return false; }
  });
  return root ? exportOf(root, '.' + id.slice(name.length)) : null;
}

const plugin = {
  name: 'sql-ledger-terminal',
  resolveId(id, importer) {
    if (id === 'virtual:routes') return '\0routes';
    if (id.startsWith('$lib/') || id === '$lib') return withExtension(path.join(web, 'lib', id.slice(5)));
    if (id.startsWith('$app/')) return path.join(here, 'src/app', id.slice(5) + '.ts');
    if (id === 'svelte' || id.startsWith('svelte/')) return exportOf(svelteRoot, '.' + id.slice(6));
    if (id === '@svelterm/core' || id.startsWith('@svelterm/core/')) return exportOf(sveltermRoot, '.' + id.slice(14));
    // svelterm's debug server (on only when a test asks, SVELTERM_DEBUG_PORT) speaks over ws
    if (id === 'ws') return path.join(sveltermRoot, 'node_modules/ws/wrapper.mjs');
    if ((id.startsWith('./') || id.startsWith('../')) && importer && !importer.startsWith('\0')) {
      if (id.endsWith('.css')) return path.resolve(path.dirname(importer), id);
      const found = withExtension(path.resolve(path.dirname(importer), id));
      if (found) return found;
    }
    // A package's own stylesheet (the tree view's), as the web imports it
    if (id.endsWith('.css')) return packageEntry(id);
    if (importer && !importer.startsWith('\0') && !importer.startsWith(sveltermRoot) && !id.startsWith('node:') && !path.isAbsolute(id)) return packageEntry(id);
    return null;
  },
  load(id) {
    if (id === '\0routes') return routesModule;
    if (id.endsWith('.css')) return { code: register(readFileSync(id, 'utf8')), moduleType: 'js' };
    return null;
  },
  transform(code, id) {
    if (id.endsWith('.svelte')) {
      const c = compile(code, { generate: 'client', css: 'external', filename: id, experimental: { customRenderer: '@svelterm/core' } });
      return { code: c.js.code + (c.css?.code ? '\n' + register(c.css.code) : ''), map: null };
    }
    if (/\.svelte\.(ts|js)$/.test(id)) {
      const js = id.endsWith('.ts') ? ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, verbatimModuleSyntax: true } }).outputText : code;
      return { code: compileModule(js, { generate: 'client', filename: id }).js.code, map: null };
    }
    return null;
  },
};

const bundle = await rolldown({ input: path.join(here, 'src/main.ts'), platform: 'node', plugins: [plugin], resolve: { extensions: ['.ts', '.js', '.svelte'] } });
mkdirSync(path.join(here, 'dist'), { recursive: true });
await bundle.write({ format: 'esm', file: path.join(here, 'dist/app.mjs'), codeSplitting: false });
await bundle.close();
console.log(`built tui/dist/app.mjs: the web front end's ${routes.length} pages and its layout`);
