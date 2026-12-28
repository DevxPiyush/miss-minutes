import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

async function browserHarness({
  answers,
  voice = true,
  providerError = false,
  reducedMotion = false,
  voices = [],
  width = 930,
} = {}) {
  const nodes = new Map(),
    intervals = new Map(),
    requests = [],
    spoken = [];
  let timerId = 0,
    frame,
    t = 0,
    replyIndex = 0;
  function element(id) {
    if (!nodes.has(id)) {
      const attrs = {},
        events = {},
        classes = new Set();
      nodes.set(id, {
        attrs,
        events,
        classes,
        style: {
          setProperty(key, value) {
            this[key] = value;
          },
        },
        classList: {
          add: (...a) => a.forEach((x) => classes.add(x)),
          remove: (...a) => a.forEach((x) => classes.delete(x)),
        },
        value: '',
        textContent: '',
        clientHeight: 600,
        clientWidth: width,
        parentElement: { scrollTop: 0, scrollHeight: 60, clientHeight: 100 },
        setAttribute: (k, v) => (attrs[k] = v),
        getAttribute: (k) => attrs[k],
        addEventListener: (k, v) => (events[k] = v),
        children: [],
        append(...nodes) {
          this.children.push(...nodes);
        },
        replaceChildren() {
          this.children = [];
          this.textContent = '';
        },
        focus() {},
        showModal() {},
        close() {},
        getBoundingClientRect() {
          return { left: 0, top: 0, width: 300, height: 350 };
        },
      });
    }
    return nodes.get(id);
  }
  const speech = {
    cancel() {},
    getVoices() {
      return voices;
    },
    speak(u) {
      spoken.push(u);
      u.onstart?.();
    },
  };
  class Utterance {
    constructor(text) {
      this.text = text;
    }
  }
  const ctx = {
    document: {
      getElementById: element,
      createElement: () => element(Symbol()),
      addEventListener() {},
    },
    window: voice
      ? { speechSynthesis: speech, SpeechSynthesisUtterance: Utterance }
      : {},
    speechSynthesis: speech,
    SpeechSynthesisUtterance: Utterance,
    localStorage: {
      getItem() {
        return null;
      },
      setItem() {},
    },
    matchMedia: () => ({ matches: reducedMotion }),
    ResizeObserver: class {
      observe() {}
    },
    performance: { now: () => 0 },
    requestAnimationFrame: (f) => {
      frame = f;
    },
    setTimeout: () => ++timerId,
    clearTimeout() {},
    setInterval: (f) => {
      const id = ++timerId;
      intervals.set(id, f);
      return id;
    },
    clearInterval: (id) => intervals.delete(id),
    AbortSignal,
    AbortController,
    Math,
    Date,
    fetch: async (url, opt) => {
      if (url === '/api/health')
        return {
          ok: true,
          json: async () => ({ configured: true, model: 'mock-model' }),
        };
      requests.push(JSON.parse(opt.body));
      if (providerError)
        return { ok: false, json: async () => ({ error: 'Groq unavailable' }) };
      const answer = answers[Math.min(replyIndex++, answers.length - 1)];
      return { ok: true, json: async () => answer };
    },
  };
  vm.createContext(ctx);
  const modules = new Map();
  function load(name) {
    if (!modules.has(name))
      modules.set(
        name,
        new vm.SourceTextModule(
          readFileSync(
            new URL('../public/js/' + name, import.meta.url),
            'utf8',
          ),
          { context: ctx, identifier: name },
        ),
      );
    return modules.get(name);
  }
  const app = load('./app.js');
  await app.link(load);
  await app.evaluate();
  return {
    element,
    requests,
    spoken,
    advance(frames) {
      for (let i = 0; i < frames; i++) frame((t += 16.7));
    },
    async submit(text) {
      element('chatInput').value = text;
      await element('chatForm').events.submit({ preventDefault() {} });
      for (let i = 0; i < 60; i++) {
        t += 16.7;
        frame(t);
      }
    },
    tick(n = 160) {
      for (let i = 0; i < n; i++) for (const f of [...intervals.values()]) f();
    },
  };
}
test('Groq expression and gesture drive character; answer is typed and spoken', async () => {
  const h = await browserHarness({
    answers: [
      {
        reply: 'Congratulations! That is wonderful news.',
        expression: 'excited',
        gesture: 'dance',
      },
    ],
  });
  await h.submit('I got selected for my MBA!');
  assert(h.element('mixxHolo').classes.has('expr-excited'));
  assert(h.element('mixxHolo').classes.has('anim-dance'));
  assert.equal(h.spoken[0].text, 'Congratulations! That is wonderful news.');
  h.spoken[0].onboundary({ name: 'word', charIndex: 0, charLength: 16 });
  assert.match(h.element('speechBubble').textContent, /Congratulation/);
  h.spoken[0].onend();
  assert.equal(h.element('speechBubble').textContent, h.spoken[0].text);
  assert.equal(h.element('sendBtn').disabled, false);
});
test('voice toggle produces written-only answers and preserves conversation history', async () => {
  const h = await browserHarness({
    answers: [
      { reply: 'Both hands open!', expression: 'happy', gesture: 'hands' },
      {
        reply: 'Here is my next answer.',
        expression: 'curious',
        gesture: 'clasp',
      },
    ],
  });
  h.element('voiceBtn').events.click();
  await h.submit('Show both hands');
  h.tick();
  assert.equal(h.spoken.length, 0);
  assert.equal(h.element('speechBubble').textContent, 'Both hands open!');
  assert.equal(h.element('lPalm').attrs['data-pose'], 'open');
  assert.equal(h.element('rPalm').attrs['data-pose'], 'open');
  await h.submit('Think about it');
  h.tick();
  assert.equal(
    h.element('speechBubble').textContent,
    'Here is my next answer.',
  );
  assert.equal(h.requests[1].history.length, 2);
  assert.equal(h.requests[1].history[0].content, 'Show both hands');
  assert(h.element('mixxHolo').classes.has('anim-clasp'));
});
test('provider failure displays real error and preserves draft, not a fake answer', async () => {
  const h = await browserHarness({ answers: [], providerError: true });
  await h.submit('Explain this');
  assert.equal(h.element('speechBubble').textContent, 'Groq unavailable');
  assert.equal(h.element('chatInput').value, 'Explain this');
  assert.equal(h.spoken.length, 0);
  assert.equal(h.element('sendBtn').disabled, false);
});

