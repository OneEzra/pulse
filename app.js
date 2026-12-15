const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  icon = (n) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24">' + icons[n] + "</svg>",
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
all("i").forEach((i) => (i.outerHTML = icon(i.textContent)));
const colors = [
  "#c0f65c",
  "#c0f65c",
  "#56dfc0",
  "#56dfc0",
  "#b29aff",
  "#b29aff",
  "#ff9168",
  "#ff9168",
  "#72bfff",
  "#72bfff",
  "#fa8bbc",
  "#fa8bbc",
  "#fed56f",
  "#fed56f",
  "#bdd1ef",
  "#bdd1ef",
];
const keys = "asdfghjklzxcvbnm",
  letters = "ABCD",
  blank = () => Array(32).fill(null);
function track(sound, volume = 65, delay = 0, room = 0) {
  return {
    sound,
    volume,
    delay,
    room,
    pitch: 0,
    drive: 0,
    decay: 100,
    filter: 18000,
    mute: false,
    solo: false,
    seq: Array.from(letters, blank),
  };
}
function initial() {
  let tracks = [
    track("Sub Kick", 90),
    track("Iron Snare", 68, 3, 16),
    track("Closed Hat", 44),
    track("Open Hat", 40, 4, 9),
    track("Acid Bass", 51, 7),
    track("Ghost Lead", 32, 38, 36),
    track("Metal Hit", 39, 23, 25),
    track("Sheet Thunder", 44, 14, 29),
  ];
  [
    [1, 5, 9, 13],
    [5, 13],
    [1, 3, 4, 7, 9, 11, 12, 15],
    [3, 7, 11, 15],
    [1, 3, 6, 7, 9, 11, 14, 15],
    [3, 8, 11, 15],
    [4, 10, 16],
    [1],
  ].forEach((row, i) =>
    row.forEach(
      (n, j) =>
        (tracks[i].seq[0][n - 1] = {
          n:
            i === 4
              ? [0, 0, 12, 0, -4, -4, 3, 7][j]
              : i === 5
                ? [7, 3, 10, 7][j]
                : 0,
          v: i === 2 && j % 2 === 0 ? 58 : 90,
        }),
    ),
  );
  return {
    name: "Cold Signal",
    tracks,
    bpm: 122,
    swing: 0,
    p: 0,
    lens: [16, 16, 16, 16],
  };
}
let state = initial(),
  sel = 0,
  tab = 0,
  filter = "All",
  favorites = [],
  fav = false,
  historyBack = [],
  forward = [],
  uploads = {},
  db,
  toastTimer;
const current = () => state.tracks[sel],
  lengthNow = () => state.lens[state.p];
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").className = "on";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").className = ""), 2500);
}
function save() {
  $("#undo").disabled = !historyBack.length;
  $("#redo").disabled = !forward.length;
  if (db)
    try {
      localStorage.setItem(
        "pulse-session",
        JSON.stringify({ state, favorites }),
      );
    } catch {
      toast("Storage full · Save a project copy");
    }
}
function mark() {
  historyBack.push(JSON.stringify(state));
  if (historyBack.length > 80) historyBack.shift();
  forward = [];
}
function undo(a, b) {
  if (!a.length) return;
  b.push(JSON.stringify(state));
  state = JSON.parse(a.pop());
  sel = Math.min(sel, state.tracks.length - 1);
  resetBus();
  draw();
}
function change(fn) {
  mark();
  fn();
  draw();
}
function modal(title, html) {
  $("#dialog").innerHTML =
    "<h2>" +
    esc(title) +
    '<button id="close">' +
    icon("X") +
    "</button></h2>" +
    html;
  $("#close").onclick = closeModal;
  $("dialog").showModal();
}
function closeModal() {
  $("dialog").close();
}
$("dialog").onclick = (e) => {
  if (e.target === $("dialog")) closeModal();
};
function choices(title, items) {
  modal(
    title,
    items
      .map(
        ([i, s]) => '<button class="choice">' + icon(i) + esc(s) + "</button>",
      )
      .join(""),
  );
  all(".choice").forEach(
    (b, i) =>
      (b.onclick = () => {
        closeModal();
        items[i][2]();
      }),
  );
}
let playing = false,
  recording = false,
  pos = 0,
  next = 0,
  timer,
  queue = [],
  lit = -1,
  preview;
