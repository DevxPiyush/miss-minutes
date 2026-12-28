import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const html = await readFile(new URL('index.html', root), 'utf8');
await mkdir(output, { recursive: true });
for (const name of ['css', 'js']) {
  await cp(new URL('public/' + name, root), new URL(name, output), {
    recursive: true,
  });
}
// The static build serves the contents of public/ at its root.
await writeFile(new URL('index.html', output), html.replaceAll('./public/', './'));
console.log('Frontend ready in dist/');
