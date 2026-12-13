// The backend for the scripts that need one of their own: the Erlang
// backend (`make backend-erlang`) started on a port and a database, until
// it says it is listening, and stopped again; and the calls it serves,
// read from the entities (application/application.entities: each Call
// with its code). Documented in docs/pm-testing-e2e.md, "Running
// everything".
import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The Erlang backend on a port and a database, once it is listening. */
export function startErlang(port: number, db: string): Promise<ChildProcess> {
  const child = spawn('make', ['-s', 'backend-erlang', `PORT=${port}`, `CORE_DB_PATH=${db}`], { cwd: ROOT, detached: true });
  return new Promise((resolve, reject) => {
    let out = '';
    child.stdout!.on('data', (d) => {
      out += d;
      if (out.includes('listening')) {
        // it keeps no script running that is done: stop it when the script ends
        child.unref();
        (child.stdout as unknown as { unref?: () => void }).unref?.();
        (child.stderr as unknown as { unref?: () => void }).unref?.();
        resolve(child);
      }
    });
    child.stderr!.on('data', (d) => (out += d));
    child.on('exit', () => reject(new Error(`The Erlang backend stopped:\n${out}`)));
  });
}

/** A port nothing is listening on. */
export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

export function stopErlang(child: ChildProcess): void {
  try {
    process.kill(-child.pid!, 'SIGKILL');
  } catch {
    /* already stopped */
  }
}

/** The names of the calls the backend serves: every Call of the entities with its code. */
export function servedCalls(): Set<string> {
  const text = readFileSync(join(ROOT, 'application/application.entities'), 'utf-8');
  const calls = new Set<string>();
  for (const m of text.matchAll(/\n {6}\(("[^"]+"|[^\s()]+) :Call\b([\s\S]*?)(?=\n {6}\(|\n {4}\))/g)) {
    if (/\(Do \. /.test(m[2])) calls.add(m[1].replace(/"/g, ''));
  }
  return calls;
}

/** Each served call's positional values, by name: its lambda's arguments. */
export function callArguments(): Map<string, string[]> {
  const text = readFileSync(join(ROOT, 'application/application.entities'), 'utf-8');
  const out = new Map<string, string[]>();
  for (const m of text.matchAll(/\n {6}\(("[^"]+"|[^\s()]+) :Call\b([\s\S]*?)(?=\n {6}\(|\n {4}\))/g)) {
    const args = m[2].match(/\(Do \. \(lambda \(([^)]*)\)/);
    if (args) out.set(m[1].replace(/"/g, ''), args[1].trim() ? args[1].trim().split(/\s+/) : []);
  }
  return out;
}
