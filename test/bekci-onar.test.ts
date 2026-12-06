// Asama 44 kabul olcutu (metamorfik KANCA_ONKAYIT 28 "bekcinin kendi bozuklugu sessiz gecmez"): kurulumun cagirdigi program yoksa
// Durum SORUN der; liste baslarken surucu kurulumu yeniden yazip onarir, sonucu yazar; kullaniciya soru yok, liste durmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { doktor } from '../src/doktor.js';
import { kur } from '../src/kur.js';
import { bekciOnar } from '../src/surucu.js';

const bozuklar = (kok: string) => doktor(kok).filter((x) => x.program_yok === true).map((x) => x.kimlik);

test('KABUL bekci onarimi: tasinmis program yolu Durum\'da SORUN; liste basinda kendiliginden onarilir ve yazilir', () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-bekci-onar-'));
  kur(kok, { araclar: ['claude'] });
  assert.deepEqual(bozuklar(kok), [], 'temiz kurulum');
  const yol = join(kok, '.mcp.json');
  // mihenk klasoru tasinmis gibi: kaydin cagirdigi defter programi artik yok.
  writeFileSync(yol, readFileSync(yol, 'utf8').replace(/"[^"]*bin.js"/, '"C:/yok/tasindi/dist/src/bin.js"'));
  assert.deepEqual(bozuklar(kok), ['mcp_claude']);
  const satirlar: string[] = [];
  const olaylar: Array<[string, Record<string, unknown>]> = [];
  bekciOnar(kok, (s) => satirlar.push(s), (ad, veri) => olaylar.push([ad, veri]));
  assert.deepEqual(bozuklar(kok), [], 'onarildi');
  assert.match(satirlar.join('\n'), /kendiliginden onarildi \(mcp_claude\)/);
  assert.deepEqual(olaylar.map(([ad, v]) => [ad, v.kalan]), [['bekci_onarim', []]]);
});

test('bekci onarimi: mihenk kurulu degilse ve baglanti saglamsa hicbir sey yapmaz', () => {
  const bos = mkdtempSync(join(tmpdir(), 'mihenk-bekci-onar-bos-'));
  const satirlar: string[] = [];
  bekciOnar(bos, (s) => satirlar.push(s), () => {});
  const kurulu = mkdtempSync(join(tmpdir(), 'mihenk-bekci-onar-saglam-'));
  kur(kurulu, { araclar: ['claude'] });
  bekciOnar(kurulu, (s) => satirlar.push(s), () => {});
  assert.deepEqual(satirlar, []);
});