function resetBus() {
  if (bus) {
    bus.echo.disconnect();
    bus.output.disconnect();
    bus = mixer(ctx);
  }
}
function audible(t) {
  return !t.mute && (!state.tracks.some((a) => a.solo) || t.solo);
}
function step(m, k, time) {
  m.echo.delayTime.value = 45 / state.bpm;
  for (let t of state.tracks) {
    let event = t.seq[state.p][k];
    if (event && audible(t)) hit(m, t, time, event.n, event.v / 100);
  }
}
function interval(i) {
  return (15 / state.bpm) * (1 + ((i % 2 ? -1 : 1) * state.swing) / 100);
}
// Schedule a short window on the audio clock. The visual playhead follows it.
function tick() {
  if (next < ctx.currentTime - 0.15) next = ctx.currentTime;
  while (next < ctx.currentTime + 0.09) {
    pos %= lengthNow();
    step(bus, pos, next);
    queue.push([pos, next]);
    next += interval(pos);
    pos = (pos + 1) % lengthNow();
  }
  while (queue.length && queue[0][1] <= ctx.currentTime) lit = queue.shift()[0];
  highlight();
}
function highlight() {
  if ($("#grid").dataset.lit === String(lit)) return;
  $("#grid").dataset.lit = lit;
  all(".playing").forEach((b) => b.classList.remove("playing"));
  all('[data-step="' + lit + '"]').forEach((b) => b.classList.add("playing"));
}
function run(on) {
  ready();
  playing = on;
  clearInterval(timer);
  queue = [];
  if (on) {
    next = ctx.currentTime + 0.015;
    tick();
    timer = setInterval(tick, 22);
  } else {
    recording = false;
    resetBus();
    lit = -1;
    highlight();
  }
  $("#play").innerHTML = icon(on ? "Pause" : "Play");
  $("#record").classList.toggle("armed", recording);
}
$("#play").onclick = () => run(!playing);
$("#stop").onclick = () => {
  run(false);
  pos = 0;
};
$("#record").onclick = () => {
  recording = !recording;
  if (recording && !playing) run(true);
  $("#record").classList.toggle("armed", recording);
  toast(recording ? "Recording · Play pads or keys" : "Recording off");
};
function trigger(i, n = 0, v = 90, write = true) {
  ready();
  let t = state.tracks[i];
  bus.echo.delayTime.value = 45 / state.bpm;
  hit(bus, t, ctx.currentTime, n, v / 100);
  if (recording && write) {
    let k =
      queue.length && queue[0][1] - ctx.currentTime < 7.5 / state.bpm
        ? queue[0][0]
        : Math.max(0, lit);
    mark();
    t.seq[state.p][k] = { n, v };
    grid();
    save();
  }
  let pad = $("#pad" + i);
  if (pad) pad.animate([{ filter: "brightness(2)" }, { filter: "none" }], 220);
}
function wave(canvas, sound, color, mini = false) {
  const a = bank.get(sound).buffer.getChannelData(0),
    c = canvas.getContext("2d"),
    w = (canvas.width = mini ? 144 : 960),
    h = (canvas.height = mini ? 50 : 230);
  c.fillStyle = color;
  for (let x = 0; x < w; x += mini ? 5 : 3) {
    let peak = 0,
      from = Math.floor((a.length * x) / w),
      to = Math.ceil((a.length * (x + (mini ? 5 : 3))) / w);
    for (let j = from; j < Math.min(a.length, to); j += mini ? 9 : 2)
      peak = Math.max(peak, Math.abs(a[j]));
    let y = Math.max(1, peak * h * 0.47);
    c.fillRect(x, h / 2 - y, mini ? 3 : 2, 2 * y);
  }
}
function library() {
  $("#filters").innerHTML = ["All", "Drums", "Synth", "FX", "Mine"]
    .map(
      (f) =>
        '<button class="' +
        (filter === f ? "active" : "") +
        '">' +
        f +
        "</button>",
    )
    .join("");
  all("#filters button").forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.textContent;
        library();
      }),
  );
  let list = [...bank].filter(
    ([s, a]) =>
      (filter === "All" || filter === a.cat) &&
      (!fav || favorites.includes(s)) &&
      s.toLowerCase().includes($("#query").value.toLowerCase()),
  );
  $("#count").textContent = list.length + " SOUNDS";
  $("#fav").classList.toggle("liked", fav);
  $("#library").innerHTML =
    list
      .map(
        ([s]) =>
          '<div class="sample"><button class="listen" title="Preview sound">' +
          icon("Play") +
          "<span>" +
          esc(s) +
          '</span><canvas></canvas></button><button class="star ' +
          (favorites.includes(s) ? "liked" : "") +
          '" title="Favorite">' +
          icon("Star") +
          '</button><button class="load" title="Load onto selected track">' +
          icon("Plus") +
          "</button></div>",
      )
      .join("") || "<p>No sounds found</p>";
  all(".sample").forEach((row, i) => {
    let s = list[i][0],
      b = row.children[0];
    wave(b.lastChild, s, "#95999f", true);
    b.onclick = () => {
      ready();
      let same = preview && row.classList.contains("preview");
      if (preview) preview.stop();
      all(".preview").forEach((r) => r.classList.remove("preview"));
      if (same) {
        preview = null;
        return;
      }
      row.classList.add("preview");
      let t = track(s);
      let source = (preview = hit(bus, t, ctx.currentTime));
      let owner = bus;
      source.onended = () => {
        owner.strips.delete(t);
        if (preview === source) {
          row.classList.remove("preview");
          preview = null;
        }
      };
    };
    row.children[1].onclick = () => {
      favorites = favorites.includes(s)
        ? favorites.filter((v) => v !== s)
        : [...favorites, s];
      library();
      save();
    };
    row.children[2].onclick = () => {
      change(() => (current().sound = s));
      toast(s + " loaded on track " + (sel + 1));
      trigger(sel, 0, 90, false);
    };
  });
}
$("#query").oninput = library;
$("#fav").onclick = () => {
  fav = !fav;
  library();
};
function noteName(n) {
  return (
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][
      (n + 120) % 12
    ] +
    (4 + Math.floor(n / 12))
  );
}
function cell(b, e) {
  b.classList.toggle("on", !!e);
  b.style.setProperty("--vel", e?.v / 100);
  b.textContent = e?.n ? noteName(e.n) : "";
}
let paint = null;
window.addEventListener("pointerup", () => (paint = null));
window.addEventListener("pointercancel", () => (paint = null));
// A pattern shares its instrument and mix settings with the other patterns.
function grid() {
  let count = lengthNow(),
    g = $("#grid"),
    nums = Array.from({ length: count }, (_, i) => i);
  g.style.setProperty("--cols", Math.min(count, 16));
  g.innerHTML =
    '<div class="row ruler"><div>TRACKS</div>' +
    nums
      .map((k) => '<button data-step="' + k + '">' + (k + 1) + "</button>")
      .join("") +
    "</div>" +
    state.tracks
      .map(
        (t, i) =>
          '<div class="row lane ' +
          (sel === i ? "selected" : "") +
          '" style="--color:' +
          colors[i] +
          '"><div class="label"><button class="track"><b>' +
          String(i + 1).padStart(2, "0") +
          "</b><span>" +
          esc(t.sound) +
          '</span></button><button title="Mute" class="mute ' +
          (t.mute ? "enabled" : "") +
          '">M</button><button title="Solo" class="solo ' +
          (t.solo ? "enabled" : "") +
          '">S</button></div>' +
          nums
            .map(
              (k) =>
                '<button class="step" data-step="' +
                k +
                '" aria-label="' +
                esc(t.sound) +
                " step " +
                (k + 1) +
                '"></button>',
            )
            .join("") +
          "</div>",
      )
      .join("");
  g.style.width = count === 32 ? "calc(200% - 180px)" : "";
  all(".ruler button").forEach(
    (b, k) =>
      (b.onclick = () => {
        pos = k;
        lit = k;
        highlight();
      }),
  );
  all(".lane").forEach((r, i) => {
    let t = state.tracks[i];
    r.classList.toggle("dim", !audible(t));
    r.querySelector(".track").onclick = () => {
      sel = i;
      trigger(i);
      grid();
      editor();
    };
    for (let key of ["mute", "solo"])
      r.querySelector("." + key).onclick = () => {
        change(() => (t[key] = !t[key]));
        resetBus();
      };
    r.querySelectorAll(".step").forEach((b, k) => {
      let row = t.seq[state.p];
      cell(b, row[k]);
      function set() {
        row[k] = paint ? { n: 0, v: 90 } : null;
        cell(b, row[k]);
        save();
      }
      b.onpointerdown = (e) => {
        if (e.button !== 0 || e.ctrlKey || e.pointerType === "touch") return;
        mark();
        paint = !row[k];
        set();
        if (!playing && paint) trigger(i);
      };
      b.onpointerenter = () => {
        if (paint !== null) set();
      };
      b.onclick = (e) => {
        if (e.detail === 0 || e.pointerType === "touch") {
          mark();
          paint = !row[k];
          set();
          if (!playing && paint) trigger(i);
          paint = null;
        }
      };
      b.oncontextmenu = (e) => {
        e.preventDefault();
        noteDialog(i, k);
      };
    });
  });
  g.dataset.lit = "";
  highlight();
}
function noteDialog(i, k) {
  let row = state.tracks[i].seq[state.p],
    { n, v } = row[k] || { n: 0, v: 90 };
  modal(
    "Step " + (k + 1) + " · " + state.tracks[i].sound,
    '<p>Pitch relative to the original sound (C4)</p><label>Note <select id="note">' +
      Array.from(
        { length: 49 },
        (_, j) =>
          '<option value="' +
          (j - 24) +
          '" ' +
          (j - 24 === n ? "selected" : "") +
          ">" +
          noteName(j - 24) +
          "</option>",
      ).join("") +
      '</select></label><label>Velocity <input type="range" min="1" max="100" value="' +
      v +
      '"></label><button class="primary">Apply step</button>',
  );
  $("#note").onchange = (e) => {
    n = +e.target.value;
    trigger(i, n, v, false);
  };
  $("dialog input").oninput = (e) => (v = +e.target.value);
  $("dialog input").onchange = () => trigger(i, n, v, false);
  $(".primary").onclick = () => {
    change(() => (row[k] = { n, v }));
    closeModal();
  };
}
const params = [
  ["volume", 0, 100, "%"],
  ["pitch", -24, 24, " st"],
  ["decay", 2, 100, "%"],
  ["filter", 100, 20000, " Hz"],
  ["drive", 0, 100, "%"],
  ["delay", 0, 100, "%"],
  ["room", 0, 100, "%"],
];
const pianoKeys = "awsedftgyhujk";
function editor() {
  let t = current(),
    panel = $("#panel");
  $("#tabs").innerHTML = ["Sampler", "Pads", "Keys"]
    .map(
      (s, i) =>
        '<button class="' +
        (tab === i ? "chosen" : "") +
        '">' +
        icon(["AudioLines", "Grid2X2", "Piano"][i]) +
        s +
        "</button>",
    )
    .join("");
  all("#tabs button").forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i;
        editor();
      }),
  );
  panel.style.setProperty("--color", colors[sel]);
  panel.className = ["sampler", "pads", "keys"][tab];
  if (tab === 1) {
    panel.innerHTML = state.tracks
      .map(
        (t, i) =>
          '<button style="--color:' +
          colors[i] +
          '" id="pad' +
          i +
          '"><small>' +
          keys[i].toUpperCase() +
          "</small>" +
          esc(t.sound) +
          "</button>",
      )
      .join("");
    all(".pads button").forEach((b, i) => (b.onpointerdown = () => trigger(i)));
    return;
  }
  let audio = bank.get(t.sound).buffer;
  panel.innerHTML =
    '<div class="display"><div><button id="audition">' +
    icon("Play") +
    "<span>" +
    esc(t.sound) +
    "</span></button><small>" +
    audio.duration.toFixed(2) +
    " s</small></div><canvas></canvas></div>";
  wave($(".display canvas"), t.sound, colors[sel]);
  $("#audition").onclick = () => trigger(sel);
  if (tab === 2) {
    panel.insertAdjacentHTML(
      "beforeend",
      '<div class="keyboard">' +
        [...pianoKeys]
          .map(
            (k, i) =>
              '<button class="' +
              ([1, 3, 6, 8, 10].includes(i) ? "black" : "") +
              '">' +
              k.toUpperCase() +
              "</button>",
          )
          .join("") +
        "</div>",
    );
    all(".keyboard button").forEach(
      (b, i) => (b.onpointerdown = () => trigger(sel, i)),
    );
    return;
  }
  panel.insertAdjacentHTML(
    "beforeend",
    '<div class="faders">' +
      params
        .map(
          ([key, min, max]) =>
            `<div class="param">
          <label for="level-${key}">${key}</label>
          <div class="rail">
            <input type="range" id="level-${key}" min="${min}" max="${max}"
              value="${t[key]}" aria-orientation="vertical"
              title="Tap or drag to adjust · Double-click to reset">
          </div>
          <output for="level-${key}"></output>
        </div>`,
        )
        .join("") +
      "</div>",
  );
  all(".rail input").forEach((input, i) => {
    const [key, min, max, unit] = params[i];
    const output = input.parentElement.nextElementSibling;
    let editing = false;
    function show() {
      const value = t[key];
      input.style.setProperty(
        "--level",
        ((value - min) / (max - min)) * 100 + "%",
      );
      output.textContent =
        key === "filter" && value >= 1000
          ? +(value / 1000).toFixed(1) + " kHz"
          : value + unit;
      input.setAttribute("aria-valuetext", output.textContent);
    }
    function update() {
      if (input.valueAsNumber === t[key]) return;
      if (!editing) mark();
      editing = true;
      t[key] = input.valueAsNumber;
      show();
      if (bus) strip(bus, t);
      save();
    }
    show();
    const control = input.closest(".param");
    const rail = input.parentElement;
    let drag = null;
    // Capture the whole channel, including its label and readout. A touch
    // near the handle keeps its offset so picking it up never jumps.
    control.onpointerdown = (e) => {
      if (e.pointerType === "mouse" || e.button !== 0) return;
      e.preventDefault();
      if (drag) return;
      control.setPointerCapture(e.pointerId);
      const box = rail.getBoundingClientRect();
      const thumb = parseFloat(
        getComputedStyle(control).getPropertyValue("--thumb"),
      );
      const travel = box.height - thumb;
      const fraction = (t[key] - min) / (max - min);
      const target = (box.bottom - thumb / 2 - e.clientY) / travel;
      drag = {
        id: e.pointerId,
        start: e.clientY,
        travel,
        fraction,
        target,
        tap:
          e.clientY >= box.top &&
          e.clientY <= box.bottom &&
          Math.abs(target - fraction) * travel > 15,
        moved: false,
      };
      control.classList.add("adjusting");
    };
    function setFraction(fraction) {
      input.value = Math.round(
        min + Math.max(0, Math.min(1, fraction)) * (max - min),
      );
      update();
    }
    control.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return;
      const delta = drag.start - e.clientY;
      if (!drag.moved && Math.abs(delta) < 3) return;
      drag.moved = true;
      setFraction(drag.fraction + delta / drag.travel);
    };
    function release(e) {
      if (drag?.id !== e.pointerId) return;
      if (e.type === "pointerup" && drag.tap && !drag.moved)
        setFraction(drag.target);
      drag = null;
      editing = false;
      control.classList.remove("adjusting");
    }
    control.onpointerup =
      control.onpointercancel =
      control.onlostpointercapture =
        release;
    control.oncontextmenu = (e) => e.preventDefault();
    control.addEventListener("touchstart", (e) => e.preventDefault(), {
      passive: false,
    });
    input.oninput = update;
    input.onchange =
      input.onblur =
      input.onpointercancel =
        () => {
          editing = false;
        };
    input.ondblclick = () => {
      input.value = track("")[key];
      update();
      editing = false;
    };
    input.onkeydown = (e) => {
      if (key !== "filter" || !e.key.startsWith("Arrow")) return;
      e.preventDefault();
      input.valueAsNumber += ["ArrowUp", "ArrowRight"].includes(e.key)
        ? 100
        : -100;
      update();
      editing = false;
    };
  });
}
function draw() {
  $("#name").textContent = state.name;
  $("#bpm").value = state.bpm;
  $("#swing b").textContent = state.swing + "%";
  $("#patterns").innerHTML = [...letters]
    .map(
      (l, i) =>
        '<button class="' +
        (i === state.p ? "chosen" : "") +
        '">' +
        l +
        "</button>",
    )
    .join("");
  all("#patterns button").forEach(
    (b, i) =>
      (b.onclick = () => {
        state.p = i;
        pos = 0;
        draw();
      }),
  );
  $("#length").innerHTML = lengthNow() + " steps " + icon("ChevronDown");
  grid();
  editor();
  save();
}
$("#more").onclick = () =>
  choices("Pattern " + letters[state.p], [
    [
      "Copy",
      "Copy to next pattern",
      () => {
        let p = state.p,
          j = (p + 1) % 4;
        function copy() {
          change(() => {
            state.lens[j] = lengthNow();
            for (let t of state.tracks) t.seq[j] = structuredClone(t.seq[p]);
            state.p = j;
          });
        }
        if (state.tracks.some((t) => t.seq[j].some(Boolean)))
          choices("Replace pattern " + letters[j] + "?", [
            ["Copy", "Replace", copy],
          ]);
        else copy();
      },
    ],
    [
      "Shuffle",
      "Randomize selected track",
      () =>
        change(() => {
          let row = current().seq[state.p];
          for (let k = 0; k < lengthNow(); k++)
            row[k] =
              Math.random() < 0.34
                ? { n: 0, v: Math.round(50 + Math.random() * 50) }
                : null;
        }),
    ],
    [
      "RotateCcw",
      "Clear selected track",
      () => change(() => (current().seq[state.p] = blank())),
    ],
    [
      "Trash2",
      "Remove selected track",
      () => {
        if (state.tracks.length === 1) return toast("Keep at least one track");
        change(() => {
          state.tracks.splice(sel, 1);
          sel = Math.max(sel - 1, 0);
        });
      },
    ],
    [
      "Trash2",
      "Clear pattern",
      () =>
        change(() => state.tracks.forEach((t) => (t.seq[state.p] = blank()))),
    ],
  ]);
