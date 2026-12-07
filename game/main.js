// Signal Harbor — a point-and-click lighthouse mystery.
// Pure vanilla JS + SVG scene. No libraries, no network calls.

const $ = (s) => document.querySelector(s);

const state = {
  flags: new Set(),
  has: new Set(),
  muted: false,
};

const dialogue = $('#dialogue');
const speaker = $('#speaker');
const line = $('#line');
const objective = $('#objective');

// ---------- tiny sound synth (WebAudio, no files) ----------
let AC = null;
function beep(freq, dur = 0.08, type = 'sine', gain = 0.04, when = 0) {
  if (state.muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime + when;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(AC.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch { /* audio blocked: fine */ }
}
const sfx = {
  click: () => beep(520, 0.06, 'triangle', 0.05),
  pick: () => { beep(660, 0.09, 'sine', 0.05); beep(880, 0.12, 'sine', 0.05, 0.09); },
  locked: () => beep(140, 0.15, 'square', 0.03),
  open: () => { beep(300, 0.1, 'triangle', 0.05); beep(420, 0.14, 'triangle', 0.05, 0.1); },
  radio: () => { beep(990, 0.05, 'square', 0.02); beep(740, 0.05, 'square', 0.02, 0.07); beep(990, 0.05, 'square', 0.02, 0.14); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.35, 'sine', 0.06, i * 0.16)),
};
window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') state.muted = !state.muted; });

// ---------- typewriter dialogue ----------
let typeTimer = null;
function say(who, text) {
  speaker.textContent = who;
  line.textContent = '';
  dialogue.classList.add('blink');
  clearInterval(typeTimer);
  let i = 0;
  typeTimer = setInterval(() => {
    line.textContent = text.slice(0, ++i);
    if (i >= text.length) { clearInterval(typeTimer); dialogue.classList.remove('blink'); }
  }, 18);
}

function setObjective(text) { objective.textContent = 'OBJECTIVE · ' + text; }

// ---------- inventory ----------
function give(item) {
  state.has.add(item);
  const slot = document.querySelector(`.inv-slot[data-item="${item}"]`);
  if (slot) slot.classList.add('have');
  sfx.pick();
}

// ---------- scene helpers ----------
function pulse(id, on) { const el = $(id); if (el) el.classList.toggle('pulse', on); }

function ending() {
  state.flags.add('won');
  sfx.victory();
  $('#beamGroup').style.opacity = '1';
  $('#lampCore').style.opacity = '1';
  $('#lampCore').setAttribute('fill', '#ffe9a8');
  const end = document.createElement('div');
  end.id = 'ending';
  end.innerHTML = `
    <h1>THE LIGHT RETURNS</h1>
    <p>Out on the black water, the ferry swings its bow. Somewhere a horn answers the beam that sweeps the clouds again — and Marlow tips his hat to the tower, the harbor's last keeper standing watch.</p>
    <p style="margin-top:14px;opacity:.8">Signal Harbor · Chapter One · complete</p>
    <div class="fin">FIN</div>`;
  document.body.appendChild(end);
  requestAnimationFrame(() => requestAnimationFrame(() => end.classList.add('show')));
  setObjective('The harbor is safe. You may keep clicking — the night is yours.');
}

// ---------- hotspot logic ----------
const acts = {
  keeper() {
    if (state.flags.has('won')) return say('MARLOW', 'A keeper\'s work is never finished. But tonight, the tower and I are even.');
    if (!state.flags.has('talked')) {
      state.flags.add('talked');
      say('MARLOW', 'Old Marlow\'s my name. Forty years I\'ve kept this light. Tonight the burner\'s dry, the door\'s locked, and the ferry\'s coming home blind.');
      give('letter');
      say2('MARLOW', 'The supply boat left this crate on the dock — the workshop may hold the rest. Take my letter; it says what the light needs.');
      return;
    }
    if (!state.flags.has('radio')) return say('MARLOW', 'Try the harbor radio first. The coast guard said something about a bulb.');
    say('MARLOW', 'The lamp room waits. Every pocket you fill brings the light closer.');
  },

  radio() {
    if (state.flags.has('radio')) return say('RADIO', '"—repeat: vessels inbound, Signal Harbor light expected dark until repaired—"');
    state.flags.add('radio');
    $('#radioWaves').style.opacity = '1';
    sfx.radio();
    give('bulb');
    say('RADIO', '"—harbor station to ferry: light under repair, hold your course—" Well now. That bulb nearly rolled off the desk into my pocket.');
  },

  crate() {
    if (state.flags.has('crate')) return say('MARLOW', 'Just packing straw left in there.');
    state.flags.add('crate');
    sfx.open();
    give('oil');
    say('MARLOW', 'A can of lamp oil, wrapped in straw. Half the puzzle in one hand.');
  },

  workshop() {
    if (state.flags.has('workshop')) return say('MARLOW', 'The workbench is tidy now. Nothing else hides in the drawers.');
    state.flags.add('workshop');
    sfx.open();
    give('key');
    say('MARLOW', 'The workshop lamp shines on a hook — and on it, the spare brass key to the tower door. The keeper won\'t miss it tonight.');
  },

  door() {
    say('MARLOW', 'My cottage. Warm kettle inside, but no time — the tower matters tonight.');
  },

  boat() {
    say('MARLOW', 'The supply boat that forgot the oil. It\'ll be back at dawn — if there\'s a harbor to come back to.');
  },

  lighthouse() {
    if (state.flags.has('unlocked')) return say('MARLOW', 'The door stands open. The stairs spiral up into the dark.');
    if (state.has.has('key')) {
      state.flags.add('unlocked');
      sfx.open();
      $('#lh-keyhole').setAttribute('fill', '#8a6a4e');
      say('MARLOW', 'The brass key turns like it was cut yesterday. The tower door swings open — the stairs sigh with sea wind.');
      setObjective('Climb to the lamp and light it (click the lamp)');
    } else {
      sfx.locked();
      say('MARLOW', 'Locked tight. There\'ll be a spare key in the keeper\'s workshop — he always says so.');
    }
  },

  lamp() {
    if (state.flags.has('won')) return;
    if (!state.flags.has('unlocked')) { sfx.locked(); return say('MARLOW', 'The lamp room sits dark up there. I need to be inside first — the door below is locked.'); }
    const need = [];
    if (!state.has.has('oil')) need.push('lamp oil');
    if (!state.has.has('bulb')) need.push('a fresh bulb');
    if (need.length) { sfx.locked(); return say('MARLOW', `Not yet. The burner still needs ${need.join(' and ')}.`); }
    ending();
  },
};

// chain a second line after the first finishes
function say2(who, text) {
  const prev = line.textContent;
  const wait = setInterval(() => {
    if (line.textContent === prev || line.textContent.length === 0) { clearInterval(wait); say(who, text); }
  }, 300);
}

// ---------- wire hotspots ----------
document.querySelectorAll('.hotspot').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.click();
    const act = acts[el.dataset.act];
    if (act) act();
  });
});

