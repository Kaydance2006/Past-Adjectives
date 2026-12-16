// Builds one self-contained index.html from the files in src/ (no external requests).
import { readFileSync, writeFileSync } from 'node:fs';
const r = f => readFileSync(new URL('./src/' + f, import.meta.url), 'utf8');
const js = ['data.js', 'core.js', 'gens.js', 'ui.js', 'ui2.js'].map(r).join('\n');
const html = r('template.html').replace('/*CSS*/', () => r('styles.css')).replace('/*JS*/', () => js.replace(/<\/script>/gi, '<\\/script>'));
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('index.html written:', (html.length / 1024).toFixed(1), 'KB');
