import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const publicDir = path.resolve(process.cwd(), 'public');
const indexHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexHtmlPath)) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

let html = fs.readFileSync(indexHtmlPath, 'utf8');

// Inline built CSS stylesheet(s)
html = html.replace(
  /<link\s+rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>/g,
  (_match, href) => {
    const cleanHref = href.replace(/^\//, '');
    const cssPath = path.join(distDir, cleanHref);
    if (!fs.existsSync(cssPath)) return '';
    const css = fs.readFileSync(cssPath, 'utf8').replace(/<\/style/gi, '<\\/style');
    return `<style>${css}</style>`;
  }
);

// Extract built JS bundle(s) and inline right before </body> so #root exists
const scripts = [];
html = html.replace(
  /<script[^>]*src="([^"]+\.js)"[^>]*><\/script>/g,
  (_match, src) => {
    const cleanSrc = src.replace(/^\//, '');
    const jsPath = path.join(distDir, cleanSrc);
    if (!fs.existsSync(jsPath)) return '';
    const js = fs.readFileSync(jsPath, 'utf8').replace(/<\/script/gi, '<\\/script');
    scripts.push(js);
    return '';
  }
);

// Remove modulepreload / crossorigin tags that aren't needed in a single offline file
html = html.replace(/<link[^>]*rel="modulepreload"[^>]*>\s*/g, '');

const inlinedScripts = scripts
  .map((js) => `<script type="module">${js}</script>`)
  .join('\n');

html = html.replace('</body>', () => `${inlinedScripts}\n</body>`);

fs.mkdirSync(publicDir, { recursive: true });
const outPublic = path.join(publicDir, 'highway-runner.html');
const outDist = path.join(distDir, 'highway-runner.html');

fs.writeFileSync(outPublic, html, 'utf8');
fs.writeFileSync(outDist, html, 'utf8');

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Standalone offline game generated: ${outPublic} (${sizeKb} KB)`);