// initial pulses: radio, crate, workshop glow until used
function refreshPulses() {
  pulse('#hs-radio', !state.flags.has('radio'));
  pulse('#hs-crate', !state.flags.has('crate'));
  pulse('#hs-workshop', !state.flags.has('workshop'));
  pulse('#hs-keeper', !state.flags.has('talked'));
  pulse('#hs-lhdoor', state.flags.has('unlocked') ? false : !state.has.has('key'));
  pulse('#hs-lamp', state.flags.has('unlocked') && !state.flags.has('won') && state.has.has('oil') && state.has.has('bulb'));
}
const origSay = say;
say = function (w, t) { origSay(w, t); refreshPulses(); };
say2 = function (w, t) { refreshPulses(); const prev = line.textContent; const wait = setInterval(() => { if (line.textContent === prev || line.textContent.length === 0) { clearInterval(wait); origSay(w, t); refreshPulses(); } }, 300); };
refreshPulses();

// gentle scene motion: seagulls drift, smoke rises, boat bobs
let t0 = performance.now();
function animate(now) {
  const t = (now - t0) / 1000;
  const smoke = $('#smoke');
  if (smoke) {
    smoke.children[0].setAttribute('cy', 530 + Math.sin(t * 0.8) * 4);
    smoke.children[3].setAttribute('cy', 470 - (t * 8) % 30);
    smoke.style.opacity = String(0.55 - ((t * 0.02) % 0.25));
  }
  const boat = $('#boat');
  if (boat) boat.setAttribute('transform', `translate(0 ${Math.sin(t * 0.9) * 5})`);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
