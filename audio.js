const bank = new Map(),
  rate = 44100,
  tau = Math.PI * 2,
  sin = Math.sin,
  exp = Math.exp;
let seed = 327,
  noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 2147483648 - 1;
function make(name, cat, len, f) {
  const buffer = new AudioBuffer({
      length: Math.floor(len * rate),
      sampleRate: rate,
      numberOfChannels: 1,
    }),
    data = buffer.getChannelData(0);
  let slow = 0,
    last = 0,
    peak = 0.01;
  for (let i = 0; i < data.length; i++) {
    let t = i / rate,
      n = noise();
    slow += 0.09 * (n - slow);
    data[i] =
      f(t, n - last, slow, n) * Math.min(1, i / 12, (data.length - i) / 800);
    peak = Math.max(peak, Math.abs(data[i]));
    last = n;
  }
  for (let i = 0; i < data.length; i++) data[i] /= peak;
  bank.set(name, { buffer, cat });
}
function kick(name, hz, d, grit) {
  make(name, "Drums", 0.72, (t, h, l) =>
    Math.tanh(
      grit *
        sin(
          tau *
            (hz * t + 2.9 * (1 - exp(-t * 48)) + 0.55 * (1 - exp(-t * 420))),
        ) *
        exp(-d * t) +
        2 * l * exp(-90 * t),
    ),
  );
}
kick("Sub Kick", 46, 8, 1.65);
make(
  "Iron Snare",
  "Drums",
  0.44,
  (t, h, l, n) =>
    sin(1180 * t + 3 * (1 - exp(-70 * t))) * exp(-23 * t) +
    (n * 0.6 + l * 2) * exp(-11 * t),
);
make("Closed Hat", "Drums", 0.13, (t, h) => h * exp(-43 * t));
make(
  "Open Hat",
  "Drums",
  0.5,
  (t, h) => h * (1 + 0.35 * sin(51000 * t)) * exp(-9 * t),
);
make(
  "Steel Clap",
  "Drums",
  0.42,
  (t, h, l, n) =>
    (l * 3 + n * 0.65) *
    (t < 0.037 ? 0.4 + 0.6 * sin(520 * t) : exp(-15 * (t - 0.037))),
);
function metal(name, hz, len, d) {
  make(
    name,
    "FX",
    len,
    (t, h, l) =>
      [1, 1.41, 2.13, 3.82, 5.73, 7.31, 10.1, 13.7].reduce(
        (a, k, j) =>
          a +
          sin(tau * hz * k * t + (2 + j * 0.4) * sin(t * 17 + j)) *
            exp(-d * t * (1 + j * 0.24)),
        0,
      ) +
      l * 8 * exp(-t * 14),
  );
}
metal("Metal Hit", 318, 1, 4);
function synth(name, f, d, amount, atk, len) {
  make(name, "Synth", len, (t) => {
    let p = tau * t * f,
      m = amount * (0.12 + exp(-t * 12));
    return (
      Math.tanh(
        1.5 * sin(p + m * sin(2 * p)) +
          0.58 * sin(p * 1.009 + m * sin(p * 3)) +
          0.32 * sin(0.5 * p),
      ) *
      Math.min(1, t / atk) *
      exp(-d * t)
    );
  });
}
synth("Acid Bass", 65.406, 7, 3.9, 0.005, 0.68);
synth("Ghost Lead", 523.25, 3, 1.1, 0.04, 1.35);
make(
  "Dark Matter",
  "Synth",
  3.4,
  (t) =>
    [1, 1.003, 1.498, 2.002, 3.005].reduce(
      (a, k, j) => a + sin(821.92 * t * k + sin(t * 3 + j)),
      0,
    ) *
    Math.min(1, t * 3) *
    exp(-t * 0.95),
);
metal("Sheet Thunder", 58, 3.6, 1.05);
kick("Crush Kick", 53, 12, 5);
make(
  "Rim Click",
  "Drums",
  0.22,
  (t) => (sin(t * 3700) + sin(t * 5720)) * exp(-42 * t),
);
make(
  "Low Tom",
  "Drums",
  0.62,
  (t) => sin(t * 570 - 5 * exp(-t * 28)) * exp(-t * 9),
);
synth("Black Pulse", 65.406, 4, 8, 0.008, 1);
synth("Glass Bell", 261.63, 2, 2.3, 0.002, 2.2);
synth("Siren", 261.63, 1, 5, 0.37, 2.4);
make(
  "Wire Scream",
  "FX",
  2,
  (t, h, l) =>
    Math.sin(4900 * t + 22 * sin(87 * t) + 10 * sin(321 * t) + l) *
    Math.min(t * 2, 1) *
    exp(-t * 1.6),
);
make(
  "Static Wash",
  "FX",
  2.6,
  (t, h, l, n) => (l + n * 0.12) * sin(t * 1.21) ** 2,
);
metal("Chain Drop", 697, 0.55, 8);
const impulse = new AudioBuffer({
  length: rate * 2,
  sampleRate: rate,
  numberOfChannels: 2,
});
for (let ch = 0; ch < 2; ch++)
  impulse
    .getChannelData(ch)
    .forEach((_, i, a) => (a[i] = noise() * (1 - i / a.length) ** 4));