$("#length").onclick = () =>
  choices(
    "Pattern length",
    [8, 16, 32].map((n) => [
      "Repeat2",
      n + " steps",
      () => change(() => (state.lens[state.p] = n)),
    ]),
  );
$("#add").onclick = () => {
  if (state.tracks.length >= 16) return toast("All 16 tracks in use");
  change(() => {
    sel = state.tracks.length;
    state.tracks.push(track([...bank.keys()][sel]));
  });
  $(".scroll").scrollTop = 9999;
  toast("Choose a sound with + in the library");
};
function tempo(n) {
  change(() => (state.bpm = Math.min(220, Math.max(45, Math.round(n)))));
}
$("#bpm").onchange = (e) => tempo(+e.target.value);
$("#up").onclick = () => tempo(state.bpm + 1);
$("#down").onclick = () => tempo(state.bpm - 1);
$("#swing").onclick = () => {
  modal(
    "Swing",
    '<label>Offbeat delay<input type="range" min="0" max="65" value="' +
      state.swing +
      '"><output>' +
      state.swing +
      "%</output></label>",
  );
  mark();
  $("dialog input").oninput = (e) => {
    state.swing = +e.target.value;
    $("#swing b").textContent = $("dialog output").textContent =
      state.swing + "%";
    save();
  };
};
$("#undo").onclick = () => undo(historyBack, forward);
$("#redo").onclick = () => undo(forward, historyBack);
window.onkeydown = (e) => {
  if (
    $("dialog").open ||
    (e.target.tagName === "INPUT" && e.target.type !== "range") ||
    e.repeat
  )
    return;
  let key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === "z") {
      e.preventDefault();
      $(e.shiftKey ? "#redo" : "#undo").click();
    }
    return;
  }
  if (key === " ") {
    e.preventDefault();
    $("#play").click();
  } else if (key === "r") $("#record").click();
  else if (tab === 2 && pianoKeys.includes(key))
    trigger(sel, pianoKeys.indexOf(key));
  else if (
    tab !== 2 &&
    keys.includes(key) &&
    keys.indexOf(key) < state.tracks.length
  )
    trigger(keys.indexOf(key));
};
$("#midi").onclick = async () => {
  try {
    let access = await navigator.requestMIDIAccess();
    function listen() {
      for (let input of access.inputs.values())
        input.onmidimessage = ({ data: [cmd, n, v] }) => {
          if ((cmd & 240) !== 144 || !v) return;
          if (tab === 1) {
            if (state.tracks[n - 36]) trigger(n - 36, 0, Math.ceil(v / 1.27));
          } else
            trigger(
              sel,
              Math.max(-24, Math.min(n - 60, 24)),
              Math.ceil(v / 1.27),
            );
        };
      $("#midi").classList.toggle("chosen", !!access.inputs.size);
      toast(access.inputs.size ? "MIDI connected" : "Waiting for a MIDI input");
    }
    access.onstatechange = listen;
    listen();
  } catch {
    toast("MIDI unavailable · Try Chrome and allow access");
  }
};
$("#help").onclick = () =>
  modal(
    "Playing Pulse",
    "<p>Use the wave button beside the sound count to design an instrument and save it to Mine.</p><p>Space plays or pauses. Click a track name to hear and select it. Preview sounds in the library, then use + to replace the selected sound.</p><p>Click or drag steps to paint. Right-click a step for pitch and velocity. Tap a slider to set a level. On touchscreens, drag anywhere in its column to adjust from the current value. Double-click to reset.</p><p>Play tracks with A S D F G H J K or use Pads for touch. Keys plays the selected sound chromatically. Press R to record to the nearest step. MIDI starts at note 36 in Pads and centers on 60 elsewhere.</p><p>A–D hold separate loops. Use ••• to copy or clear a pattern. Projects autosave in this browser. Use the project menu to save a portable copy.</p>",
  );