test('cancel keeps a newer draft and discards late results', async () => {
  const h = await browserHarness({ answers: [{ reply: 'late' }] });
  const request = h.submit('original');
  h.element('chatInput').value = 'new draft';
  h.element('cancelBtn').onclick();
  await request;
  assert.equal(h.element('chatInput').value, 'new draft');
  assert.equal(h.spoken.length, 0);
  assert.equal(h.element('cancelBtn').hidden, true);
  h.element('historyBtn').onclick();
  assert.match(h.element('messages').textContent, /will appear/);
});

test('history renders plain text and clears with the conversation', async () => {
  const h = await browserHarness({
    answers: [{ reply: 'Hi!', expression: 'happy', gesture: 'wave' }],
  });
  await h.submit('<hello>');
  h.element('historyBtn').onclick();
  const list = h.element('messages');
  assert.deepEqual(
    list.children.map((node) => node.textContent),
    ['You', '<hello>', 'Mixx Minutes', 'Hi!'],
  );
  h.element('clearChat').onclick();
  h.element('historyBtn').onclick();
  assert.equal(list.children.length, 0);
  assert.match(list.textContent, /will appear/);
});

test('walking travels across the desk and respects reduced motion', async () => {
  const answers = [
    { reply: 'Here I go!', expression: 'happy', gesture: 'walk' },
  ];
  for (const reducedMotion of [false, true]) {
    const h = await browserHarness({ answers, reducedMotion });
    await h.submit('Take a walk');
    const travel = parseFloat(h.element('experience').style['--travel']);
    if (reducedMotion) assert.equal(travel, 0);
    else assert.ok(travel > 0 && travel <= 930 * 0.19);
  }
});

