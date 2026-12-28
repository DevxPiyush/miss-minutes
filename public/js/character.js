import { $, state, holo, reduced, expressions, animations } from './state.js';
let movementTimer;
export { mouthShape, setAnimation, setExpression, inferMood, gestureForMood };
const mouths = {
  happy: [
    'M6 11Q29 21 58 8Q51 24 34 27Q19 27 6 11Z',
    'M10 13Q32 20 54 11Q49 20 35 20Q20 21 10 13Z',
    'M23 24Q34 20 43 24Q34 27 23 24Z',
  ],
  curious: [
    'M23 14Q31 5 40 14Q43 26 32 27Q21 26 23 14Z',
    '',
    'M26 24Q32 20 38 24Q32 28 26 24Z',
  ],
  angry: ['M9 24Q32 6 55 24Q36 18 9 24Z', '', ''],
  confused: ['M15 19Q32 8 49 18Q32 15 15 19Z', '', ''],
  suspicious: [
    'M9 22Q35 24 56 7Q47 26 27 25Q18 25 9 22Z',
    'M17 23Q37 23 51 11Q39 25 17 23Z',
    '',
  ],
  sinister: [
    'M3 9Q32 23 61 8Q48 29 32 29Q16 28 3 9Z',
    'M8 12Q32 21 56 11Q32 26 8 12Z',
    '',
  ],
  bored: ['M17 20Q32 18 47 20Q32 22 17 20Z', '', ''],
  excited: [
    'M3 9Q32 23 61 9Q49 30 32 30Q15 30 3 9Z',
    'M8 12Q32 21 56 12Q32 27 8 12Z',
    'M20 27Q32 21 44 27Q32 30 20 27Z',
  ],
  surprised: [
    'M21 10Q32 1 43 10Q47 27 32 30Q17 27 21 10Z',
    '',
    'M26 26Q32 21 38 26Q32 30 26 26Z',
  ],
  sad: ['M12 24Q32 8 52 24Q32 17 12 24Z', '', ''],
  concerned: ['M14 21Q32 12 50 21Q32 18 14 21Z', '', ''],
  playful: [
    'M8 15Q37 25 56 7Q48 26 32 27Q19 26 8 15Z',
    'M12 17Q35 23 52 11Q37 28 12 17Z',
    '',
  ],
  a: [
    'M12 11Q32 2 52 11Q53 30 32 30Q11 29 12 11Z',
    'M16 11Q32 6 48 11L44 15Q32 12 20 15Z',
    'M20 27Q32 19 44 27Q32 31 20 27Z',
  ],
  o: [
    'M22 8Q32 3 42 8Q51 24 32 30Q13 24 22 8Z',
    '',
    'M25 26Q32 22 39 26Q32 29 25 26Z',
  ],
  e: [
    'M7 12Q32 19 57 11Q46 24 32 24Q18 23 7 12Z',
    'M12 14Q32 19 52 13Q32 22 12 14Z',
    '',
  ],
  m: ['M13 17Q32 20 51 17Q32 22 13 17Z', '', ''],
};
function mouthShape(key) {
  const a = mouths[key] || mouths.happy;
  for (const [i, id] of [
    'mouthOutline',
    'mouthTeeth',
    'mouthTongue',
  ].entries()) {
    $(id).setAttribute('d', a[i] || '');
    $(id).style.display = a[i] ? '' : 'none';
  }
}
function setExpression(e) {
  if (!expressions.includes(e)) e = 'happy';
  expressions.forEach((x) => holo.classList.remove('expr-' + x));
  holo.classList.add('expr-' + e);
  state.expression = e;
  if (['suspicious', 'sinister', 'bored'].includes(e)) {
    for (const id of ['pupilLeft', 'pupilRight'])
      $(id).style.transform = 'translate(4px,-1px)';
  }
  if (!state.speaking) mouthShape(e);
}
function setAnimation(a, ms = 0) {
  if (!animations.includes(a)) a = 'float';
  clearTimeout(movementTimer);
  animations.forEach((x) => holo.classList.remove('anim-' + x));
  holo.classList.add('anim-' + a);
  state.animation = a;
  if (state.busy) desk.attention = 0;
  if (a === 'walk') desk.pause = 0;
  if (ms) movementTimer = setTimeout(() => setAnimation('float'), ms);
}
// Travel in character-local pixels. A planted boot moves back at the
// same speed as the body moves forward, with the other foot in the air.
const stepLength = 52;
const desk = {
  scale: 1,
  limit: 0,
  x: 0,
  direction: 1,
  pause: 700,
  phase: 1.5 * Math.PI,
  moving: false,
  speed: 0,
  beat: 0,
  hand: 1,
  sinceBeat: 1000,
  yaw: 0,
  gaze: 0,
  attention: 0,
  cue: 'present',
  duration: 600,
  weight: 0,
};
const poses = {
  present: [92, 120, 120, 138, 119, 113, 16],
  offer: [94, 123, 124, 152, 125, 124, 26],
  question: [96, 124, 120, 130, 116, 99, 20],
  celebrate: [98, 120, 122, 98, 111, 71, -8],
  heart: [96, 132, 86, 166, 60, 145, -18],
  listen: [86, 134, 102, 165, 67, 163, -10],
};
$('chatInput').addEventListener('input', () => {
  desk.attention = 2400;
});
export function accentWord(word) {
  if (reduced.matches) return;
  let cue = 'present';
  if (/\?$/.test(word) || /^(what|why|how|which|where)\b/i.test(word))
    cue = 'question';
  else if (
    /^(wow|yay|amazing|awesome|congrats|congratulations|hooray|fantastic)\b/i.test(
      word,
    )
  )
    cue = 'celebrate';
  else if (/^(sorry|understand|feel|care|love|here|worry)\b/i.test(word))
    cue = 'heart';
  else if (
    /^(first|next|then|finally|try|imagine|example|look|consider)\b/i.test(word)
  )
    cue = 'offer';
  if (desk.sinceBeat < (cue === 'present' ? 850 : 480)) return;
  if (cue === 'present' && word.length < 5 && desk.sinceBeat < 1400) return;
  desk.cue = cue;
  desk.duration = cue === 'heart' ? 1050 : cue === 'present' ? 560 : 800;
  desk.sinceBeat = 0;
  desk.hand *= -1;
}
function updateExpressionMotion(dt) {
  desk.sinceBeat += dt;
  const progress = Math.min(1, desk.sinceBeat / desk.duration);
  desk.beat =
    (state.speaking || state.writing) && !reduced.matches
      ? Math.sin(progress * Math.PI) ** 2
      : 0;
  const sway = desk.weight * Math.sin(desk.phase) * 1.8;
  holo.style.setProperty('--tilt', sway + desk.beat * desk.hand * 3 + 'deg');
  holo.style.setProperty('--nod', desk.beat * 3 + 'px');
}
function stepOnDesk(dt) {
  const requested = state.animation === 'walk';
  desk.attention = Math.max(0, desk.attention - dt);
  const listening = desk.attention > 0 || state.busy;
  const gentle = ['sad', 'concerned', 'bored'].includes(state.expression);
  const talking = state.speaking || state.writing;
  const enabled =
    !reduced.matches &&
    !listening &&
    (requested || state.animation === 'float');
  desk.pause = Math.max(0, desk.pause - dt);
  // Eyes turn first. Begin moving only after the body has started to pivot.
  const looking = enabled && desk.pause < 390 && desk.limit > 0;
  const heading = looking ? desk.direction : 0;
  const focus = talking && !requested ? 0.38 : 1;
  desk.gaze += (heading * focus - desk.gaze) * (1 - Math.exp(-dt / 68));
  desk.yaw += (desk.gaze - desk.yaw) * (1 - Math.exp(-dt / 170));
  if (reduced.matches) desk.yaw = desk.gaze = 0;
  const pace = requested ? 0.133 : gentle ? 0.066 : talking ? 0.078 : 0.107;
  const remaining = Math.max(0, desk.limit - desk.direction * desk.x);
  const moving = looking && !desk.pause && desk.direction * desk.yaw > 0.18;
  const cadence =
    1 + 0.075 * Math.cos(desk.phase * 2) + 0.04 * Math.sin(desk.phase);
  const targetSpeed = pace * cadence * Math.min(1, Math.sqrt(remaining / 15));
  desk.speed = moving
    ? desk.speed + (targetSpeed - desk.speed) * (1 - Math.exp(-dt / 145))
    : 0;
  desk.moving = moving;
  if (moving) {
    const delta = Math.min(dt * desk.speed, remaining);
    desk.x += desk.direction * delta;
    desk.phase += (delta * Math.PI) / stepLength;
    if (remaining - delta < 0.02) {
      desk.direction *= -1;
      desk.pause = requested ? 530 : talking ? 1250 : 1900;
      desk.phase = (desk.direction > 0 ? 1.5 : 0.5) * Math.PI;
      desk.weight = 0;
      desk.speed = 0;
    }
  }
  const weightTarget = moving
    ? Math.min(1, desk.speed / 0.032, remaining / 9)
    : 0;
  desk.weight += (weightTarget - desk.weight) * (1 - Math.exp(-dt / 90));
  if (reduced.matches) desk.weight = 0;
  const weight = desk.weight;
  const profile =
    moving && !talking ? (desk.direction > 0 ? 'right' : 'left') : 'front';
  if (holo.getAttribute('data-profile') !== profile)
    holo.setAttribute('data-profile', profile);
  const swing = Math.sin(desk.phase);
  const bob = weight * (1.6 - 7 * swing * swing);
  const turn = desk.yaw;
  const css = holo.style;
  css.setProperty('--yaw', 37 * turn + 'deg');
  css.setProperty('--rim', -14 * turn + 'px');
  css.setProperty('--look', 9 * turn + 'px');
  css.setProperty('--gaze', 4.5 * desk.gaze + 'px');
  css.setProperty('--lean', turn * 5 + weight * 2 * swing + 'px');
  // Each foot travels backwards at ground speed during stance. Its return
  // follows a smooth arc from toe-off through knee lift to heel strike.
  for (const side of [-1, 1]) {
    const foot = side < 0 ? 'left' : 'right';
    const cycle = (desk.phase / Math.PI + (side > 0 ? 1 : 0)) % 2;
    const passing = cycle > 1;
    const u = passing ? cycle - 1 : cycle;
    const arc = passing ? Math.sin(Math.PI * u) : 0;
    const forward = passing ? u * u * (3 - 2 * u) - 0.5 : 0.5 - u;
    const roll = passing
      ? 0.46 * Math.cos(Math.PI * u)
      : 0.46 * (Math.pow(u, 6) - Math.pow(1 - u, 6));
    const dir = desk.direction;
    const hip = 124 + side * (16 - 11 * weight);
    const ankle =
      124 + side * 16 * (1 - weight) + dir * weight * stepLength * forward;
    const lift = weight * (17 * arc + 4 * Math.abs(roll));
    const y = 220 - bob - lift;
    const bend = weight * dir * (arc * 19 - 6);
    const knee = (hip + ankle) / 2 + bend;
    $(foot + 'Shin').setAttribute(
      'd',
      'M' +
        hip +
        ' 173 Q' +
        knee +
        ' ' +
        (199 - lift * 0.6) +
        ' ' +
        ankle +
        ' ' +
        y,
    );
    css.setProperty('--' + foot + '-x', ankle - 124 - side * 16 + 'px');
    css.setProperty('--' + foot + '-y', -bob - lift + 'px');
    css.setProperty('--' + foot + '-roll', weight * dir * roll + 'rad');
    css.setProperty('--' + foot + '-toe', side * turn < -0.15 ? '-1' : '1');
  }
  const style = $('experience').style;
  style.setProperty('--travel', desk.x * desk.scale + 'px');
  style.setProperty('--speech-shift', desk.x * desk.scale * 0.45 + 'px');
  holo.style.setProperty('--bob', bob + 'px');
}