function download(blob, ext) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = state.name + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
// Warm the delay, room and compressor before capturing a whole number of loops.
async function render(repeats) {
  let size = Math.round((rate * lengthNow() * 15) / state.bpm),
    c = new OfflineAudioContext(2, size * (repeats + 2), rate),
    m = mixer(c);
  for (let j = 0; j < repeats + 2; j++)
    for (let k = 0; k < lengthNow(); k++)
      step(
        m,
        k,
        (j * size) / rate +
          ((k + ((k % 2) * state.swing) / 100) * 15) / state.bpm,
      );
  let audio = await c.startRendering();
  download(wav(audio, 2 * size, size * repeats), ".wav");
  toast("WAV exported");
}
$("#export").onclick = () =>
  choices(
    "Export pattern " + letters[state.p],
    [1, 4, 8].map((n) => [
      "Download",
      "Stereo WAV · " + n + (n === 1 ? " loop" : " loops"),
      () => render(n).catch(() => toast("Export failed")),
    ]),
  );
function encode(blob) {
  return new Promise((resolve) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.readAsDataURL(blob);
  });
}
async function importAudio(files) {
  ready();
  let count = 0;
  for (let f of files) {
    try {
      let buffer = await ctx.decodeAudioData(await f.arrayBuffer()),
        name = f.name.replace(/\.[^.]+$/, "") || "Recording",
        s = name,
        j = 2;
      while (bank.has(s) || s in Object.prototype) s = name + " " + j++;
      let data = await encode(f);
      uploads[s] = data;
      bank.set(s, { buffer, cat: "Mine" });
      count++;
      if (db) {
        let tx = db.transaction("data", "readwrite");
        tx.objectStore("data").put(data, "audio:" + s);
        tx.onabort = () => toast("Storage full · Save a project copy");
      }
    } catch {}
  }
  filter = "Mine";
  fav = false;
  $("#query").value = "";
  library();
  toast(
    count +
      " sounds imported" +
      (count < files.length ? " · Some files could not be decoded" : ""),
  );
}
$("#import").onclick = () =>
  choices("Import audio", [
    ["Upload", "Choose audio files", () => $("#files").click()],
    ["FolderOpen", "Choose a folder", () => $("#folder").click()],
  ]);
