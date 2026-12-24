/* ПРОВЕРКА НА СТОКАТА ПО СИГНАЛИТЕ ОТ ОБХОД (Димо, 24.12.2026)

   Обходът отваря сигнал „липсва зеле в Подвис“ (колекция obhodsignals в базата
   на Обход). Тук, веднъж на ден след обхода, за всеки отворен сигнал за стока питаме Мин Макс
   (само четене от Мистрал): има ли доставка на тази стока в този обект след деня
   на сигнала, колко е продадено и колко има сега (всеки ден в 11:30). Резултатът се записва в
   сигнала (поле stoka + ред в историята), за да го вижда Обход.

   Кои думи да се търсят в Мистрал — по точни правила от бележката на обхода
   (ако има) или от самия въпрос. Без езиков модел.                          */

// корен в текста на обхода → дума(и) за търсене в името на артикула в Мистрал
// („%“ = каквото и да е между тях). По-конкретните са по-горе.
const TERMINI = [
  // кисело мляко — с марката, ако е казана (имената в Мистрал: „КИСЕЛО МЛЯКО ДОМАШЕНЪ 2% 500ГР“)
  [/кис(ело|\.)?\s*мляко[^.;]*домаш[^.;]*3[.,]6|кис(ело|\.)?\s*мляко[^.;]*3[.,]6[^.;]*домаш/i, ['^КИСЕЛО МЛЯКО%ДОМАШ%3%6']],
  [/кис(ело|\.)?\s*мляко[^.;]*домаш[^.;]*\b2\s*%|кис(ело|\.)?\s*мляко[^.;]*2\s*%[^.;]*домаш/i, ['^КИСЕЛО МЛЯКО%ДОМАШ%2%']],
  [/кис(ело|\.)?\s*мляко[^.;]*3[.,]6/i, ['^КИСЕЛО МЛЯКО%3%6']],
  [/кис(ело|\.)?\s*мляко[^.;]*\b2\s*%/i, ['^КИСЕЛО МЛЯКО%2%']],
  [/кис(ело|\.)?\s*мляко/i, ['^КИСЕЛО МЛЯКО']],
  [/яйц/i, ['^ЯЙЦА!']],
  [/олио/i, ['ОЛИО']],
  [/демеа/i, ['^ХЛЯБ ДЕМЕА']], [/типов/i, ['^ХЛЯБ%ТИПОВ']], [/хляб/i, ['^ХЛЯБ!']],
  [/зел[еи](?![а-я])|зелето/i, ['^ЗЕЛЕ!']], [/картоф/i, ['^КАРТОФИ!']], [/домат/i, ['^ДОМАТИ']],
  [/краставиц/i, ['^КРАСТАВИЦИ']], [/(^|[^а-я])лук(?!анк)/i, ['^ЛУК!']], [/чесън/i, ['^ЧЕСЪН']], [/морков/i, ['^МОРКОВИ']],
  [/банан/i, ['^БАНАНИ']], [/портокал/i, ['^ПОРТОКАЛИ']], [/лют[аи]\s*чуш|чушк/i, ['^ЧУШКИ']], [/салатк/i, ['^САЛАТКИ']], [/салат/i, ['^САЛАТ']],
  [/лимон/i, ['^ЛИМОНИ']], [/ябълк/i, ['^ЯБЪЛКИ']], [/мандарин/i, ['^МАНДАРИНИ']],
  [/суджук/i, ['СУДЖУК']], [/петрохан/i, ['ПЕТРОХАН']], [/еклер/i, ['ЕКЛЕР']],
];
// олиото — марките от въпроса
const OLIO_MARKI = [[/вкусно/i, 'ОЛИО%ВКУСНО'], [/рубин/i, 'ОЛИО%РУБИН'], [/калиакра/i, 'ОЛИО%КАЛИАКРА'], [/бисер/i, 'ОЛИО%БИСЕР']];

function termini(s) {
  const tekst = (s.beleshka && s.beleshka.trim()) ? s.beleshka : `${s.tochka || ''} ${s.vapros || ''}`;
  const out = [];
  const vsichko = `${s.tochka || ''} ${s.vapros || ''} ${s.beleshka || ''}`;
  if (/олио/i.test(vsichko)) {
    // марките от бележката („няма Бисер“), иначе всички от въпроса
    const otBel = OLIO_MARKI.filter(([re]) => re.test(s.beleshka || '')).map(([, t]) => t);
    const otVapr = OLIO_MARKI.filter(([re]) => re.test(vsichko)).map(([, t]) => t);
    out.push(...(otBel.length ? otBel : otVapr.length ? otVapr : ['ОЛИО']));
  }
  let kiselo = false, yaica = false, hlyab = false;
  for (const [re, t] of TERMINI) {
    if (!re.test(tekst)) continue;
    const k = t[0];
    if (k === 'ОЛИО') continue;
    if (k.startsWith('^КИСЕЛО МЛЯКО')) {
      if (k === '^КИСЕЛО МЛЯКО' && kiselo) continue;
      if (!k.includes('ДОМАШ') && out.includes(k.replace('МЛЯКО%', 'МЛЯКО%ДОМАШ%'))) continue;
      kiselo = true;
    }
    if (k.startsWith('^ЯЙЦА')) { if (yaica) continue; yaica = true; }
    if (k === '^ХЛЯБ!' && hlyab) continue;
    if (['^ХЛЯБ ДЕМЕА', '^ХЛЯБ%ТИПОВ'].includes(k)) hlyab = true;
    if (k === '^САЛАТ' && out.includes('^САЛАТКИ')) continue;
    out.push(...t);
  }
  // въпросът изрежда всичко („домат, краставица, картоф…“) — без бележка не знаем кое липсва
  if (!(s.beleshka && s.beleshka.trim()) && out.filter(x => !x.startsWith('ОЛИО')).length > 4) return [];
  return [...new Set(out)].slice(0, 8);
}