let ctx, bus;
function mixer(c) {
  let output = c.createGain(),
    lim = c.createDynamicsCompressor(),
    echo = c.createDelay(2),
    feedback = c.createGain(),
    room = c.createConvolver();
  let master = c.createGain();
  master.gain.value = 0.79;
  output.gain.value = 0.69;
  output.connect(lim).connect(master).connect(c.destination);
  lim.threshold.value = -11;
  lim.ratio.value = 6;
  lim.attack.value = 0.003;
  feedback.gain.value = 0.36;
  echo.connect(feedback).connect(echo);
  echo.connect(output);
  room.buffer = impulse;
  room.connect(output);
  return { c, output, echo, room, strips: new Map() };
}
function ready() {
  if (!ctx) {
    ctx = new AudioContext({ sampleRate: rate });
    bus = mixer(ctx);
  }
  if (ctx.state !== "running") ctx.resume();
}
function strip(m, t) {
  let { c } = m;
  if (!m.strips.has(t)) {
    let input = c.createBiquadFilter(),
      gain = c.createGain(),
      delay = c.createGain(),
      verb = c.createGain(),
      dist = c.createWaveShaper();
    input.Q.value = 0.7;
    input.connect(dist).connect(gain).connect(m.output);
    gain.connect(delay).connect(m.echo);
    gain.connect(verb).connect(m.room);
    m.strips.set(t, { input, gain, delay, verb, dist });
  }
  let s = m.strips.get(t);
  s.input.frequency.value = t.filter;
  s.gain.gain.value = t.volume / 100;
  s.delay.gain.value = t.delay / 100;
  s.verb.gain.value = t.room / 100;
  if (s.drive !== t.drive) {
    s.drive = t.drive;
    s.dist.curve = t.drive
      ? Float32Array.from({ length: 1025 }, (_, i) =>
          Math.tanh((i / 512 - 1) * (1 + t.drive * 0.09)),
        )
      : null;
  }
  return s;
}
function hit(m, t, time, note = 0, vel = 1) {
  let { c } = m,
    src = c.createBufferSource(),
    env = c.createGain();
  src.buffer = bank.get(t.sound).buffer;
  src.playbackRate.value = 2 ** ((note + t.pitch) / 12);
  let duration =
    ((src.buffer.duration / src.playbackRate.value) * t.decay) / 100;
  env.gain.setValueAtTime(vel, time);
  env.gain.linearRampToValueAtTime(vel, time + duration * 0.72);
  env.gain.linearRampToValueAtTime(0, time + duration);
  src.connect(env).connect(strip(m, t).input);
  src.start(time);
  src.stop(time + duration);
  return src;
}
function wav(buffer, start, length) {
  let bytes = new ArrayBuffer(44 + 4 * length),
    v = new DataView(bytes);
  function str(i, s) {
    for (let a of s) v.setUint8(i++, a.charCodeAt(0));
  }
  function u(i, n) {
    v.setUint32(i, n, true);
  }
  str(0, "RIFF");
  u(4, 36 + length * 4);
  str(8, "WAVEfmt ");
  u(16, 16);
  u(20, 131073);
  u(24, rate);
  u(28, rate * 4);
  u(32, 1048580);
  str(36, "data");
  u(40, length * 4);
  for (let ch = 0; ch < 2; ch++) {
    let a = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++)
      v.setInt16(
        44 + 4 * i + 2 * ch,
        32767 * Math.max(-1, Math.min(1, a[start + i])),
        true,
      );
  }
  return new Blob([bytes], { type: "audio/wav" });
}