for (let b of [$("#files"), $("#folder")])
  b.onchange = () => {
    importAudio([...b.files]);
    b.value = "";
  };
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  importAudio([...e.dataTransfer.files]);
};
$("#mic").onclick = async () => {
  let stream;
  try {
    ready();
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    let rec = new MediaRecorder(stream),
      chunks = [],
      keep = false;
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (keep)
        importAudio([
          new File(chunks, "Recording.webm", { type: rec.mimeType }),
        ]);
    };
    rec.start();
    modal(
      "Recording microphone…",
      '<p>Close to discard this take.</p><button class="primary">Stop and add to library</button>',
    );
    $("dialog").addEventListener("close", () => rec.stop(), { once: true });
    $(".primary").onclick = () => {
      keep = true;
      closeModal();
    };
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    toast("Microphone unavailable · Check browser permissions");
  }
};
$("#project").onclick = () =>
  choices(state.name, [
    [
      "Settings2",
      "Rename project",
      () => {
        modal(
          "Rename project",
          '<input maxlength="50" value="' +
            esc(state.name) +
            '"><button class="primary">Save</button>',
        );
        $(".primary").onclick = () => {
          change(
            () => (state.name = $("dialog input").value.trim() || state.name),
          );
          closeModal();
        };
      },
    ],
    [
      "Save",
      "Save project file",
      () =>
        download(
          new Blob([
            JSON.stringify({
              state,
              uploads: Object.fromEntries(
                state.tracks
                  .filter((t) => uploads[t.sound])
                  .map((t) => [t.sound, uploads[t.sound]]),
              ),
            }),
          ]),
          ".pulse",
        ),
    ],
    ["FolderOpen", "Open project file", () => $("#open").click()],
    [
      "FilePlus2",
      "New blank project",
      () => {
        change(() => {
          state = initial();
          state.name = "Untitled";
          state.tracks.forEach((t) => (t.seq[0] = blank()));
          sel = 0;
        });
        resetBus();
      },
    ],
    [
      "RotateCcw",
      "Restore demo",
      () => {
        change(() => {
          state = initial();
          sel = 0;
        });
        resetBus();
      },
    ],
  ]);
