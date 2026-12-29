import assert from 'node:assert/strict';
import test from 'node:test';
import { Compiler } from 'inkjs/full';
import { looksOf, moodOf, segmentsOf, value } from '../src/scene.ts';
import { Tape } from '../src/tape.ts';
import type { Bundle } from '../src/types.ts';

const SOURCE = `
VAR trust = 0
VAR radio_off = false
-> stop
=== stop ===
#scene:stop
vera: Это же последний рейс? #id:r7k2
-> tram
=== tram ===
#scene:tram
conductor.calm: Последний. #id:r9d4
* [Остаться #id:c3fa]
  ~ trust += 1
  -> radio
* [Выйти #id:c8be] -> rain
=== radio ===
#scene:radio
vera.sad: Радио шипит. #id:r2h8
+ [Поймать волну #id:c5tw]
  >>> game radio #id:g1rd
  ++ [поймала #out:win] -> sea
  ++ [не вышло #out:lose] -> rain
+ [Выключить #id:c6zn]
  ~ radio_off = true
  -> rain
=== rain ===
#scene:rain
{ radio_off:
  vera: Радио молчит. #id:r6vx
- else:
  vera~: Трамвай ушёл без меня. #id:r4mj
}
-> home
=== sea ===
#scene:sea.dawn
vera.joy: Рельсы уходят в море. #id:r5we #ending:sea.good
-> END
=== home ===
#scene:home
#about: Вера дома
… #stub #id:r8qs #ending:home.bad
-> END
`;
const ink = String(new Compiler(SOURCE).Compile().ToJson());
const ids = (tape: Tape): string[] => tape.beats.map(b => b.id);

test('путь к морю проходит через игру', () => {
  const tape = new Tape(ink, 1);
  assert.deepEqual(ids(tape), ['r7k2', 'r9d4']);
  assert.equal(tape.choose('c3fa'), true);
  assert.equal(tape.choose('нет такого'), false);
  tape.choose('c5tw');
  assert.equal(tape.gate?.kind, 'game');
  tape.finish('win');
  const last = tape.beats.at(-1);
  assert.deepEqual([last?.scene, last?.variant, last?.who, last?.mood, last?.vars['trust']], ['sea', 'dawn', 'vera', 'joy', 1]);
  assert.deepEqual(tape.gate, { kind: 'ending', id: 'sea', mood: 'good' });
});

test('метка сцены перед условием не теряется, заглушка показывает замысел', () => {
  const tape = new Tape(ink, 1);
  tape.choose('c8be');
  assert.deepEqual(tape.beats.slice(2).map(b => [b.scene, b.off, b.stub]), [['rain', true, ''], ['home', false, 'Вера дома']]);
});

test('откат возвращает переменные, сохранение повторяет решения', () => {
  const tape = new Tape(ink, 7);
  tape.choose('c3fa'); tape.choose('c6zn');
  const save = tape.save('t', 'b', 2);
  const again = Tape.load(ink, save);
  assert.deepEqual(ids(again.tape), ids(tape));
  assert.deepEqual([again.beat, again.changed], [2, false]);
  assert.equal(tape.gateAt(1), 0);
  tape.rewind(0);
  assert.deepEqual([ids(tape).length, tape.beats.at(-1)?.vars['trust'], tape.decisions.length], [2, 0, 0]);
  tape.choose('c8be');
  assert.equal(tape.beats.at(-1)?.vars['trust'], 0);
  const lost = Tape.load(ink, { ...save, gates: [['c3fa'], ['пропало']], beat: 'r6vx' });
  assert.deepEqual([lost.changed, lost.tape.beats.at(-1)?.id], [true, 'r2h8']);
});

test('вид: вариант, реплика, высокий экран, привязка и герои', () => {
  const tape = new Tape(ink, 1);
  tape.choose('c3fa');
  const bundle = {
    theme: { colors: {}, fonts: {}, sound: { wind: .2 } }, heroes: { vera: { name: 'v', color: '', moods: { calm: 'v.webp' }, mood: 'calm' }, conductor: { name: 'c', color: '', moods: { calm: 'c.webp' }, mood: 'calm' } },
    scenes: {
      stop: { format: 1, id: 'stop', x: .3, tall: { x: .6 }, sound: { wind: null, rain: .4 } },
      tram: { format: 1, id: 'tram', cast: { vera: { x: .2 } }, beats: { r9d4: { z: 1.2 } } },
      radio: { format: 1, id: 'radio', fx: [{ id: 'rain', power: { var: 'trust', from: [0, 2], to: [0, 1] } }] },
    },
  } as unknown as Bundle;
  const wide = looksOf(bundle, tape.beats, false), tall = looksOf(bundle, tape.beats, true);
  assert.deepEqual([wide[0]?.x, tall[0]?.x, wide[0]?.sound], [.3, .6, { wind: null, rain: .4 }]);
  assert.deepEqual([wide[1]?.z, Object.keys(wide[1]?.cast ?? {})], [1.2, ['vera', 'conductor']]);
  const voice = { ...bundle, heroes: { ...bundle.heroes, conductor: { name: 'c', color: '', moods: {}, mood: '' } } };
  assert.deepEqual(Object.keys(looksOf(voice, tape.beats, false)[1]?.cast ?? {}), ['vera'], 'без портрета герой только говорит');
  assert.equal(wide[2]?.fx[0]?.['power'], .5);
  assert.equal(wide[2]?.cast['vera']?.mood, 'sad');
  assert.equal(segmentsOf(wide).length, 3);
  assert.equal(value({ var: 'x', from: [4, 0], to: [0, 1] }, { x: 1 }), .75);
});

test('на развилке видны первые сцены обеих веток, сами решения не тронуты', () => {
  const tape = new Tape(ink, 1);
  assert.deepEqual(tape.peek().map(b => b.scene), ['radio', 'rain']);
  assert.deepEqual([ids(tape), tape.decisions.length, tape.gate?.kind], [['r7k2', 'r9d4'], 0, 'choice']);
  assert.equal(tape.choose('c8be'), true);
});

test('настроение темы растёт вместе с переменной', () => {
  const theme = { colors: {}, fonts: {}, moods: { dread: { var: 'dread', from: [0, 10], frame: '#500000', fx: { fog: .8 }, sound: { heart: .4 } } } } as unknown as Bundle['theme'];
  assert.deepEqual(moodOf(theme, { dread: 5 }), { color: '#500000', power: .5, fx: { fog: .4 }, sound: { heart: .2 } });
  assert.equal(moodOf(theme, { dread: 0 }).power, 0);
});
