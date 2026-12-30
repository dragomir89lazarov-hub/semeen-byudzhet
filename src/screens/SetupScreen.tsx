import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as Engine from '../engine/budgetEngine';
import { activeCats, computePool, currentCycle, sortedCycles, usedCategoryColors } from '../data/derive';
import { useStore } from '../data/store';
import { dLabel, dwLabel, eur } from '../lib/format';
import { catColor, firstFreeColor, useTheme } from '../lib/theme';
import DateButton from '../ui/DateButton';
import CategoryManager from './CategoryManager';
import BackupsCard from './BackupsCard';
import UpdateCard from './UpdateCard';
import { Btn, Card, Check, Chip, ColorPicker, Field, H2, Input, Screen, T, useToast } from '../ui/kit';

function DatesNote({ err, hint }: { err: string; hint: { err: boolean; text: string } | null }) {
  const t = useTheme();
  const n = err ? { err: true, text: err } : hint;
  return n ? <T small style={{ color: n.err ? t.bad : t.ink2 }}>{n.text}</T> : null;
}

const centsText = (c: number | undefined) => (c ? (c / 100).toFixed(2).replace('.', ',') : '');

export default function SetupScreen() {
  const t = useTheme(); const toast = useToast();
  const s = useStore(); const m = s.model;
  const c = currentCycle(m);
  const cats = activeCats(m);
  const rule = m.settings.payday.type === 'monthly_day' ? m.settings.payday : { type: 'monthly_day' as const, day: 25, weekend: 'previous_business_day' as const };

  const [start, setStart] = useState(c?.start || ''); const [end, setEnd] = useState(c?.end || '');
  const [cycleErr, setCycleErr] = useState('');
  const [roll, setRoll] = useState(true);
  const [payDay, setPayDay] = useState(String(rule.day));
  const [weekend, setWeekend] = useState(rule.weekend || 'previous_business_day');
  const [plan, setPlan] = useState<Record<string, string>>({});
  const [newCat, setNewCat] = useState('');
  const [newCatColor, setNewCatColor] = useState<number | null>(null); // null = first free colour
  const [resetText, setResetText] = useState(''); const [resetting, setResetting] = useState(false);
  const [newBucket, setNewBucket] = useState(''); const [newTarget, setNewTarget] = useState('');
  const [people, setPeople] = useState(m.settings.people);

  useEffect(() => { setStart(c?.start || ''); setEnd(c?.end || ''); }, [c?.id, c?.start, c?.end]);
  useEffect(() => { if (c) setPlan(Object.fromEntries(cats.map(k => [k.id, centsText(c.budgets[k.id])]))); }, [c?.id, JSON.stringify(c?.budgets), cats.length]);
  useEffect(() => { setPeople(m.settings.people); }, [m.settings.people.join('|')]);

  const next = c ? sortedCycles(m).find(x => x.start > c.end) : null;
  const [nStart, setNStart] = useState(next?.start || ''); const [nEnd, setNEnd] = useState(next?.end || '');
  const [nextErr, setNextErr] = useState('');
  useEffect(() => { setNStart(next?.start || ''); setNEnd(next?.end || ''); setNextErr(''); }, [next?.id, next?.start, next?.end]);
  const prop = c ? Engine.proposeNextCycle({ startDate: c.start, endDate: c.end }, rule) : null;
  const leftover = c ? computePool(m, c, c.end).remainingCents : 0;

  // Dates of a period: a clash with a neighbouring period moves that period's edge (shown before saving).
  const planFor = (id: string, a: string, b: string) => Engine.planCycleEdit({ startDate: a, endDate: b },
    sortedCycles(m).filter(x => x.id !== id).map(x => ({ id: x.id, startDate: x.start, endDate: x.end })));
  const planText = (p: Engine.CycleEditPlan): { err: boolean; text: string } | null => {
    if (p.ok) return p.adjust.length ? { err: false, text: 'При запис: ' + p.adjust.map(a => `съседният период става ${dLabel(a.startDate)} – ${dLabel(a.endDate)}`).join(', ') + '.' } : null;
    const k = p.clash ? `${dLabel(p.clash.startDate)} – ${dLabel(p.clash.endDate)}` : '';
    return { err: true, text: p.error === 'order' ? 'Крайната дата е преди началната.'
      : p.error === 'length' ? 'Период над 62 дни вероятно е грешка.'
      : p.error === 'covers' ? `Периодът ${k} попада изцяло в тези дати. Променете неговите дати, вместо да го покривате (напр. началото на следващия период).`
      : `Тези дати са изцяло вътре в периода ${k}. Първо променете неговите дати.` };
  };
  async function applyDates(id: string, a: string, b: string, setErr: (e: string) => void) {
    const p = planFor(id, a, b);
    if (!p.ok) return setErr(planText(p)!.text);
    setErr('');
    for (const x of p.adjust) await s.saveCycle({ id: x.id, start: x.startDate, end: x.endDate }); // neighbours first: the db allows no overlap
    await s.saveCycle({ id, start: a, end: b });
    toast(p.adjust.length ? 'Записано. ' + planText(p)!.text.replace('При запис: с', 'С') : 'Датите са записани');
  }
  const saveDates = () => c ? applyDates(c.id, start, end, setCycleErr) : undefined;
  async function startNext() {
    if (!c || !prop) return;
    const id = await s.saveCycle({ start: prop.startDate, end: prop.endDate, carryoverCents: roll ? Math.max(0, leftover) : 0 });
    await s.saveBudgets(id, c.budgets);
    toast('Следващият период е създаден');
  }
  async function savePlan() {
    if (!c) return;
    const out: Record<string, number> = {};
    for (const k of cats) {
      const raw = (plan[k.id] || '').trim(); if (!raw) continue;
      const v = Engine.parseAmountToCents(raw);
      if (v === null) return toast(`Проверете сумата за „${k.name}“.`);
      if (v > 0) out[k.id] = v;
    }
    await s.saveBudgets(c.id, out); toast('Планът е записан');
  }
  return (
    <Screen>
      {s.pending ? <Card style={{ backgroundColor: t.warnSoft }}><T style={{ color: t.warn }}>{s.pending} промени чакат връзка с интернет и ще се изпратят автоматично.</T></Card> : null}

      <Card>
        <H2>Текущ период</H2>
        <T muted small>„Остатък до края на периода“ и средният дневен остатък в „Днес“ се изчисляват до крайната дата тук.</T>
        {c ? (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Field label="Начало"><DateButton value={start} onChange={setStart} /></Field>
              <Field label="Край (последен ден)"><DateButton value={end} onChange={setEnd} /></Field>
            </View>
            <DatesNote err={cycleErr} hint={start && end && (start !== c.start || end !== c.end) ? planText(planFor(c.id, start, end)) : null} />
            <Btn title="Запази датите" onPress={saveDates} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : <T muted>Още няма период.</T>}
      </Card>

      <Card>
        <H2>Следващ период</H2>
        {next ? (
          <>
            <T muted small>Вече е зададен. Ако заплатата дойде в друг ден, сменете началото тук: краят на текущия период се премества сам.</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Field label="Начало"><DateButton value={nStart} onChange={setNStart} /></Field>
              <Field label="Край (последен ден)"><DateButton value={nEnd} onChange={setNEnd} /></Field>
            </View>
            <DatesNote err={nextErr} hint={nStart && nEnd && (nStart !== next.start || nEnd !== next.end) ? planText(planFor(next.id, nStart, nEnd)) : null} />
            <Btn title="Запази датите" onPress={() => applyDates(next.id, nStart, nEnd, setNextErr)} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : prop ? (
          <>
            <T>Предложение според деня на заплатата: <Text style={{ fontWeight: '700' }}>{dwLabel(prop.startDate)} – {dwLabel(prop.endDate)}</Text>. Датите могат да се променят, след като го започнете.</T>
            <Check label={`Прехвърли остатъка (${eur(Math.max(0, leftover))})`} value={roll} onChange={setRoll} />
            <Btn variant="primary" title="Започни следващия период" onPress={startNext} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : null}
      </Card>

      <Card>
        <H2>Ден на заплатата</H2>
        <Field label="Ден от месеца"><Input keyboardType="number-pad" value={payDay} onChangeText={setPayDay} maxLength={2} /></Field>
        <T muted small>Ако се падне в почивен ден, се изплаща:</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['previous_business_day', 'в петъка преди това'], ['next_business_day', 'в понеделника след това'], ['none', 'в същия ден']] as const).map(([v, l]) =>
            <Chip key={v} label={l} selected={weekend === v} onPress={() => setWeekend(v)} />)}
        </View>
        <Btn title="Запази" style={{ alignSelf: 'flex-start' }} onPress={async () => {
          const day = Math.max(1, Math.min(31, parseInt(payDay, 10) || 25));
          await s.updateSettings({ payday: { type: 'monthly_day', day, weekend } }); toast('Денят на заплатата е записан');
        }} />
      </Card>

      {c ? (
        <Card>
          <H2>План за този период</H2>
          <T muted small>Планираните суми се показват като цели в „Къде отидоха парите“ (напр. „120 € от 650 €“). Не променят дневния лимит.</T>
          {cats.map(k => (
            <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: catColor(t, k.color) }} />
              <Text numberOfLines={2} style={{ flex: 1, color: t.ink }}>{k.name}</Text>
              <Input style={{ width: 110, textAlign: 'right' }} keyboardType="decimal-pad" placeholder="0 €" value={plan[k.id] || ''} onChangeText={v => setPlan(p => ({ ...p, [k.id]: v }))} />
            </View>
          ))}
          <Btn title="Запази плана" onPress={savePlan} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      <Card>
        <CategoryManager />
        <Input placeholder="Нова категория" value={newCat} onChangeText={setNewCat} />
        {newCat.trim() ? (
          <View style={{ gap: 6 }}>
            <Text style={{ color: t.ink2, fontSize: 13, fontWeight: '600' }}>Цвят</Text>
            <ColorPicker value={newCatColor ?? firstFreeColor(usedCategoryColors(m).keys())} onChange={setNewCatColor} taken={usedCategoryColors(m)} />
          </View>
        ) : null}
        <Btn title="Добави категория" style={{ alignSelf: 'flex-start' }} onPress={async () => {
          const name = newCat.trim(); if (!name) return toast('Въведете име на категория.');
          if (m.categories.some(k => !k.archived && k.name.toLowerCase() === name.toLowerCase())) return toast('Вече има категория с това име.');
          const col = newCatColor !== null && !usedCategoryColors(m).has(newCatColor) ? newCatColor : undefined;
          await s.addCategory(name, false, col); setNewCat(''); setNewCatColor(null); toast('Категорията е добавена');
        }} />
      </Card>

      <Card>
        <H2>Спестовни сметки</H2>
        <Input placeholder="Име на нова сметка" value={newBucket} onChangeText={setNewBucket} />
        <Input placeholder="Цел в € (по избор)" keyboardType="decimal-pad" value={newTarget} onChangeText={setNewTarget} />
        <Btn title="Добави сметка" style={{ alignSelf: 'flex-start' }} onPress={async () => {
          const name = newBucket.trim(); if (!name) return toast('Въведете име на сметката.');
          const target = newTarget.trim() ? Engine.parseAmountToCents(newTarget) : null;
          if (newTarget.trim() && !target) return toast('Проверете сумата за целта.');
          await s.addBucket(name, target); setNewBucket(''); setNewTarget(''); toast('Сметката е добавена');
        }} />
      </Card>

      <Card>
        <H2>Потребители</H2>
        {people.map((p, i) => (
          <Field key={i} label={`Потребител ${i + 1}`}><Input value={p} onChangeText={v => setPeople(ps => ps.map((x, j) => (j === i ? v : x)))} /></Field>
        ))}
        <Btn title="Запази" style={{ alignSelf: 'flex-start' }} onPress={async () => {
          await s.updateSettings({ people: people.map((p, i) => p.trim() || m.settings.people[i]) }); toast('Записано');
        }} />
      </Card>

      <Card>
        <H2>Покана за партньора</H2>
        <T muted small>Съпругата ви инсталира приложението, създава си профил и избира „Присъединяване с код“.</T>
        <Text selectable style={{ color: t.accent, fontSize: 28, fontWeight: '800', letterSpacing: 4 }}>{m.settings.inviteCode}</Text>
      </Card>

      <Card>
        <H2>Профил</H2>
        <Btn variant="danger" title="Изход от профила" onPress={() => s.signOut()} style={{ alignSelf: 'flex-start' }} />
      </Card>

      <BackupsCard />

      <Card style={{ borderWidth: 1, borderColor: t.bad }}>
        <H2>Изчисти всички данни</H2>
        <T muted small>За тестове. Изтрива всички разходи, приходи, вноски и тегления, периоди, планове, ваши категории и сметки, и връща началните категории и сметки с нов текущ период. Профилите ви и връзката между двата телефона остават. Преди изчистването автоматично се прави резервно копие, от което можете да възстановите всичко.</T>
        <Field label="Напишете ИЗТРИЙ, за да потвърдите"><Input value={resetText} onChangeText={setResetText} autoCapitalize="characters" placeholder="ИЗТРИЙ" /></Field>
        <Btn variant="dangerSolid" title={resetting ? 'Изчистване…' : 'Изтрий всичко'} disabled={resetText.trim().toUpperCase() !== 'ИЗТРИЙ' || resetting} onPress={async () => {
          setResetting(true);
          const ok = await s.resetAll();
          setResetting(false); setResetText('');
          toast(ok ? 'Всички данни са изчистени' : 'Изчистването не успя. Проверете връзката.');
        }} />
      </Card>

      <UpdateCard />
    </Screen>
  );
}