async function restore(s, data, portable = false) {
  for (let [name, url] of Object.entries(data)) {
    if (!url.startsWith("data:")) throw Error();
    if (uploads[name] === url) continue;
    let bytes = await (await fetch(url)).arrayBuffer(),
      buffer = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes);
    let id = name;
    while (bank.has(id) || id in Object.prototype) id += " copy";
    s.tracks.forEach((t) => {
      if (t.sound === name) t.sound = id;
    });
    uploads[id] = url;
    bank.set(id, { buffer, cat: "Mine" });
    if (portable && db)
      db.transaction("data", "readwrite")
        .objectStore("data")
        .put(url, "audio:" + id);
  }
  if (
    typeof s.name !== "string" ||
    !Number.isInteger(s.bpm) ||
    s.bpm < 45 ||
    s.bpm > 220 ||
    !Number.isInteger(s.p) ||
    !letters[s.p] ||
    !Array.isArray(s.lens) ||
    s.lens.length !== 4 ||
    !s.lens.every((n) => [8, 16, 32].includes(n)) ||
    !Number.isInteger(s.swing) ||
    s.swing < 0 ||
    s.swing > 65 ||
    !s.tracks.length ||
    s.tracks.length > 16 ||
    !s.tracks.every(
      (t) =>
        bank.has(t.sound) &&
        params.every(
          ([k, a, b]) => Number.isFinite(t[k]) && t[k] >= a && t[k] <= b,
        ) &&
        t.seq.length === 4 &&
        t.seq.every(
          (row) =>
            row.length === 32 &&
            row.every(
              (e) =>
                !e ||
                (Number.isFinite(e.n) &&
                  Math.abs(e.n) <= 24 &&
                  Number.isFinite(e.v) &&
                  e.v > 0 &&
                  e.v <= 100),
            ),
        ),
    )
  )
    throw Error();
  if (portable) mark();
  state = s;
  sel = 0;
  resetBus();
  library();
  draw();
}
$("#open").onchange = async (e) => {
  try {
    let { state: s, uploads: data } = JSON.parse(
      await e.target.files[0].text(),
    );
    await restore(s, data, true);
  } catch {
    toast("Could not read project");
  }
  e.target.value = "";
};
draw();
library();
const request = indexedDB.open("pulse", 1);
request.onupgradeneeded = () => request.result.createObjectStore("data");
request.onerror = () =>
  toast("Browser storage unavailable · Save project files");
