import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fontSlug, googleFonts } from '../lib/design.js';

const manifest = JSON.parse(await readFile('package.json', 'utf8'));
await Promise.all(Object.entries(googleFonts).map(async ([family, { weights, italic }]) => {
  const slug = fontSlug(family);
  const variablePackage = '@fontsource-variable/' + slug;
  const variable = Object.hasOwn(manifest.dependencies, variablePackage);
  const source = join('node_modules', variable ? variablePackage : '@fontsource/' + slug);
  const output = join('public/festival-fonts', slug);
  const stylesheets = variable
    ? ['index.css', ...(italic ? ['wght-italic.css'] : [])]
    : weights.flatMap(weight => [weight + '.css', ...(italic ? [weight + '-italic.css'] : [])]);
  const styles = await Promise.all(stylesheets.map(name => readFile(join(source, name), 'utf8')));
  const css = styles.join('\n')
    .replace(/ Variable(?=['"])/g, '')
    .replace(/, url\(\.\/files\/[^)]+\.woff\) format\('woff'\)/g, '');
  const files = new Set([...css.matchAll(/url\(\.\/(files\/[^)]+\.woff2)\)/g)].map(([, path]) => path));
  if (!files.size) throw new Error('No WOFF2 assets for ' + family);
  await mkdir(join(output, 'files'), { recursive: true });
  await Promise.all([
    ...[...files].map(path => copyFile(join(source, path), join(output, path))),
    copyFile(join(source, 'LICENSE'), join(output, 'LICENSE.txt')),
    writeFile(join(output, 'index.css'), css),
  ]);
}));
