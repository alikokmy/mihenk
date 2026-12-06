// Asama 47 kabul olcutu: OpenCode dort yerde aranir; PATH once gelir, sonra mihenk'in kurdugu kopya, sonra masaustu uygulamasi.
// (Paketin yanindaki kopya: Asama 49'un paket testi.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mihenkOpencodeDizini, OPENCODE, opencodeYerleri } from '../src/ajanlar.js';

test('KABUL opencode bulma: mihenk kopyasi, masaustu uygulamasi ve PATH sirasi', () => {
  const eski = { LOCALAPPDATA: process.env.LOCALAPPDATA, PATH: process.env.PATH };
  const yerel = mkdtempSync(join(tmpdir(), 'mihenk-oc-bul-'));
  const yolDizini = mkdtempSync(join(tmpdir(), 'mihenk-oc-yol-'));
  try {
    process.env.LOCALAPPDATA = yerel;
    process.env.PATH = yolDizini;
    assert.equal(OPENCODE.komutBul(), null, 'hicbir yerde yok');
    const masaustu = join(yerel, 'Programs', 'ai.opencode.desktop', 'resources', 'opencode-cli.exe');
    mkdirSync(join(masaustu, '..'), { recursive: true });
    writeFileSync(masaustu, '');
    assert.equal(OPENCODE.komutBul()!.program, masaustu);
    mkdirSync(mihenkOpencodeDizini(), { recursive: true });
    const mihenkKopyasi = join(mihenkOpencodeDizini(), process.platform === 'win32' ? 'opencode.exe' : 'opencode');
    writeFileSync(mihenkKopyasi, '');
    assert.equal(OPENCODE.komutBul()!.program, mihenkKopyasi, 'mihenk kopyasi masaustunden once');
    assert.ok(opencodeYerleri().indexOf(mihenkKopyasi) < opencodeYerleri().indexOf(masaustu));
    const yoldaki = join(yolDizini, process.platform === 'win32' ? 'opencode.exe' : 'opencode');
    writeFileSync(yoldaki, '');
    assert.equal(OPENCODE.komutBul()!.program, yoldaki, 'PATH once');
  } finally {
    process.env.LOCALAPPDATA = eski.LOCALAPPDATA;
    process.env.PATH = eski.PATH;
  }
});