/* Наличностите в Мистрал НЕ отговарят на действителността (Димо, 24.12) —
   затова гледаме само движенията: дошла ли е доставка и продава ли се. */
function ime(r) { return r.term.replace(/^\^|!$/g, '').replace(/%3%6/g, ' 3,6%').replace(/%2%/g, ' 2%').replace(/%/g, ' ').replace(/\s+/g, ' ').trim(); }
function kratko(r) {
  if (!r.artikuli) return `${ime(r)}: няма такъв артикул в обекта`;
  const d = r.dostaveno ? `доставено ${+r.dostaveno.toFixed(2)}${r.posledna_dostavka ? ' на ' + r.posledna_dostavka.slice(8, 10) + '.' + r.posledna_dostavka.slice(5, 7) : ''}` : 'няма заведена доставка';
  const p = r.prodadeno ? `продадено ${+r.prodadeno.toFixed(2)}` : 'не се продава';
  return `${ime(r)}: ${d}, ${p}`;
}

function buildStoka({ mongoose, mm }) {
  const loose = { strict: false };
  const ObSignal = mongoose.models.ObSignal || mongoose.model('ObSignal', new mongoose.Schema({}, loose), 'obhodsignals');
  const ObStore = mongoose.models.ObStore;

  async function proveri({ samo } = {}) {
    const q = { kat: 'stoka', status: { $in: ['otvoren', 'za_proverka', 'neotstranen'] } };
    if (samo) q._id = samo;
    const l = await ObSignal.find(q).lean();
    const imena = {};
    (await ObStore.find({ _id: { $in: [...new Set(l.map(s => String(s.storeId)))] } }).select('ime').lean()).forEach(x => { imena[String(x._id)] = x.ime; });
    let provereni = 0, bezDostavka = 0, bezDumi = 0; const greshki = [];
    for (const s of l) {
      const t = termini(s);
      if (!t.length) { bezDumi++; await ObSignal.updateOne({ _id: s._id }, { $set: { stoka: { proverenoAt: new Date(), termini: [], note: 'не става ясно коя стока — няма бележка от обхода' } } }); continue; }
      const store = imena[String(s.storeId)];
      try {
        const r = await mm(`/signal/stoka?store=${encodeURIComponent(store)}&terms=${encodeURIComponent(t.join(','))}&since=${s.parvo}`);
        const rez = (r.terms || []).map(x => ({ term: x.term, dostaveno: x.dostaveno || 0, prodadeno: x.prodadeno || 0, nalichnost: x.nalichnost || 0,
          posledna_dostavka: x.posledna_dostavka || null, artikuli: (x.articles || []).length, minus: !!x.minus, note: x.note || null,
          imena: (x.articles || []).slice(0, 6).map(a => `${a.name} (${+(a.nalichnost || 0).toFixed(2)})`) }));
        if (!r.loc) { await ObSignal.updateOne({ _id: s._id }, { $set: { stoka: { proverenoAt: new Date(), termini: t, note: 'обектът не е намерен в Мистрал', kratko: 'обектът не е намерен в Мистрал' } } }); continue; }
        // 🔴 „няма доставка и не се продава“ — от следващия ден след сигнала нататък
        const dnes = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Sofia' });
        const nyama = dnes > s.parvo && rez.length && rez.every(x => x.artikuli && !x.dostaveno && !x.prodadeno);
        if (nyama) bezDostavka++;
        const sega = rez.map(kratko).join(' · ');
        const prev = s.stoka && s.stoka.kratko;
        const upd = { $set: { stoka: { proverenoAt: new Date(), termini: t, rezultat: rez, kratko: sega, bezDostavka: !!nyama, loc: r.loc || null } } };
        if (sega && sega !== prev) upd.$push = { istoria: { at: new Date(), kakvo: '🚚 Мистрал: ' + sega, ot: 'Сигнали' } };
        await ObSignal.updateOne({ _id: s._id }, upd);
        provereni++;
      } catch (e) { greshki.push(`${store}: ${e.message}`); }
    }
    return { vsichki: l.length, provereni, bezDostavka, bezDumi, greshki: greshki.slice(0, 10) };
  }
  return { proveri, termini };
}

module.exports = { buildStoka, termini };
