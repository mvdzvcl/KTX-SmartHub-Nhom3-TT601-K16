import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCsvContent, escapeCsvCell, exportToCsv } from '../src/utils/exportCsv';

interface CapturedCsv {
  text: string;
  mime: string;
  download: string;
  revoked: boolean;
}

describe('exportCsv', () => {
  let captured: CapturedCsv;
  let lastAnchor: { href: string; download: string; click: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    captured = { text: '', mime: '', download: '', revoked: false };

    const FakeBlob = class {
      public readonly content: string;
      public readonly type: string;
      constructor(parts: BlobPart[], opts?: BlobPropertyBag) {
        this.content = parts.map((p) => String(p)).join('');
        this.type = opts?.type ?? '';
        captured.text = this.content;
        captured.mime = this.type;
      }
    };

    lastAnchor = {
      href: '',
      download: '',
      click: vi.fn(() => {
        captured.download = lastAnchor.download;
      }),
    };

    vi.stubGlobal('Blob', FakeBlob);
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-csv'),
      revokeObjectURL: vi.fn(() => {
        captured.revoked = true;
      }),
    });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => lastAnchor),
      body: {
        appendChild: vi.fn(),
        removeChild: vi.fn(),
      },
    });
    vi.stubGlobal('window', {
      setTimeout: globalThis.setTimeout.bind(globalThis),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('prepends UTF-8 BOM, appends .csv extension, and revokes blob URL', () => {
    exportToCsv('bao-cao', ['Mã SV', 'Họ tên'], [['TT601', 'Nguyễn Văn A']]);

    expect(captured.text.startsWith('\uFEFF')).toBe(true);
    expect(captured.mime).toContain('text/csv');
    expect(captured.download).toBe('bao-cao.csv');
    expect(lastAnchor.click).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1000);
    expect(captured.revoked).toBe(true);
  });

  it('keeps existing .csv extension and escapes commas, quotes, and newlines', () => {
    exportToCsv(
      'danh-sach.csv',
      ['Ghi chú'],
      [['Có, dấu phẩy'], ['Có "ngoặc kép"'], ['Dòng 1\nDòng 2']]
    );

    const lines = captured.text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[1]).toBe('"Có, dấu phẩy"');
    expect(lines[2]).toBe('"Có ""ngoặc kép"""');
    expect(lines[3]).toBe('"Dòng 1\nDòng 2"');
  });

  it('neutralizes CSV formula injection payloads (=, +, -, @, tab, CR)', () => {
    const payloads = [
      '=SUM(A1:A10)',
      '+1+1',
      '-2*3',
      '@cmd|" /C calc"!A0',
      '\t=1+1',
      '\r=1+1',
    ];

    exportToCsv(
      'an-toan',
      ['Payload'],
      payloads.map((p) => [p])
    );

    const body = captured.text.replace(/^\uFEFF/, '').slice('Payload\r\n'.length);
    for (const raw of payloads) {
      // Safe CSV must never emit a cell starting directly with =, +, -, @, \t, or \r (unquoted or quoted)
      const escapedPlain = raw.replace(/"/g, '""');
      expect(body).not.toContain(`\r\n${escapedPlain}`);
      expect(body.startsWith(escapedPlain)).toBe(false);
    }
    // Check leading single-quote neutralization for each formula prefix
    expect(body).toContain("'=SUM(A1:A10)");
    expect(body).toContain("'+1+1");
    expect(body).toContain("'-2*3");
    expect(body).toContain("'@cmd");
    expect(body).toContain("'\t=1+1");
    expect(body).toContain("'\r=1+1");
  });

  it('handles null, undefined, boolean, and numbers cleanly', () => {
    exportToCsv('types', ['A', 'B', 'C', 'D'], [[null, undefined, true, 42]]);
    const lines = captured.text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[1]).toBe(',,true,42');
  });

  it('neutralizes leading-space formulas, guards non-finite numbers, and sanitizes filenames', () => {
    expect(escapeCsvCell('  =HYPERLINK("http://evil")')).toBe('"\'  =HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell(Number.NaN)).toBe('');
    expect(escapeCsvCell(Number.POSITIVE_INFINITY)).toBe('');
    expect(escapeCsvCell(-123)).toBe('-123');
    expect(buildCsvContent(['Cột'], [['ok']])).toBe('\uFEFFCột\r\nok');

    exportToCsv('../evil:report?.csv', ['A'], [['1']]);
    expect(captured.download).not.toContain('..');
    expect(captured.download).not.toContain('/');
    expect(captured.download).not.toContain(':');
    expect(captured.download).not.toContain('?');
    expect(captured.download.endsWith('.csv')).toBe(true);
  });
});