/* Curved rubber-hose rig: two cubic paths, with wrist and hand attached to the tangent.
       Interpolation avoids broken elbow seams and pose jumps. */
(() => {
  const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
  const limbs = ['l', 'r'].map((id) => ({
    id,
    paths: [
      'Outer',
      'Inner',
      'Highlight',
      'Reflection',
      'FrontOuter',
      'FrontInner',
      'FrontHighlight',
      'FrontReflection',
    ].map((s) => $(id + 'Arm' + s)),
    hand: $(id + 'Hand'),
    palm: $(id + 'Palm'),
    pose:
      id === 'r'
        ? [99, 121, 112, 121, 120, 84, 0]
        : [102, 123, 114, 160, 85, 155, 0],
  }));
  function target(side, t) {
    const right = side === 'r',
      a = desk.moving ? 'walk' : state.animation,
      e = state.expression;
    const phase = right ? 0 : Math.PI;
    if (desk.attention > 0 || state.busy) return poses.listen.slice();
    if (a === 'clasp')
      return right
        ? [82, 141, 45, 154, 21, 150, 0]
        : [84, 148, 44, 154, 21, 150, 0];
    if (a === 'hands')
      return [
        98,
        128,
        117,
        123,
        122 + 1.1 * Math.sin(t * 2 + phase),
        80 + 1.5 * Math.cos(t * 2 + phase),
        2 * Math.sin(t * 2 + phase),
      ];
    if (a === 'wave' && right)
      return [
        97,
        137,
        117,
        121,
        121 + 4 * Math.sin(t * 8),
        81 + 2 * Math.cos(t * 8),
        13 * Math.sin(t * 8),
      ];
    if (a === 'wave') return [104, 117, 111, 164, 85, 154, -3];
    if (a === 'dance') {
      const z = Math.sin(t * 7 + phase);
      return [94, 105 + z * 10, 114, 111 + z * 28, 119, 98 + z * 30, z * 9];
    }
    if (a === 'walk') {
      // The forward glove rises while the trailing arm sweeps backwards.
      const z = Math.cos(desk.phase + 0.35) * desk.direction;
      const lead = (right ? 1 : -1) * desk.direction;
      const reach = Math.max(0, z);
      const across = Math.max(0, -z) * desk.weight;
      if (lead < 0 && across > 0 && !state.speaking && !state.writing) {
        return [
          94,
          121 + across * 33,
          106 - across * 46,
          151 + across * 38,
          92 - across * 83,
          162 - across * 14,
          16 * across,
        ];
      }
      const w = desk.weight;
      return [
        94,
        121 - w * reach * 18,
        106 + w * z * 16,
        151 - w * reach * (32 - lead * 16),
        92 + w * z * 36,
        162 - w * reach * (57 + lead * 15),
        -lead * reach * 12,
      ];
    }
    if (e === 'angry' || e === 'sinister')
      return [98, 116, 124, 147, 79, 148, -9];
    if (e === 'sad' || e === 'concerned') return [83, 128, 91, 150, 94, 163, 1];
    if (e === 'surprised') return [96, 105, 114, 114, 122, 98, 8];
    if (e === 'confused') return [95, 113, 103, 128, 118, 112, 8];
    if (state.speaking || state.writing) return [90, 124, 105, 152, 95, 155, 0];
    const z = Math.sin(t * 2 + phase);
    return right
      ? [99, 125, 115, 124, 120 + z * 1.5, 89 + z * 2, z * 3]
      : [103, 120, 113, 162, 85 + z, 155 + z * 2, z * 3];
  }
  let last = performance.now();
  function draw(now) {
    const t = prefersStill.matches ? 0 : now / 1000;
    const dt = Math.max(0, Math.min(70, now - last));
    last = now;
    stepOnDesk(dt);
    updateExpressionMotion(dt);
    for (const l of limbs) {
      const conversational =
        state.animation === 'float' || state.animation === 'walk';
      const emphasis =
        conversational &&
        !desk.attention &&
        (['question', 'celebrate'].includes(desk.cue) ||
          l.id === (desk.hand > 0 ? 'r' : 'l'))
          ? desk.beat
          : 0;
      const dest = target(l.id, t),
        f = prefersStill.matches ? 1 : 1 - Math.exp(-dt / 85);
      if (emphasis) {
        const gesture = poses[desk.cue];
        dest.forEach((v, i) => {
          dest[i] += (gesture[i] - v) * emphasis;
        });
      }
      l.pose = l.pose.map((v, i) => v + (dest[i] - v) * f);
      const [x1, y1, x2, y2, x, y, roll] = l.pose;
      // Start inside the projected rim, including the narrower side view.
      const near = (l.id === 'l') === (desk.direction > 0);
      const shoulder = 73 - (near ? 13 : 29) * Math.abs(desk.yaw);
      const d =
        'M' +
        shoulder.toFixed(2) +
        ' 108 C' +
        [x1 - 10 * Math.abs(desk.yaw), y1, x2, y2, x, y]
          .map((v) => v.toFixed(2))
          .join(' ');
      l.paths.forEach((p) => p.setAttribute('d', d));
      const angle = (Math.atan2(y - y2, x - x2) * 180) / Math.PI - 90;
      l.hand.setAttribute(
        'transform',
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(.91)`,
      );
      const open =
        (emphasis > 0.25 && desk.cue !== 'heart') ||
        ['dance', 'hands'].includes(state.animation) ||
        state.expression === 'surprised' ||
        (l.id === 'r' && state.animation === 'wave') ||
        state.expression === 'confused' ||
        (l.id === 'r' &&
          !desk.moving &&
          !desk.attention &&
          !state.busy &&
          !state.speaking &&
          !state.writing &&
          state.animation === 'float' &&
          !['angry', 'sinister', 'bored', 'sad', 'concerned'].includes(
            state.expression,
          ));
      const handPose = open ? 'open' : desk.moving ? 'fist' : 'rest';
      if (l.palm.getAttribute('data-pose') !== handPose)
        l.palm.setAttribute('data-pose', handPose);
      l.palm.setAttribute(
        'transform',
        `translate(0 3) rotate(${roll.toFixed(2)}) translate(0 -3)`,
      );
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();

function scaleCharacter() {
  const space = $('projectionSpace');
  let h = space.clientHeight,
    w = space.clientWidth;
  let scale = Math.max(0.48, Math.min(2.8, (h - 42) / 270, (w - 16) / 362));
  desk.scale = scale;
  desk.limit = Math.max(0, Math.min((w * 0.19) / scale, w / (2 * scale) - 144));
  desk.x = Math.max(-desk.limit, Math.min(desk.limit, desk.x));
  const scene = $('experience').style;
  scene.setProperty('--travel', desk.x * scale + 'px');
  scene.setProperty('--scene-height', Math.max(630, h + 380) + 'px');
  // Keep the bubble close when the character is constrained by screen width.
  $('experience').style.setProperty(
    '--stage-gap',
    Math.max(0, h + 9 - scale * 270) + 'px',
  );
  $('mixxAnchor').style.setProperty('--character-scale', scale.toFixed(3));
}
new ResizeObserver(scaleCharacter).observe($('projectionSpace'));
scaleCharacter();
for (let i = 0; i < 44; i++) {
  const m = document.createElement('i');
  m.className = 'mote';
  m.style.left = 12 + Math.random() * 76 + '%';
  m.style.top = 8 + Math.random() * 85 + '%';
  m.style.setProperty('--s', 1 + Math.random() * 2.3 + 'px');
  m.style.setProperty('--d', 4 + Math.random() * 8 + 's');
  m.style.setProperty('--delay', -Math.random() * 10 + 's');
  m.style.setProperty('--x', -20 + Math.random() * 40 + 'px');
  $('particles').append(m);
}
function blink() {
  if (reduced.matches) return;
  for (const id of ['eyeLeft', 'eyeRight']) $(id).classList.add('blink');
  setTimeout(
    () =>
      ['eyeLeft', 'eyeRight'].forEach((id) => $(id).classList.remove('blink')),
    120,
  );
}
function blinkLoop() {
  setTimeout(
    () => {
      blink();
      blinkLoop();
    },
    2600 + Math.random() * 3300,
  );
}
blinkLoop();
document.addEventListener(
  'pointermove',
  (e) => {
    if (reduced.matches || Math.abs(desk.yaw) > 0.25) return;
    const r = $('mixxAnchor').getBoundingClientRect(),
      dx = e.clientX - (r.left + r.width / 2),
      dy = e.clientY - (r.top + r.height * 0.34);
    const d = Math.min(5, Math.hypot(dx, dy) / 70),
      a = Math.atan2(dy, dx);
    for (const id of ['pupilLeft', 'pupilRight'])
      $(id).style.transform =
        'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px)';
  },
  { passive: true },
);

function inferMood(raw) {
  const t = raw.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(),
    has = (r) => r.test(t);
  if (
    has(
      /(?:\b(?:show|act|look|be|pretend to be|make yourself)\b.{0,16}\b(?:angry|mad|furious)\b)/,
    )
  )
    return 'angry';
  if (has(/\b(sinister|evil|creepy|mysterious)\b/)) return 'sinister';
  if (
    has(
      /\b(?:lost someone|passed away|grief|heartbroken|lonely|depressed|sad|unhappy|upset|disappointed|failed|rejected|terrible day|bad day|not happy|not feeling good|feeling low|not doing well)\b/,
    )
  )
    return 'sad';
  if (
    has(
      /\b(?:worried|stressed|anxious|nervous|scared|afraid|overwhelmed|panic|frustrated|angry|furious|annoyed|pressure|need help)\b/,
    )
  )
    return 'concerned';
  if (
    has(
      /\b(?:don't understand|do not understand|can't understand|cannot understand|confused|doesn't make sense|no idea|what do you mean|i'm lost|not sure)\b/,
    )
  )
    return 'confused';
  if (
    has(
      /\b(?:liar|lying|suspicious|doubt it|are you sure|really true|don't believe|do not believe|sounds fake)\b/,
    )
  )
    return 'suspicious';
  if (
    has(
      /\b(?:got selected|got accepted|got admitted|got a job|got promoted|passed my|aced my|cracked the|won|achieved|great news|good news|finally did it|excited|celebrate|congratulations|got 99|got 100|dream came true)\b/,
    ) ||
    has(/\b(?:9[5-9](?:\.\d+)?|100)\s*(?:%ile|percentile)\b/)
  )
    return 'excited';
  if (
    has(
      /\b(?:wow|what a surprise|surprised|shocked|unbelievable|no way|didn't expect|can't believe|unexpected|seriously\?)\b/,
    ) ||
    has(/😲|🤯/)
  )
    return 'surprised';
  if (
    has(
      /\b(?:haha|hehe|lol|lmao|funny|joke|hilarious|tease|silly|playful)\b/,
    ) ||
    has(/😂|🤣/)
  )
    return 'playful';
  if (has(/\b(?:tired|sleepy|bored|exhausted)\b/)) return 'bored';
  if (
    has(
      /\b(?:happy|love|great|amazing|awesome|nice|thank|thanks|wonderful|good|fantastic|beautiful|proud)\b/,
    ) ||
    has(/😊|❤️|🥰/)
  )
    return 'happy';
  return 'curious';
}

function gestureForMood(e) {
  if (e === 'excited') setAnimation('dance', 3800);
  else if (e === 'surprised') setAnimation('hands', 2200);
  else if (e === 'playful') setAnimation('wave', 2400);
  else if (['suspicious', 'sinister', 'concerned', 'curious'].includes(e))
    setAnimation('clasp', 5300);
  else setAnimation('float');
}
