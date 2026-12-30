import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');

function collectFiles(dir: string, exts = ['.ts', '.tsx', '.js', '.jsx', '.css']): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function readRel(fullPath: string): { rel: string; text: string } {
  return {
    rel: path.relative(ROOT, fullPath).replace(/\\/g, '/'),
    text: fs.readFileSync(fullPath, 'utf8'),
  };
}

describe('static security & repository invariant hygiene', () => {
  const srcFiles = collectFiles(SRC_DIR).map(readRel);

  it('contains zero retired admin demo secrets or unsafe role switchers in src/', () => {
    const forbidden = [
      'ktx2026@admin',
      'DEMO_ADMIN_USER',
      "switchRole('admin')",
      'switchRole("admin")',
    ];
    const hits: string[] = [];
    for (const file of srcFiles) {
      for (const token of forbidden) {
        if (file.text.includes(token)) {
          hits.push(`${file.rel}: contains forbidden token "${token}"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('contains zero hardcoded service_role keys, private keys, or JWT literals in src/', () => {
    const patterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'service_role key mention', regex: /service_role\s*[:=]\s*['"][^'"]+['"]/i },
      { label: 'PEM private key', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
      { label: 'Hardcoded JWT literal', regex: /eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
      { label: 'Supabase secret key prefix', regex: /\bsbp_[A-Za-z0-9]{20,}\b/ },
    ];
    const hits: string[] = [];
    for (const file of srcFiles) {
      for (const p of patterns) {
        if (p.regex.test(file.text)) {
          hits.push(`${file.rel}: matched ${p.label}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('contains zero XSS/code-execution sinks in src/', () => {
    const patterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'dangerouslySetInnerHTML', regex: /\bdangerouslySetInnerHTML\b/ },
      { label: 'innerHTML assignment', regex: /\.innerHTML\s*=/ },
      { label: 'outerHTML assignment', regex: /\.outerHTML\s*=/ },
      { label: 'document.write(', regex: /\bdocument\.write\s*\(/ },
      { label: 'eval(', regex: /\beval\s*\(/ },
      { label: 'new Function', regex: /\bnew\s+Function\s*\(/ },
    ];
    const hits: string[] = [];
    for (const file of srcFiles) {
      for (const p of patterns) {
        if (p.regex.test(file.text)) {
          hits.push(`${file.rel}: matched ${p.label}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('uses "sinh viên" instead of forbidden term "cư dân" in src/', () => {
    const hits: string[] = [];
    for (const file of srcFiles) {
      if (/cư\s+dân/i.test(file.text)) {
        hits.push(file.rel);
      }
    }
    expect(hits).toEqual([]);
  });

  it('contains zero unbracketed Tailwind v3 invalid opacity/spacing traps in src/', () => {
    const invalidColorOpacity =
      /\b(?:bg|text|border|ring|from|via|to|fill|stroke|divide|outline|shadow)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?\/(?:8|12|14|18|22)(?![0-9\[])/g;
    const invalidSpacing = /\b(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y)-4\.5\b/g;

    const hits: string[] = [];
    for (const file of srcFiles) {
      const m1 = file.text.match(invalidColorOpacity);
      if (m1) {
        hits.push(`${file.rel}: invalid Tailwind v3 opacity class (${m1.join(', ')})`);
      }
      const m2 = file.text.match(invalidSpacing);
      if (m2) {
        hits.push(`${file.rel}: invalid Tailwind v3 spacing class (${m2.join(', ')})`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('protects external target="_blank" anchors with rel="noopener noreferrer"', () => {
    const anchorRegex = /<a\b[^>]*target\s*=\s*["']_blank["'][^>]*>/gs;
    const hits: string[] = [];
    for (const file of srcFiles) {
      const matches = file.text.match(anchorRegex) ?? [];
      for (const tag of matches) {
        const hasNoopener = /rel\s*=\s*["'][^"']*noopener[^"']*["']/i.test(tag);
        const hasNoreferrer = /rel\s*=\s*["'][^"']*noreferrer[^"']*["']/i.test(tag);
        if (!hasNoopener || !hasNoreferrer) {
          hits.push(`${file.rel}: target="_blank" missing rel="noopener noreferrer"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('ignores .env.local in .gitignore so secrets are not committed', () => {
    const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    expect(gitignore).toMatch(/^\.env\.local\s*$/m);
  });
});