test('spoken conversation keeps walking, nods on words and ignores canceled speech', async () => {
  const h = await browserHarness({
    answers: [
      { reply: 'Welcome back, friend!', expression: 'happy', gesture: 'float' },
    ],
    voices: [
      { lang: 'en-US', name: 'Basic' },
      { lang: 'en-GB', name: 'Sonia Natural' },
    ],
  });
  await h.submit('Hi again');
  const u = h.spoken[0];
  assert.equal(u.voice.name, 'Sonia Natural');
  assert.equal(u.lang, 'en-GB');
  assert.ok(parseFloat(h.element('experience').style['--travel']) > 0);
  u.onboundary({ name: 'word', charIndex: 14, charLength: 6 });
  h.advance(15);
  const style = h.element('mixxHolo').style;
  assert.ok(parseFloat(style['--nod']) > 2);
  h.element('voiceBtn').events.click();
  u.onboundary({ name: 'word', charIndex: 0, charLength: 7 });
  h.advance(1);
  assert.equal(style['--nod'], '0px');
  assert.equal(h.element('speechBubble').textContent, u.text);
});

test('looks ahead, turns at the edge and faces the user while typing', async () => {
  const h = await browserHarness();
  const body = h.element('mixxHolo').style;
  const scene = h.element('experience').style;
  h.advance(38);
  assert.ok(parseFloat(body['--yaw']) > 15);
  assert.equal(parseFloat(scene['--travel']), 0);
  h.advance(80);
  assert.ok(parseFloat(scene['--travel']) > 0);
  h.advance(170);
  assert.ok(parseFloat(body['--yaw']) < -15);
  h.element('chatInput').events.input();
  h.advance(45);
  assert.ok(Math.abs(parseFloat(body['--yaw'])) < 1);
  const x = scene['--travel'];
  h.advance(25);
  assert.equal(scene['--travel'], x);
});
test('question cues raise both palms during a spoken reply', async () => {
  const h = await browserHarness({
    answers: [{ reply: 'How are you?', gesture: 'float', expression: 'happy' }],
  });
  await h.submit('Hi');
  h.spoken[0].onboundary({ name: 'word', charIndex: 0, charLength: 3 });
  h.advance(23);
  for (const side of ['l', 'r'])
    assert.equal(h.element(side + 'Palm').attrs['data-pose'], 'open');
});

test('walking crosses the legs, lifts each boot and closes the gloves', async () => {
  const h = await browserHarness();
  const body = h.element('mixxHolo');
  const samples = [];
  for (let frame = 0; frame < 84; frame++) {
    h.advance(1);
    samples.push(
      ['left-x', 'right-x', 'left-y', 'right-y'].map((key) =>
        parseFloat(body.style['--' + key]),
      ),
    );
  }
  assert.ok(samples.some(([left, right]) => left - right > 60));
  assert.ok(samples.some(([, , left, right]) => left < right - 12));
  assert.ok(samples.some(([, , left, right]) => right < left - 12));
  assert.equal(h.element('lPalm').attrs['data-pose'], 'fist');
});

test('a supporting foot stays on its mark and typing settles both boots', async () => {
  const h = await browserHarness();
  const body = h.element('mixxHolo').style;
  const x = () => parseFloat(h.element('experience').style['--travel']);
  const scale = parseFloat(h.element('mixxAnchor').style['--character-scale']);
  h.advance(45);
  const start = x();
  const support = () => x() / scale + parseFloat(body['--right-x']);
  const mark = support();
  for (let i = 0; i < 10; i++) {
    h.advance(1);
    assert.ok(Math.abs(support() - mark) < 0.01);
  }
  assert.ok(x() > start);
  const height = parseFloat(body['--left-y']);
  h.element('chatInput').events.input();
  h.advance(1);
  assert.ok(Math.abs(parseFloat(body['--left-y']) - height) < 5);
  h.advance(45);
  for (const side of ['left', 'right'])
    assert.ok(Math.abs(parseFloat(body['--' + side + '-x'])) < 0.01);
});

test('pacing reverses without jumping at desktop and phone widths', async () => {
  for (const width of [350, 930, 1440]) {
    const h = await browserHarness({ width });
    const scene = h.element('experience').style;
    const scale = parseFloat(
      h.element('mixxAnchor').style['--character-scale'],
    );
    let last = 0,
      min = 0,
      max = 0;
    for (let i = 0; i < 860; i++) {
      h.advance(1);
      const x = parseFloat(scene['--travel']);
      assert.ok(Math.abs(x) <= width * 0.19 + 0.01);
      assert.ok(Math.abs(x - last) < 5 * scale, 'no sudden horizontal jumps');
      min = Math.min(min, x);
      max = Math.max(max, x);
      last = x;
    }
    assert.ok(min < -25 && max > 25);
  }
});