request.onsuccess = () => {
  db = request.result;
  let store = db.transaction("data").objectStore("data"),
    ids = store.getAllKeys(),
    values = store.getAll();
  values.onsuccess = () => {
    let session,
      data = Object.create(null);
    ids.result.forEach((k, i) => {
      if (k.startsWith("audio:")) data[k.slice(6)] = values.result[i];
    });
    try {
      session = JSON.parse(localStorage.getItem("pulse-session")) || session;
    } catch {}
    favorites = session?.favorites || [];
    restore(session?.state || state, data).catch(() =>
      toast("Could not restore saved session"),
    );
  };
};

// Render two oscillators into a reusable one-shot.
$("#design").onclick = () => {
  const options = [
    ["Octave", 1, 5, 2],
    ["Detune", 0, 50, 13],
    ["Attack", 1, 800, 12],
    ["Decay", 50, 2500, 590],
    ["Cutoff", 150, 9500, 1800],
    ["Resonance", 0, 18, 6],
  ];
  modal(
    "Design a synth",
    '<label>Name<input maxlength="40" value="Night Drive"></label><label>Oscillator<select>' +
      ["sawtooth", "square", "triangle", "sine"]
        .map((s) => "<option>" + s + "</option>")
        .join("") +
      "</select></label>" +
      options
        .map(
          ([k, min, max, v]) =>
            "<label>" +
            k +
            '<input type="range" min="' +
            min +
            '" max="' +
            max +
            '" value="' +
            v +
            '"><output>' +
            v +
            "</output></label>",
        )
        .join("") +
      '<button id="try">' +
      icon("Play") +
      'Preview</button><button class="primary">Add to library</button>',
  );
  let ranges = all("dialog input[type=range]"),
    voice;
  ranges.forEach(
    (b) => (b.oninput = () => (b.nextSibling.textContent = b.value)),
  );
  async function build() {
    let [oct, cents, attack, decay, hz, q] = ranges.map((b) => +b.value),
      a = attack / 1000,
      d = decay / 1000;
    let c = new OfflineAudioContext(2, Math.ceil(rate * (a + d)), rate),
      filter = c.createBiquadFilter(),
      amp = c.createGain();
    filter.frequency.setValueAtTime(hz, 0);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(80, hz * 0.13),
      a + d * 0.7,
    );
    filter.Q.value = q;
    amp.gain.setValueAtTime(0, 0);
    amp.gain.linearRampToValueAtTime(0.32, a);
    amp.gain.exponentialRampToValueAtTime(0.0001, a + d);
    filter.connect(amp).connect(c.destination);
    for (let j of [-1, 1]) {
      let osc = c.createOscillator();
      osc.type = $("dialog select").value;
      osc.frequency.value = 16.3516 * 2 ** oct;
      osc.detune.value = (j * cents) / 2;
      osc.connect(filter);
      osc.start();
    }
    let result = await c.startRendering(),
      peak = 0.01;
    for (let s of result.getChannelData(0)) peak = Math.max(peak, Math.abs(s));
    for (let j = 0; j < 2; j++) {
      let samples = result.getChannelData(j);
      for (let i = 0; i < samples.length; i++) samples[i] *= 0.86 / peak;
    }
    return result;
  }
  $("#try").onclick = async () => {
    ready();
    let buffer = await build();
    voice?.stop();
    voice = ctx.createBufferSource();
    voice.buffer = buffer;
    let g = ctx.createGain();
    g.gain.value = 0.65;
    voice.connect(g).connect(bus.output);
    voice.start();
  };
  $(".primary").onclick = async () => {
    let name = $("dialog input").value.trim() || "Synth",
      buffer = await build();
    voice?.stop();
    closeModal();
    importAudio([
      new File([wav(buffer, 0, buffer.length)], name + ".wav", {
        type: "audio/wav",
      }),
    ]);
  };
};
