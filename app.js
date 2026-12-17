/* =========================================================
   Abaji Visual & Interactive Engine (Mechanisms Preserved)
   ========================================================= */

/* ---------- Audio Synth (Optional SFX) ---------- */
const SFX = (() => {
  let ctx = null;
  let enabled = true;
  function getCtx() {
    if (!enabled) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch { return null; }
  }
  function tone(freq, dur, type = "triangle", delay = 0, vol = 0.08) {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  // ---- Backsound ambient (disintesis sendiri, bukan file musik berhak cipta) ----
  let bgm = null; // {master, filter, oscs:[{o,g}], lfo}
  function mulaiBgm() {
    if (bgm || !enabled) return;
    const c = getCtx();
    if (!c) return;
    const master = c.createGain();
    master.gain.setValueAtTime(0.0001, c.currentTime);
    master.gain.exponentialRampToValueAtTime(0.055, c.currentTime + 2.5);
    master.connect(c.destination);
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.7;
    filter.connect(master);
    // akor mistis lembut: C3, G3, Eb4 (sedikit minor, syahdu tapi tidak sedih)
    const nada = [130.81, 196.0, 311.13];
    const oscs = nada.map((f, i) => {
      const o = c.createOscillator();
      o.type = i === 1 ? "triangle" : "sine";
      o.frequency.value = f;
      o.detune.value = (i - 1) * 4;
      const g = c.createGain();
      g.gain.value = i === 0 ? 0.6 : 0.35;
      o.connect(g);
      g.connect(filter);
      o.start();
      return { o, g };
    });
    // LFO lambat bikin filter "bernapas", biar tidak monoton/datar
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    bgm = { master, filter, oscs, lfo };
  }
  function hentikanBgm() {
    if (!bgm) return;
    try {
      const c = getCtx();
      const t = c ? c.currentTime : 0;
      bgm.master.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      setTimeout(() => {
        try {
          bgm.oscs.forEach(({ o }) => o.stop());
          bgm.lfo.stop();
        } catch (e) { /* abaikan */ }
      }, 700);
    } catch (e) { /* abaikan */ }
    bgm = null;
  }

  return {
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      const btn = document.getElementById("btnSound");
      if (btn) {
        btn.textContent = enabled ? "🔊 Suara" : "🔇 Mute";
        btn.classList.toggle("muted", !enabled);
      }
      if (enabled) { this.pop(); mulaiBgm(); }
      else { hentikanBgm(); }
    },
    mulaiBgmSekaliJalan() { if (enabled) mulaiBgm(); },
    pop() { tone(520, 0.09, "triangle", 0, 0.07); tone(760, 0.08, "sine", 0.04, 0.05); },
    tick() { tone(660, 0.05, "sine", 0, 0.05); },
    summon() {
      [260, 330, 392, 523].forEach((f, idx) => tone(f, 0.18, "sine", idx * 0.09, 0.055));
    },
    reveal() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => tone(f, 0.24, "triangle", idx * 0.07, 0.08));
    },
    roar() {
      tone(220, 0.18, "sawtooth", 0, 0.05);
      tone(330, 0.22, "triangle", 0.08, 0.06);
      tone(660, 0.16, "sine", 0.14, 0.05);
    }
  };
})();

function toggleSound() { SFX.toggle(); }

// Browser memblokir audio sebelum ada interaksi apa pun dari pengguna —
// jadi backsound baru benar-benar mulai begitu orang menyentuh/klik apa saja
// di halaman untuk pertama kali (sekali saja).
(function () {
  let sudahJalan = false;
  function mulai() {
    if (sudahJalan) return;
    sudahJalan = true;
    SFX.mulaiBgmSekaliJalan();
    window.removeEventListener("pointerdown", mulai);
    window.removeEventListener("keydown", mulai);
  }
  window.addEventListener("pointerdown", mulai, { once: true });
  window.addEventListener("keydown", mulai, { once: true });
})();

/* ---------- Kunci blur & permintaan izin (terhubung ke panel admin) ---------- */
let fbReady = false, fbDb = null;

// Dipanggil lagi (lazy) tiap kali dibutuhkan, bukan cuma sekali di awal —
// supaya kalau skrip Firebase baru selesai dimuat belakangan (koneksi HP
// lambat, dsb), fitur minta-izin tetap bisa aktif begitu dicoba.
function cobaInisialisasiFirebase() {
  if (fbReady) return true;
  try {
    if (window.firebase && typeof firebaseConfig !== "undefined" && firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("GANTI_")) {
      if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
      fbDb = firebase.database();
      fbReady = true;
    }
  } catch (err) {
    console.warn("Abaji: Firebase gagal diinisialisasi", err);
  }
  return fbReady;
}
cobaInisialisasiFirebase();
if (!fbReady) {
  console.warn("Abaji: Firebase belum siap saat halaman dimuat, akan dicoba lagi otomatis.");
  // Coba lagi beberapa kali di latar belakang (buat koneksi HP yang lambat),
  // supaya saat orang menekan tombol, fitur sudah keburu aktif duluan.
  [800, 2000, 4000].forEach(ms => setTimeout(cobaInisialisasiFirebase, ms));
}

function buatId() {
  return (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
}

function kunciHtml(id, type, nama, innerHtml) {
  return `<div class="area-terkunci" id="area-${id}" data-type="${type}">
    <div class="konten-terkunci">${innerHtml}</div>
    <div class="kunci-overlay" id="ov-${id}">
      <div class="kunci-kartu">
        <div class="kunci-ikon mb-1">🔒</div>
        <p class="small fw-bold mb-2">Detail ini dikunci pemilik</p>
        <button type="button" class="btn btn-emas btn-sm" id="btn-${id}" onclick='mintaBuka("${id}","${type}",${JSON.stringify(nama)})'>🔓 Minta Izin Buka</button>
      </div>
    </div>
  </div>`;
}

function mintaBuka(id, type, nama) {
  const btn = document.getElementById("btn-" + id);
  if (!cobaInisialisasiFirebase()) {
    toast("Koneksi belum siap, coba tekan sekali lagi ya 🙏");
    return;
  }
  if (!btn) return;
  SFX.tick();
  btn.disabled = true; btn.textContent = "Mengirim permintaan...";
  fbDb.ref("requests/" + id).set({ nama: nama || "Tanpa nama", type, waktu: Date.now(), status: "pending" })
    .then(() => {
      btn.textContent = "⏳ Menunggu persetujuan...";
      fbDb.ref("requests/" + id + "/status").on("value", snap => {
        const st = snap.val();
        if (st === "disetujui") { bukaKunci(id); fbDb.ref("requests/" + id + "/status").off(); }
        else if (st === "ditolak") {
          btn.disabled = false; btn.textContent = "🔓 Minta Izin Buka";
          toast("Permintaan ditolak pemilik 😢");
          fbDb.ref("requests/" + id + "/status").off();
        }
      });
    })
    .catch(err => {
      console.error(err);
      btn.disabled = false; btn.textContent = "🔓 Minta Izin Buka";
      toast("Gagal mengirim, coba lagi");
    });
}

function bukaKunci(id) {
  const area = document.getElementById("area-" + id);
  if (!area) return;
  area.classList.add("terbuka");
  SFX.reveal();
  toast("Disetujui pemilik! Blur dibuka 🎉");
  confetti();
  bindHoloStages();
  // sedikit kembang api khusus biar beda rasa tiap jenis cek
  const r = area.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + Math.min(r.height / 2, 220);
  const emojiPerTipe = { khodam: ["👻", "🔮", "✨"], weton: ["📅", "⭐", "🧭"], jodoh: ["💖", "💞", "✨"] };
  const em = emojiPerTipe[area.dataset.type] || ["✨"];
  spawnBurst(cx, cy, 10, em);
}

/* ---------- Navigasi & Modal ---------- */
function buka(id) {
  SFX.pop();
  document.querySelectorAll(".page").forEach(p => p.classList.remove("aktif"));
  document.getElementById(id).classList.add("aktif");
  document.getElementById("btnHome").classList.toggle("d-none", id === "dashboard");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const _pop = document.getElementById("hasilModal");
const modal = {
  show() {
    _pop.classList.add("show");
    _pop.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  },
  hide() {
    _pop.classList.remove("show");
    _pop.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
};
document.addEventListener("keydown", e => { if (e.key === "Escape") modal.hide(); });

function confetti() {
  const w = ["#ff5fa2", "#ffd23f", "#3ddbb0", "#4cc9ff", "#6a3df0"];
  for (let i = 0; i < 65; i++) {
    const c = document.createElement("div");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = w[i % 5];
    c.style.borderRadius = i % 3 ? "2px" : "50%";
    c.style.animationDuration = (1.8 + Math.random() * 1.6) + "s";
    c.style.animationDelay = (Math.random() * 0.45) + "s";
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4200);
  }
}

let teksHasil = "";
function popup(judul, html, teks = "", konfeti = true) {
  if (konfeti) confetti();
  teksHasil = teks;
  document.getElementById("mJudul").textContent = judul;
  document.getElementById("mIsi").innerHTML = html;
  modal.show();
  bindHoloStages();
}

const esc = s => s.replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

/* ---------- Khodam Custom Neo-Brutalist SVG Illustrations ---------- */
const KHODAM_VISUALS = {
  "Macan Putih": {
    bg: "linear-gradient(135deg,#e0f7ff,#ffffff)",
    aura: "#4cc9ff",
    tag: "Roh Penjaga Gunung",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M54 55 L46 32 L68 45 Z" fill="#ffffff"/>
        <path d="M126 55 L134 32 L112 45 Z" fill="#ffffff"/>
        <circle cx="90" cy="76" r="36" fill="#ffffff"/>
        <path d="M62 60 L74 64 M118 60 L106 64 M58 76 L70 76 M122 76 L110 76" stroke="#4cc9ff" stroke-width="4"/>
        <path d="M84 52 L90 45 L96 52 L90 60 Z" fill="#4cc9ff"/>
        <circle cx="76" cy="73" r="5" fill="#1b1340"/><circle cx="78" cy="71" r="2" fill="#4cc9ff" stroke="none"/>
        <circle cx="104" cy="73" r="5" fill="#1b1340"/><circle cx="106" cy="71" r="2" fill="#4cc9ff" stroke="none"/>
        <path d="M84 85 L96 85 L90 92 Z" fill="#ff5fa2"/>
        <path d="M78 96 Q90 105 102 96" fill="none"/>
      </g>`
  },
  "Naga Samudra": {
    bg: "linear-gradient(135deg,#d6fff4,#e8f7ff)",
    aura: "#3ddbb0",
    tag: "Penguasa Gelombang",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M62 48 Q50 26 68 32" fill="none" stroke="#ffd23f" stroke-width="5"/>
        <path d="M118 48 Q130 26 112 32" fill="none" stroke="#ffd23f" stroke-width="5"/>
        <path d="M54 84 C54 50, 126 50, 126 84 C126 106, 108 114, 90 114 C72 114, 54 106, 54 84 Z" fill="#3ddbb0"/>
        <path d="M44 96 Q68 118 90 104 Q112 118 136 96" fill="none" stroke="#4cc9ff" stroke-width="5"/>
        <circle cx="76" cy="74" r="5.5" fill="#ffd23f"/><circle cx="76" cy="74" r="2.2" fill="#1b1340" stroke="none"/>
        <circle cx="104" cy="74" r="5.5" fill="#ffd23f"/><circle cx="104" cy="74" r="2.2" fill="#1b1340" stroke="none"/>
        <path d="M68 88 Q54 90 48 83 M112 88 Q126 90 132 83" fill="none" stroke="#1b1340"/>
        <path d="M80 94 L85 100 L90 94 L95 100 L100 94" fill="#fff"/>
      </g>`
  },
  "Kucing Oren Bijak": {
    bg: "linear-gradient(135deg,#fff3cc,#ffe2ed)",
    aura: "#ffd23f",
    tag: "Cendekia Santai",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="90" cy="34" rx="22" ry="5" fill="none" stroke="#ffd23f" stroke-width="4"/>
        <path d="M58 60 L52 34 L75 49 Z" fill="#ff9f43"/><path d="M122 60 L128 34 L105 49 Z" fill="#ff9f43"/>
        <circle cx="90" cy="79" r="34" fill="#ffb142"/>
        <path d="M85 47 V56 M90 46 V58 M95 47 V56" stroke="#c85a17" stroke-width="3"/>
        <circle cx="76" cy="76" r="10" fill="rgba(255,255,255,0.6)"/>
        <circle cx="104" cy="76" r="10" fill="rgba(255,255,255,0.6)"/>
        <line x1="86" y1="76" x2="94" y2="76"/>
        <circle cx="76" cy="76" r="3" fill="#1b1340" stroke="none"/><circle cx="104" cy="76" r="3" fill="#1b1340" stroke="none"/>
        <path d="M86 86 L94 86 L90 91 Z" fill="#ff5fa2"/>
        <path d="M82 95 Q90 100 98 95" fill="none"/>
      </g>`
  },
  "Garuda Emas": {
    bg: "linear-gradient(135deg,#fff6cc,#ffeb99)",
    aura: "#ffd23f",
    tag: "Sayap Perkasa",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M36 72 L64 60 L60 92 L30 88 Z" fill="#ffd23f"/>
        <path d="M144 72 L116 60 L120 92 L150 88 Z" fill="#ffd23f"/>
        <path d="M76 42 L90 26 L104 42 L90 52 Z" fill="#ff5fa2"/>
        <circle cx="90" cy="78" r="28" fill="#ffd23f"/>
        <circle cx="79" cy="73" r="4.5" fill="#1b1340"/><circle cx="101" cy="73" r="4.5" fill="#1b1340"/>
        <path d="M82 82 L98 82 L90 98 Z" fill="#ff9f43"/>
      </g>`
  },
  "Harimau Loreng": {
    bg: "linear-gradient(135deg,#ffe7d1,#fff2cc)",
    aura: "#ff9f43",
    tag: "Amukan Rimbawan",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M55 55 L48 34 L70 46 Z" fill="#ff9f43"/><path d="M125 55 L132 34 L110 46 Z" fill="#ff9f43"/>
        <circle cx="90" cy="77" r="35" fill="#ff9f43"/>
        <ellipse cx="90" cy="91" rx="18" ry="12" fill="#fff5e6"/>
        <path d="M60 63 L72 67 M120 63 L108 67 M56 78 L68 78 M124 78 L112 78 M84 48 L90 56 L96 48" stroke="#1b1340" stroke-width="4"/>
        <circle cx="76" cy="71" r="4.5" fill="#1b1340"/><circle cx="104" cy="71" r="4.5" fill="#1b1340"/>
        <path d="M85 85 L95 85 L90 91 Z" fill="#ff5fa2"/>
        <path d="M80 96 Q90 103 100 96" fill="none"/>
      </g>`
  },
  "Kuntilanak Jadul": {
    bg: "linear-gradient(135deg,#f0ebff,#ffe8f3)",
    aura: "#a23df0",
    tag: "Aura Klasik Retro",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M60 112 L60 68 C60 44, 120 44, 120 68 L120 112 L106 102 L90 114 L74 102 Z" fill="#f7f5ff"/>
        <path d="M62 66 C62 42, 118 42, 118 66 C112 56, 68 56, 62 66 Z" fill="#1b1340"/>
        <circle cx="110" cy="52" r="7" fill="#ff5fa2"/>
        <circle cx="79" cy="76" r="4" fill="#1b1340"/><circle cx="101" cy="76" r="4" fill="#1b1340"/>
        <circle cx="73" cy="84" r="4" fill="#ff9ec7" stroke="none"/><circle cx="107" cy="84" r="4" fill="#ff9ec7" stroke="none"/>
        <path d="M84 89 Q90 95 96 89" fill="none"/>
      </g>`
  },
  "Elang Hitam": {
    bg: "linear-gradient(135deg,#e9e7f5,#d9f2ff)",
    aura: "#6a3df0",
    tag: "Pengintai Langit",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M38 66 L68 56 L66 94 Z" fill="#32285c"/>
        <path d="M142 66 L112 56 L114 94 Z" fill="#32285c"/>
        <circle cx="90" cy="76" r="30" fill="#2c2352"/>
        <path d="M70 67 L84 72 M110 67 L96 72" stroke="#ffd23f" stroke-width="4"/>
        <circle cx="77" cy="75" r="4" fill="#ffd23f" stroke="none"/><circle cx="103" cy="75" r="4" fill="#ffd23f" stroke="none"/>
        <path d="M83 82 L97 82 L90 99 Z" fill="#ffd23f"/>
      </g>`
  },
  "Nasi Goreng Sakti": {
    bg: "linear-gradient(135deg,#fff4d6,#ffe0ec)",
    aura: "#ff5fa2",
    tag: "Pembangkit Semangat",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M72 42 Q66 32 74 24 M90 40 Q84 28 92 20 M108 42 Q102 32 110 24" fill="none" stroke="#ff5fa2"/>
        <ellipse cx="90" cy="74" rx="38" ry="16" fill="#ff9f43"/>
        <ellipse cx="82" cy="70" rx="16" ry="9" fill="#ffffff"/>
        <circle cx="82" cy="70" r="5" fill="#ffd23f"/>
        <circle cx="106" cy="68" r="7" fill="#ffeaa7"/>
        <path d="M50 76 C50 108, 130 108, 130 76 Z" fill="#4cc9ff"/>
        <path d="M68 88 H112" stroke="#ffd23f" stroke-width="4"/>
      </g>`
  },
  "Kuda Lumping": {
    bg: "linear-gradient(135deg,#ffe3f1,#fff5cc)",
    aura: "#ff5fa2",
    tag: "Tari Magis Nusantara",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M72 44 L82 28 L92 44 L104 30 L108 48 Z" fill="#ffd23f"/>
        <path d="M64 106 L68 62 C68 48, 108 46, 118 68 L112 86 L92 82 L88 106 Z" fill="#ff5fa2"/>
        <circle cx="90" cy="64" r="5" fill="#fff"/><circle cx="90" cy="64" r="2.2" fill="#1b1340" stroke="none"/>
        <path d="M68 72 L86 72 M67 84 L84 84" stroke="#3ddbb0" stroke-width="4"/>
      </g>`
  },
  "Burung Hantu Malam": {
    bg: "linear-gradient(135deg,#e6e1ff,#d7f3ff)",
    aura: "#6a3df0",
    tag: "Penjaga Tengah Malam",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M56 54 L48 36 L68 46 Z M124 54 L132 36 L112 46 Z" fill="#6a3df0"/>
        <ellipse cx="90" cy="80" rx="34" ry="34" fill="#7c54f5"/>
        <circle cx="76" cy="72" r="12" fill="#ffffff"/><circle cx="104" cy="72" r="12" fill="#ffffff"/>
        <circle cx="76" cy="72" r="5" fill="#1b1340"/><circle cx="104" cy="72" r="5" fill="#1b1340"/>
        <path d="M85 81 L95 81 L90 91 Z" fill="#ffd23f"/>
        <path d="M72 97 Q90 107 108 97" fill="none" stroke="#ffd23f"/>
      </g>`
  },
  "Singa Padang Pasir": {
    bg: "linear-gradient(135deg,#fff2cc,#ffe0b3)",
    aura: "#ffd23f",
    tag: "Raja Kharisma",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <circle cx="90" cy="76" r="40" fill="#ff9f43" stroke-dasharray="10 4"/>
        <circle cx="90" cy="76" r="28" fill="#ffd23f"/>
        <circle cx="79" cy="72" r="4.5" fill="#1b1340"/><circle cx="101" cy="72" r="4.5" fill="#1b1340"/>
        <path d="M84 82 L96 82 L90 89 Z" fill="#ff5fa2"/>
        <path d="M80 94 Q90 101 100 94" fill="none"/>
      </g>`
  },
  "Ular Kobra Cahaya": {
    bg: "linear-gradient(135deg,#e9e0ff,#d9f6ff)",
    aura: "#6a3df0",
    tag: "Bisikan Kilau Batin",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M90 36 C56 36, 46 68, 56 90 C62 103, 74 108, 90 108 C106 108, 118 103, 124 90 C134 68, 124 36, 90 36 Z" fill="#6a3df0"/>
        <path d="M90 48 C72 48, 68 74, 74 96 L106 96 C112 74, 108 48, 90 48 Z" fill="#ffd23f"/>
        <circle cx="80" cy="66" r="5" fill="#fff"/><circle cx="80" cy="66" r="2.2" fill="#1b1340" stroke="none"/>
        <circle cx="100" cy="66" r="5" fill="#fff"/><circle cx="100" cy="66" r="2.2" fill="#1b1340" stroke="none"/>
        <path d="M90 79 V88 L85 93 M90 88 L95 93" fill="none" stroke="#ff5fa2" stroke-width="3.2"/>
        <path d="M62 72 Q68 68 70 76 M118 72 Q112 68 110 76" fill="none" stroke="#4cc9ff" stroke-width="3.2"/>
      </g>`
  },
  "Kerbau Bule": {
    bg: "linear-gradient(135deg,#f5f2ff,#e2fff5)",
    aura: "#3ddbb0",
    tag: "Keteguhan Sakral",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M56 64 C32 58, 30 34, 48 30 C44 45, 52 54, 65 56 Z" fill="#fff5e6"/>
        <path d="M124 64 C148 58, 150 34, 132 30 C136 45, 128 54, 115 56 Z" fill="#fff5e6"/>
        <rect x="60" y="54" width="60" height="54" rx="24" fill="#fff5f8"/>
        <circle cx="77" cy="74" r="4.5" fill="#1b1340"/><circle cx="103" cy="74" r="4.5" fill="#1b1340"/>
        <ellipse cx="90" cy="95" rx="18" ry="11" fill="#ffc2dc"/>
        <circle cx="83" cy="95" r="2.5" fill="#1b1340" stroke="none"/><circle cx="97" cy="95" r="2.5" fill="#1b1340" stroke="none"/>
      </g>`
  },
  "Panda Kungfu": {
    bg: "linear-gradient(135deg,#e2fff6,#fff5cc)",
    aura: "#3ddbb0",
    tag: "Jurus Tenang Mematikan",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <circle cx="61" cy="48" r="11" fill="#1b1340"/><circle cx="119" cy="48" r="11" fill="#1b1340"/>
        <circle cx="90" cy="76" r="34" fill="#ffffff"/>
        <rect x="57" y="54" width="66" height="9" rx="4" fill="#ff5fa2"/>
        <ellipse cx="76" cy="76" rx="9" ry="7" transform="rotate(-18 76 76)" fill="#1b1340"/>
        <ellipse cx="104" cy="76" rx="9" ry="7" transform="rotate(18 104 76)" fill="#1b1340"/>
        <circle cx="77" cy="75" r="2.5" fill="#fff" stroke="none"/><circle cx="103" cy="75" r="2.5" fill="#fff" stroke="none"/>
        <path d="M84 88 Q90 95 96 88" fill="none"/>
      </g>`
  },
  "Ayam Jago Merah": {
    bg: "linear-gradient(135deg,#ffe2eb,#fff2cc)",
    aura: "#ff5fa2",
    tag: "Fajar Tak Terkalahkan",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M72 48 C70 30, 84 26, 88 38 C92 24, 108 26, 106 46 Z" fill="#ff5fa2"/>
        <circle cx="90" cy="76" r="31" fill="#ff6b6b"/>
        <circle cx="79" cy="71" r="4.5" fill="#1b1340"/><circle cx="101" cy="71" r="4.5" fill="#1b1340"/>
        <path d="M82 78 L98 78 L90 92 Z" fill="#ffd23f"/>
        <ellipse cx="90" cy="100" rx="8" ry="6" fill="#ff5fa2"/>
      </g>`
  },
  "Gajah Mada Kecil": {
    bg: "linear-gradient(135deg,#fff3cc,#e0e7ff)",
    aura: "#ffd23f",
    tag: "Sumpah Pemersatu",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="52" cy="76" rx="16" ry="22" fill="#9ea7d6"/>
        <ellipse cx="128" cy="76" rx="16" ry="22" fill="#9ea7d6"/>
        <circle cx="90" cy="75" r="31" fill="#b8c0eb"/>
        <path d="M74 46 L82 32 L90 42 L98 32 L106 46 Z" fill="#ffd23f"/>
        <circle cx="78" cy="70" r="4" fill="#1b1340"/><circle cx="102" cy="70" r="4" fill="#1b1340"/>
        <path d="M84 78 C84 102, 102 108, 106 96" fill="none" stroke="#1b1340" stroke-width="9"/>
        <path d="M84 78 C84 102, 102 108, 106 96" fill="none" stroke="#b8c0eb" stroke-width="4"/>
      </g>`
  },
  "Tuyul Kecil Rajin Nabung": {
    bg: "linear-gradient(135deg,#fff3cc,#ffe2ed)",
    aura: "#ffd23f",
    tag: "Hemat Pangkal Sakti",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="56" cy="70" rx="10" ry="14" fill="#ffd9a0"/><ellipse cx="124" cy="70" rx="10" ry="14" fill="#ffd9a0"/>
        <circle cx="90" cy="78" r="33" fill="#ffd9a0"/>
        <path d="M78 60 Q90 52 102 60" fill="none" stroke="#c98a3a" stroke-width="3"/>
        <circle cx="79" cy="76" r="4.5" fill="#1b1340"/><circle cx="101" cy="76" r="4.5" fill="#1b1340"/>
        <path d="M80 88 Q90 97 100 88" fill="none"/>
        <rect x="74" y="102" width="32" height="22" rx="4" fill="#ff9f43"/>
        <rect x="80" y="96" width="20" height="8" rx="2" fill="#ffd23f"/>
        <text x="90" y="118" text-anchor="middle" font-size="11" fill="#1b1340" stroke="none" font-weight="800">Rp</text>
      </g>`
  },
  "Kecoa Terbang Garang": {
    bg: "linear-gradient(135deg,#e6e1ff,#ffe0ec)",
    aura: "#6a3df0",
    tag: "Tak Terkalahkan di Dapur",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="56" cy="58" rx="20" ry="11" transform="rotate(-18 56 58)" fill="#c6b8ff" opacity="0.85"/>
        <ellipse cx="124" cy="58" rx="20" ry="11" transform="rotate(18 124 58)" fill="#c6b8ff" opacity="0.85"/>
        <ellipse cx="90" cy="82" rx="30" ry="26" fill="#6a3df0"/>
        <circle cx="80" cy="74" r="4.5" fill="#fff"/><circle cx="100" cy="74" r="4.5" fill="#fff"/>
        <circle cx="80" cy="74" r="2" fill="#1b1340" stroke="none"/><circle cx="100" cy="74" r="2" fill="#1b1340" stroke="none"/>
        <path d="M76 58 Q70 44 60 42 M104 58 Q110 44 120 42" fill="none" stroke="#1b1340" stroke-width="2.6"/>
        <path d="M78 95 Q90 102 102 95" fill="none"/>
        <path d="M66 100 L54 112 M90 108 L90 120 M114 100 L126 112" stroke="#1b1340" stroke-width="3"/>
      </g>`
  },
  "Capung Neon Kilat": {
    bg: "linear-gradient(135deg,#d9f6ff,#e6e1ff)",
    aura: "#4cc9ff",
    tag: "Kilatan Penari Angin",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="46" cy="60" rx="30" ry="10" transform="rotate(-12 46 60)" fill="#bdf2ff" opacity="0.8"/>
        <ellipse cx="134" cy="60" rx="30" ry="10" transform="rotate(12 134 60)" fill="#bdf2ff" opacity="0.8"/>
        <ellipse cx="46" cy="92" rx="26" ry="9" transform="rotate(12 46 92)" fill="#bdf2ff" opacity="0.6"/>
        <ellipse cx="134" cy="92" rx="26" ry="9" transform="rotate(-12 134 92)" fill="#bdf2ff" opacity="0.6"/>
        <rect x="82" y="46" width="16" height="62" rx="8" fill="#4cc9ff"/>
        <circle cx="90" cy="46" r="18" fill="#3ddbb0"/>
        <circle cx="82" cy="42" r="4.5" fill="#fff"/><circle cx="98" cy="42" r="4.5" fill="#fff"/>
        <circle cx="82" cy="42" r="2" fill="#1b1340" stroke="none"/><circle cx="98" cy="42" r="2" fill="#1b1340" stroke="none"/>
        <path d="M84 52 Q90 57 96 52" fill="none"/>
      </g>`
  },
  "Bebek Betawi Jagoan": {
    bg: "linear-gradient(135deg,#fff8cc,#e6fff2)",
    aura: "#ffd23f",
    tag: "Kwek Kwek Pemberani",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="90" cy="92" rx="38" ry="26" fill="#fff6cc"/>
        <circle cx="90" cy="58" r="27" fill="#ffeeb0"/>
        <circle cx="80" cy="54" r="4.5" fill="#1b1340"/><circle cx="100" cy="54" r="4.5" fill="#1b1340"/>
        <path d="M82 65 L98 65 L90 73 Z" fill="#ff9f43"/>
        <path d="M58 44 L44 34 M122 44 L136 34" stroke="#ff5fa2" stroke-width="4"/>
        <path d="M60 86 Q90 100 120 86" fill="none" stroke="#ffd23f" stroke-width="3"/>
      </g>`
  },
  "Kadal Gurun Santuy": {
    bg: "linear-gradient(135deg,#ffe9cc,#fff6e0)",
    aura: "#ff9f43",
    tag: "Woles Tapi Waspada",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M44 96 Q40 78 58 70 Q56 60 66 58" fill="none" stroke="#c9985a" stroke-width="8"/>
        <ellipse cx="90" cy="80" rx="36" ry="24" fill="#d9a96b"/>
        <circle cx="76" cy="70" r="7" fill="#fff"/><circle cx="104" cy="70" r="7" fill="#fff"/>
        <circle cx="76" cy="70" r="3" fill="#1b1340" stroke="none"/><circle cx="104" cy="70" r="3" fill="#1b1340" stroke="none"/>
        <path d="M80 92 Q90 97 100 92" fill="none"/>
        <path d="M66 62 L70 54 M114 62 L110 54" stroke="#1b1340" stroke-width="3"/>
      </g>`
  },
  "Tukang Bubur Gaib": {
    bg: "linear-gradient(135deg,#fff2cc,#ffe0ec)",
    aura: "#ffd23f",
    tag: "Lezat Menembus Dimensi",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M60 50 Q90 30 120 50 L124 60 H56 Z" fill="#f7f5ff"/>
        <ellipse cx="90" cy="86" rx="33" ry="29" fill="#f7f5ff"/>
        <circle cx="79" cy="82" r="4.5" fill="#1b1340"/><circle cx="101" cy="82" r="4.5" fill="#1b1340"/>
        <path d="M82 94 Q90 100 98 94" fill="none"/>
        <ellipse cx="90" cy="118" rx="26" ry="8" fill="#ff9f43"/>
        <ellipse cx="90" cy="114" rx="20" ry="5" fill="#fff6cc"/>
        <path d="M72 108 Q76 100 70 96 M108 108 Q104 100 110 96" fill="none" stroke="#c9c9c9" stroke-width="2.4" opacity="0.8"/>
      </g>`
  },
  "Semut Merah Overpower": {
    bg: "linear-gradient(135deg,#ffe2e2,#fff3cc)",
    aura: "#ff5fa2",
    tag: "Kecil Tapi Kuat Sekali",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <circle cx="90" cy="100" r="20" fill="#c0392b"/>
        <circle cx="90" cy="70" r="24" fill="#e74c3c"/>
        <circle cx="90" cy="46" r="15" fill="#e74c3c"/>
        <circle cx="83" cy="44" r="4" fill="#fff"/><circle cx="97" cy="44" r="4" fill="#fff"/>
        <circle cx="83" cy="44" r="1.8" fill="#1b1340" stroke="none"/><circle cx="97" cy="44" r="1.8" fill="#1b1340" stroke="none"/>
        <path d="M80 54 Q90 59 100 54" fill="none"/>
        <path d="M82 34 L74 24 M98 34 L106 24" stroke="#1b1340" stroke-width="3"/>
        <path d="M68 68 L50 60 M112 68 L130 60 M66 96 L46 100 M114 96 L134 100" stroke="#1b1340" stroke-width="3"/>
      </g>`
  },
  "Cicak Dinding Pendiam": {
    bg: "linear-gradient(135deg,#e2fff6,#eef2ff)",
    aura: "#3ddbb0",
    tag: "Diam-Diam Menghitung",
    svg: `
      <g stroke="#1b1340" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M46 100 Q60 108 74 100" fill="none" stroke="#9fe8d2" stroke-width="7"/>
        <path d="M134 100 Q120 108 106 100" fill="none" stroke="#9fe8d2" stroke-width="7"/>
        <ellipse cx="90" cy="84" rx="32" ry="22" fill="#9fe8d2"/>
        <circle cx="78" cy="76" r="7" fill="#fff"/><circle cx="102" cy="76" r="7" fill="#fff"/>
        <circle cx="78" cy="76" r="3" fill="#1b1340" stroke="none"/><circle cx="102" cy="76" r="3" fill="#1b1340" stroke="none"/>
        <path d="M82 94 Q90 98 98 94" fill="none"/>
        <path d="M90 62 L140 46" stroke="#9fe8d2" stroke-width="6"/>
      </g>`
  }
};

function getKhodamStageHtml(khodamName) {
  const vis = KHODAM_VISUALS[khodamName] || KHODAM_VISUALS["Macan Putih"];
  return `
    <div class="visual-stage stage-masuk" style="background:${vis.bg}" onclick="roarStage(this, event)" title="Klik untuk memanggil aura!">
      <div class="holo-sheen"></div>
      <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="tap-hint">✨ ${esc(vis.tag)}</span>
        <span class="tap-hint">👆 Ketuk Aura</span>
      </div>
      <div class="khodam-avatar-3d">
        <svg viewBox="0 0 180 132" width="175" height="128" class="mx-auto d-block khodam-avatar-spin3d" aria-hidden="true">
          <g class="aura-ring-cw">
            <circle cx="90" cy="72" r="54" fill="none" stroke="${vis.aura}" stroke-width="3.5" stroke-dasharray="10 7" opacity="0.8"/>
          </g>
          <g class="aura-ring-ccw">
            <circle cx="90" cy="72" r="45" fill="none" stroke="#1b1340" stroke-width="2" stroke-dasharray="4 8" opacity="0.35"/>
          </g>
          <g class="spirit-float">${vis.svg}</g>
          <g class="spark-pulse">
            <path d="M26 36 L29 43 L36 46 L29 49 L26 56 L23 49 L16 46 L23 43 Z" fill="#ffd23f" stroke="#1b1340" stroke-width="2"/>
            <path d="M152 34 L154 39 L159 41 L154 43 L152 48 L150 43 L145 41 L150 39 Z" fill="#ff5fa2" stroke="#1b1340" stroke-width="2"/>
          </g>
          <circle class="ambient-spark" cx="44" cy="90" r="2.2" fill="${vis.aura}"/>
          <circle class="ambient-spark" cx="136" cy="92" r="2" fill="#ffd23f" style="animation-delay:.5s"/>
          <circle class="ambient-spark" cx="90" cy="18" r="2.4" fill="#ff5fa2" style="animation-delay:1s"/>
          <circle class="ambient-spark" cx="60" cy="30" r="1.8" fill="#4cc9ff" style="animation-delay:1.5s"/>
        </svg>
        <div class="khodam-avatar-bayang"></div>
      </div>
    </div>`;
}

function renderSummonRitualHtml(initialMsg) {
  return `
    <div class="ritual-stage">
      <div class="ritual-3d-wrap">
        <svg class="ritual-rings" viewBox="0 0 180 150" aria-hidden="true">
          <g class="aura-ring-cw">
            <circle cx="90" cy="75" r="66" fill="none" stroke="#6a3df0" stroke-width="4" stroke-dasharray="12 8"/>
            <circle cx="90" cy="9" r="5" fill="#ffd23f" stroke="#1b1340" stroke-width="2"/>
            <circle cx="90" cy="141" r="5" fill="#ff5fa2" stroke="#1b1340" stroke-width="2"/>
          </g>
          <g class="aura-ring-ccw">
            <circle cx="90" cy="75" r="50" fill="none" stroke="#ff5fa2" stroke-width="3" stroke-dasharray="6 8"/>
          </g>
          <g class="orbit-rune"><text x="90" y="18" text-anchor="middle" font-size="13">✨</text></g>
          <g class="orbit-rune"><text x="156" y="100" text-anchor="middle" font-size="13">🪄</text></g>
        </svg>
        <div class="orb3d-scene">
          <div class="orb3d">
            <div class="orb3d-face orb3d-front">👻</div>
            <div class="orb3d-face orb3d-back">✨</div>
            <div class="orb3d-shine"></div>
          </div>
          <div class="orb3d-bayang"></div>
        </div>
      </div>
      <p class="fs-5 fw-bold mt-2 mb-0 text-center pesan-masuk" id="loadMsg">${esc(initialMsg)}</p>
      <div class="ritual-bar"><div class="ritual-bar-fill"></div></div>
    </div>`;
}

function renderKhodamRadarSvg(s1, s2, s3) {
  // 3 axes centered at (85, 86), radius 52: Top (-90deg), BottomRight (+30deg), BottomLeft (+150deg)
  const cx = 85, cy = 86, R = 50;
  const ang = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
  const pt = (val, i) => {
    const r = (Math.max(15, val) / 100) * R;
    return [cx + Math.cos(ang[i]) * r, cy + Math.sin(ang[i]) * r];
  };
  const outer = ang.map((_, i) => pt(100, i).map(v => v.toFixed(1)).join(",")).join(" ");
  const mid = ang.map((_, i) => pt(60, i).map(v => v.toFixed(1)).join(",")).join(" ");
  const p1 = pt(s1, 0), p2 = pt(s2, 1), p3 = pt(s3, 2);
  const poly = [p1, p2, p3].map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
  return `
    <div class="radar-card h-100">
      <div class="small fw-bold text-uppercase mb-1" style="letter-spacing:.04em">Grafik Aura</div>
      <svg viewBox="0 0 170 156" width="142" height="130" aria-label="Grafik Radar Kekuatan Khodam">
        <polygon points="${outer}" fill="#ffffff" stroke="#1b1340" stroke-width="2.5"/>
        <polygon points="${mid}" fill="none" stroke="#1b1340" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.45"/>
        ${ang.map((_, i) => {
    const end = pt(100, i);
    return `<line x1="${cx}" y1="${cy}" x2="${end[0].toFixed(1)}" y2="${end[1].toFixed(1)}" stroke="#1b1340" stroke-width="1.5" opacity="0.35"/>`;
  }).join("")}
        <polygon points="${poly}" fill="rgba(255, 95, 162, 0.42)" stroke="#6a3df0" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="${p1[0].toFixed(1)}" cy="${p1[1].toFixed(1)}" r="4.5" fill="#ff5fa2" stroke="#1b1340" stroke-width="2"/>
        <circle cx="${p2[0].toFixed(1)}" cy="${p2[1].toFixed(1)}" r="4.5" fill="#3ddbb0" stroke="#1b1340" stroke-width="2"/>
        <circle cx="${p3[0].toFixed(1)}" cy="${p3[1].toFixed(1)}" r="4.5" fill="#ffd23f" stroke="#1b1340" stroke-width="2"/>
        <text x="85" y="18" text-anchor="middle" font-size="11" font-weight="800" fill="#1b1340">⚡ ${s1}%</text>
        <text x="142" y="138" text-anchor="middle" font-size="11" font-weight="800" fill="#1b1340">🌟 ${s2}%</text>
        <text x="28" y="138" text-anchor="middle" font-size="11" font-weight="800" fill="#1b1340">🍀 ${s3}%</text>
      </svg>
    </div>`;
}

function renderWetonWheelSvg(w) {
  const circ = 2 * Math.PI * 50;
  return `
    <div class="visual-stage stage-masuk mb-3" style="background:linear-gradient(135deg,#e2fff5,#fff8db)" onclick="roarStage(this, event)">
      <div class="holo-sheen"></div>
      <div class="d-flex align-items-center justify-content-around gap-2 flex-wrap">
        <svg viewBox="0 0 140 140" width="122" height="122" aria-hidden="true">
          <g class="aura-ring-cw">
            <circle cx="70" cy="70" r="61" fill="none" stroke="#1b1340" stroke-width="2.5" stroke-dasharray="6 7" opacity="0.4"/>
            ${Array.from({ length: 12 }, (_, i) => {
      const a = i * 30, x1 = 70 + Math.cos(a * Math.PI / 180) * 56, y1 = 70 + Math.sin(a * Math.PI / 180) * 56;
      const x2 = 70 + Math.cos(a * Math.PI / 180) * 61, y2 = 70 + Math.sin(a * Math.PI / 180) * 61;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#1b1340" stroke-width="1.8" opacity="0.3"/>`;
    }).join("")}
          </g>
          <g class="spirit-float">
            ${[0, 72, 144, 216, 288].map(a => `<circle cx="${(70 + Math.cos(a * Math.PI / 180) * 61).toFixed(1)}" cy="${(70 + Math.sin(a * Math.PI / 180) * 61).toFixed(1)}" r="2.6" fill="#ffd23f" stroke="#1b1340" stroke-width="1.5"/>`).join("")}
          </g>
          <circle class="ambient-spark" cx="20" cy="50" r="2" fill="#3ddbb0"/>
          <circle class="ambient-spark" cx="122" cy="48" r="1.8" fill="#ff5fa2" style="animation-delay:.7s"/>
          <circle cx="70" cy="70" r="50" fill="#fff" stroke="#1b1340" stroke-width="3.5"/>
          <circle id="wetonArcFill" class="bond-ring-fill" cx="70" cy="70" r="50" fill="none" stroke="#3ddbb0" stroke-width="10"
            stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}"
            data-circ="${circ.toFixed(1)}" data-neptu="${w.neptu}" transform="rotate(-90 70 70)"/>
          <circle cx="70" cy="70" r="38" fill="#ffd23f" stroke="#1b1340" stroke-width="3"/>
          <text x="70" y="64" text-anchor="middle" font-size="11" font-weight="800" fill="#1b1340">NEPTU</text>
          <text x="70" y="85" text-anchor="middle" font-size="24" font-weight="800" fill="#1b1340" class="judul" id="wNeptuNum">0</text>
        </svg>
        <div class="text-center text-sm-start">
          <div class="tap-hint mb-2">🧭 Roda Neptu Jawa</div>
          <div class="hasil-besar judul">${esc(w.hari)} ${esc(w.pasaran)}</div>
          <span class="badge badge-neptu mt-1">Total Bobot ${w.neptu} / 18</span>
        </div>
      </div>
      <div class="d-flex justify-content-center gap-2 flex-wrap mt-2">
        ${["Legi", "Pahing", "Pon", "Wage", "Kliwon"].map(p => {
      const aktif = p === w.pasaran;
      return `<span class="tap-hint${aktif ? " pasaran-aktif" : ""}" style="opacity:${aktif ? 1 : 0.45}">${aktif ? "🌕" : "🌑"} ${p}</span>`;
    }).join("")}
      </div>
    </div>`;
}

const PALET_AVATAR = ["#ff5fa2", "#6a3df0", "#3ddbb0", "#4cc9ff", "#ffd23f", "#ff9f43"];
function avatarMini(nama, sisi) {
  const warna = PALET_AVATAR[hash(nama) % PALET_AVATAR.length];
  const huruf = esc((nama.trim()[0] || "?").toUpperCase());
  return `
    <div class="avatar-mini spirit-float" style="background:${warna};animation-delay:${sisi === "kanan" ? ".4s" : "0s"}">
      ${huruf}
    </div>`;
}
function renderBondGaugeSvg(n1, n2, persen, labelJodoh) {
  const circ = 2 * Math.PI * 44;
  const glowOpacity = (0.15 + (persen / 100) * 0.55).toFixed(2);
  const glowSize = (60 + persen * 0.5).toFixed(0);
  return `
    <div class="visual-stage stage-masuk mb-3" style="background:linear-gradient(135deg,#ffe5f1,#e6f6ff)" onclick="roarStage(this, event)">
      <div class="holo-sheen"></div>
      <div class="glow-skor" style="width:${glowSize}%;height:${glowSize}%;opacity:${glowOpacity}"></div>
      <div class="d-flex align-items-center justify-content-around gap-2 flex-wrap" style="position:relative;z-index:1">
        ${avatarMini(n1, "kiri")}
        <svg viewBox="0 0 120 120" width="106" height="106" aria-hidden="true">
          <g class="aura-ring-cw">
            <circle cx="60" cy="60" r="54" fill="none" stroke="#ff5fa2" stroke-width="2.5" stroke-dasharray="7 6" opacity="0.6"/>
          </g>
          <circle class="ambient-spark" cx="14" cy="40" r="2" fill="#ffd23f"/>
          <circle class="ambient-spark" cx="106" cy="100" r="1.8" fill="#6a3df0" style="animation-delay:.9s"/>
          <circle cx="60" cy="60" r="44" fill="#fff" stroke="#1b1340" stroke-width="3.5"/>
          <circle id="bondArcFill" class="bond-ring-fill" cx="60" cy="60" r="44" fill="none" stroke="#ff5fa2" stroke-width="10"
            stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}"
            data-circ="${circ.toFixed(1)}" data-pct="${persen}" transform="rotate(-90 60 60)"/>
          <text x="60" y="57" text-anchor="middle" font-size="19" font-weight="800" fill="#1b1340" class="judul" id="persenTxt">0%</text>
          <text x="60" y="75" text-anchor="middle" font-size="10.5" font-weight="800" fill="#6a3df0">${esc(labelJodoh)}</text>
        </svg>
        <div class="hati-denyut">💗</div>
        ${avatarMini(n2, "kanan")}
      </div>
      <div class="text-center mt-2">
        <div class="tap-hint mb-1">💘 Resonansi Dua Weton</div>
        <div class="fs-5 fw-bold mb-2">${n1} 💞 ${n2}</div>
        <div class="bar mx-auto" style="max-width:290px"><div id="barIsi"></div></div>
      </div>
    </div>`;
}

/* ---------- 3D Holo Tilt & Stage Click Interaction ---------- */
function bindHoloStages() {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  document.querySelectorAll(".visual-stage").forEach(stage => {
    stage.addEventListener("mousemove", e => {
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      stage.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      stage.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      stage.style.transform = `perspective(620px) rotateX(${-((y - 0.5) * 12).toFixed(2)}deg) rotateY(${((x - 0.5) * 12).toFixed(2)}deg) scale(1.01)`;
    });
    stage.addEventListener("mouseleave", () => {
      stage.style.transform = "";
    });
  });
}

function roarStage(el, ev) {
  SFX.roar();
  el.classList.remove("roar-pop");
  void el.offsetWidth;
  el.classList.add("roar-pop");
  if (ev) spawnBurst(ev.clientX, ev.clientY, 10);
}

function sparkHeroOrb(ev) {
  SFX.reveal();
  if (ev) spawnBurst(ev.clientX, ev.clientY, 14);
  toast("✨ Energi mistis Abaji sedang menyala!");
}

/* ---------- Hitung Weton (Mechanisms Preserved) ---------- */
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NEPTU_HARI = [5, 4, 3, 7, 8, 6, 9];
const PASARAN = ["Legi", "Pahing", "Pon", "Wage", "Kliwon"];
const NEPTU_PASARAN = [5, 9, 7, 4, 8];

function hitungWeton(tglStr) {
  const [y, m, d] = tglStr.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const hari = new Date(utc).getUTCDay();
  const days = Math.floor(utc / 86400000);
  const pas = (((days + 3) % 5) + 5) % 5;
  return {
    hari: HARI[hari],
    pasaran: PASARAN[pas],
    nh: NEPTU_HARI[hari],
    np: NEPTU_PASARAN[pas],
    neptu: NEPTU_HARI[hari] + NEPTU_PASARAN[pas]
  };
}

const WATAK = {
  7: "Pendiam, hati-hati, dan suka menyendiri. Punya kepekaan batin yang kuat.",
  8: "Pekerja keras dan teguh pendirian, tapi kadang terlalu serius.",
  9: "Luwes dalam bergaul, mudah mendapat simpati, dan murah hati.",
  10: "Tegas dan berani mengambil keputusan. Cocok jadi pemimpin.",
  11: "Cerdas, pandai berbicara, dan berjiwa seni.",
  12: "Sabar, tekun, dan setia. Rezeki mengalir lewat kerja keras.",
  13: "Mandiri, ulet, dan tidak mudah menyerah.",
  14: "Berwibawa dan disegani. Hati-hati dengan emosi yang meledak.",
  15: "Penuh semangat, dermawan, dan disukai banyak orang.",
  16: "Pemikir yang tajam dan jarang kekurangan akal.",
  17: "Rejeki lancar, pandai mengatur keuangan, dan tenang.",
  18: "Berjiwa besar, bijaksana, dan menjadi tempat bertanya orang lain."
};

function cekWeton(e) {
  e.preventDefault();
  SFX.reveal();
  const nama = esc(document.getElementById("wNama").value.trim());
  const w = hitungWeton(document.getElementById("wTgl").value);
  const id = buatId();
  const terkunci = `
      ${renderWetonWheelSvg(w)}
      <div class="row g-2 text-center mb-3">
        <div class="col-6"><div class="kotak"><small>${w.hari}</small><div class="fs-4 fw-bold">${w.nh}</div></div></div>
        <div class="col-6"><div class="kotak"><small>${w.pasaran}</small><div class="fs-4 fw-bold">${w.np}</div></div></div>
      </div>
      <div class="kotak mt-2"><b>Watak:</b> ${WATAK[w.neptu] || "-"}</div>`;
  popup(
    "Weton " + nama,
    kunciHtml(id, "weton", nama, terkunci),
    `Weton ${nama}: detail terkunci. Minta izin pemilik untuk membukanya.`
  );
  setTimeout(() => {
    const arc = document.getElementById("wetonArcFill");
    if (arc) {
      const c = parseFloat(arc.dataset.circ);
      const n = parseFloat(arc.dataset.neptu);
      arc.style.strokeDashoffset = (c * (1 - Math.min(1, n / 18))).toFixed(1);
    }
    countUp("wNeptuNum", w.neptu, "");
  }, 150);
  return false;
}

/* ---------- Cek Khodam (Mechanisms Preserved) ---------- */
const KHODAM_LOKAL = [
  "Macan Putih", "Naga Samudra", "Kucing Oren Bijak", "Garuda Emas",
  "Harimau Loreng", "Kuntilanak Jadul", "Elang Hitam", "Nasi Goreng Sakti",
  "Kuda Lumping", "Burung Hantu Malam", "Singa Padang Pasir", "Ular Kobra Cahaya",
  "Kerbau Bule", "Panda Kungfu", "Ayam Jago Merah", "Gajah Mada Kecil",
  "Tuyul Kecil Rajin Nabung", "Kecoa Terbang Garang", "Capung Neon Kilat",
  "Bebek Betawi Jagoan", "Kadal Gurun Santuy", "Tukang Bubur Gaib",
  "Semut Merah Overpower", "Cicak Dinding Pendiam"
];

function hash(s) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

async function cekKhodam(e) {
  e.preventDefault();
  const btn = document.getElementById("kBtn");
  const nama = document.getElementById("kNama").value.trim();
  const tgl = document.getElementById("kTgl").value;
  const msgs = [
    "Membuka mata batin...",
    "Memanggil penunggu namamu...",
    "Mengintip alam gaib...",
    "Eh kayaknya ada yang nyahut...",
    "Jangan kedip, hampir muncul...",
    "Hampir ketemu..."
  ];
  let i = 0;
  btn.disabled = true;
  SFX.summon();

  popup("Sabar ya...", renderSummonRitualHtml(msgs[0]), "", false);
  const iv = setInterval(() => {
    const m = document.getElementById("loadMsg");
    if (m) {
      m.textContent = msgs[++i % msgs.length];
      m.classList.remove("pesan-masuk");
      void m.offsetWidth;
      m.classList.add("pesan-masuk");
    }
    SFX.tick();
  }, 700);

  await new Promise(r => setTimeout(r, 2400));
  clearInterval(iv);
  btn.disabled = false;

  const khodam = KHODAM_LOKAL[hash(nama.toLowerCase() + tgl) % KHODAM_LOKAL.length];
  const st = [["⚡ Kesaktian", "a"], ["🌟 Kharisma", "b"], ["🍀 Hoki", "c"]].map(
    ([l, k], idx) => [l, 40 + hash(nama + k + tgl) % 61, idx]
  );

  SFX.reveal();
  const id = buatId();
  const terkunci = `
      <div class="mb-3">${getKhodamStageHtml(khodam)}</div>
      <div class="text-center mb-3">
        <p class="mb-1 small fw-bold text-secondary">Khodam yang menyertai ${esc(nama)}:</p>
        <div class="hasil-besar judul">${esc(String(khodam))}</div>
      </div>
      <div class="row g-2 align-items-stretch mb-2">
        <div class="col-12 col-sm-7 d-flex flex-column justify-content-center gap-2">
          ${st.map(([l, v, idx]) => {
      const cls = idx === 1 ? "bar-mint" : (idx === 2 ? "bar-kuning" : "");
      return `
              <div class="stat-row" style="animation-delay:${idx * 90}ms">
                <div class="d-flex justify-content-between small fw-bold mb-1">
                  <span>${l}</span>
                  <span id="kStatNum${idx}">0%</span>
                </div>
                <div class="bar"><div class="statisi ${cls}" data-w="${v}"></div></div>
              </div>`;
    }).join("")}
        </div>
        <div class="col-12 col-sm-5">
          ${renderKhodamRadarSvg(st[0][1], st[1][1], st[2][1])}
        </div>
      </div>`;
  popup(
    "Khodam " + nama,
    kunciHtml(id, "khodam", nama, terkunci) + `
      <div class="text-center mt-3">
        <button class="btn btn-outline-light" onclick="modal.hide();document.getElementById('kNama').select()">🔁 Cek nama lain</button>
      </div>
      <p class="small mt-2 mb-0 text-center text-secondary">Hanya untuk hiburan.</p>`,
    `Khodam ${nama}: penjelasan terkunci. Minta izin pemilik untuk membukanya.`
  );

  setTimeout(() => {
    document.querySelectorAll(".statisi").forEach(el => { el.style.width = el.dataset.w + "%"; });
    st.forEach(([, v, idx]) => countUp(`kStatNum${idx}`, v));
  }, 150);
  return false;
}

/* ---------- Kecocokan Pasangan (Mechanisms Preserved) ---------- */
const JODOH = {
  1: ["Pegat", "Rawan berpisah. Butuh banyak mengalah dan komunikasi.", 30],
  2: ["Ratu", "Salah satu dihormati; rumah tangga berwibawa dan disegani.", 85],
  3: ["Jodoh", "Saling melengkapi dan mudah sepaham. Cocok.", 90],
  4: ["Topo", "Awal berat, akhirnya bahagia setelah melewati ujian bersama.", 70],
  5: ["Tinari", "Rezeki dan kebahagiaan berlimpah. Sangat baik.", 95],
  6: ["Padu", "Sering berselisih, tetapi mudah berdamai.", 60],
  7: ["Sujanan", "Rawan godaan pihak ketiga. Jaga kepercayaan.", 40],
  8: ["Pesthi", "Rukun, tenteram, dan awet hingga tua.", 100]
};

function faktorAnak(a, b) {
  if (a === 1 && b === 1) return [-8, "Sama-sama sulung: dua pemimpin, perlu saling mengalah."];
  if (a === b) return [-3, "Urutan anak sama: sifat mirip, kadang bentrok."];
  if ((a + b) % 2 === 1) return [5, "Urutan anak berbeda (ganjil-genap): saling menyeimbangkan."];
  return [2, "Urutan anak berbeda: cukup serasi."];
}

function cekPasangan(e) {
  e.preventDefault();
  SFX.reveal();
  const g = id => document.getElementById(id).value;
  const n1 = esc(g("p1Nama").trim());
  const n2 = esc(g("p2Nama").trim());
  const a1 = +g("p1Anak");
  const a2 = +g("p2Anak");
  const w1 = hitungWeton(g("p1Tgl"));
  const w2 = hitungWeton(g("p2Tgl"));
  const total = w1.neptu + w2.neptu;
  const sisa = total % 9 || 8;
  const [nama, arti, skor] = JODOH[sisa];
  const [mod, ketAnak] = faktorAnak(a1, a2);
  const persen = Math.max(5, Math.min(100, skor + mod));
  const id = buatId();
  const terkunci = `
      ${renderBondGaugeSvg(n1, n2, persen, nama)}
      <div class="row g-2 text-center mb-3">
        <div class="col-6"><div class="kotak"><small>${n1}</small><div class="fw-bold">${w1.hari} ${w1.pasaran}</div><small>Neptu ${w1.neptu}</small></div></div>
        <div class="col-6"><div class="kotak"><small>${n2}</small><div class="fw-bold">${w2.hari} ${w2.pasaran}</div><small>Neptu ${w2.neptu}</small></div></div>
      </div>
      <div class="kotak mb-2"><b>${w1.neptu} + ${w2.neptu} = ${total}</b> → sisa bagi 9: <b>${nama}</b></div>
      <div class="kotak mb-2">${arti}</div>
      <div class="kotak"><b>Anak ke-${a1} &amp; ke-${a2}:</b> ${ketAnak}</div>`;
  popup(
    "Kecocokan Pasangan",
    kunciHtml(id, "jodoh", n1 + " & " + n2, terkunci),
    `${n1} & ${n2}: detail terkunci. Minta izin pemilik untuk membukanya.`
  );

  setTimeout(() => {
    const b = document.getElementById("barIsi");
    if (b) b.style.width = persen + "%";
    const arc = document.getElementById("bondArcFill");
    if (arc) {
      const c = parseFloat(arc.dataset.circ);
      arc.style.strokeDashoffset = (c * (1 - persen / 100)).toFixed(1);
    }
    countUp("persenTxt", persen);
  }, 150);
  return false;
}

/* ---------- Utilitas Interaktif & Canvas ---------- */
function toast(t) {
  const el = document.getElementById("toast");
  el.textContent = t;
  el.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("show"), 2200);
}

function salin() {
  const t = teksHasil + " — via Abaji";
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
    .then(() => { SFX.pop(); toast("Hasil disalin! 📋"); })
    .catch(() => toast("Gagal menyalin 😢"));
}

function countUp(id, target, suffix = "%") {
  const el = document.getElementById(id);
  if (!el) return;
  let n = 0;
  const iv = setInterval(() => {
    n += Math.max(1, Math.round(target / 26));
    if (n >= target) {
      n = target;
      clearInterval(iv);
    }
    el.textContent = n + suffix;
  }, 30);
}

function step(id, d) {
  SFX.tick();
  const el = document.getElementById(id);
  el.value = Math.min(20, Math.max(1, (+el.value || 1) + d));
}

function prev(a, b) {
  const v = document.getElementById(a).value;
  const o = document.getElementById(b);
  if (!v) { o.innerHTML = ""; return; }
  const w = hitungWeton(v);
  o.innerHTML = `<span>🗓️ ${w.hari} ${w.pasaran} · neptu ${w.neptu}</span>`;
}

[["kTgl", "kPrev"], ["wTgl", "wPrev"], ["p1Tgl", "p1Prev"], ["p2Tgl", "p2Prev"]].forEach(([a, b]) =>
  document.getElementById(a).addEventListener("input", () => prev(a, b))
);

function tukar() {
  SFX.pop();
  ["Nama", "Tgl", "Anak"].forEach(f => {
    const x = document.getElementById("p1" + f);
    const y = document.getElementById("p2" + f);
    [x.value, y.value] = [y.value, x.value];
  });
  prev("p1Tgl", "p1Prev");
  prev("p2Tgl", "p2Prev");
  toast("Posisi ditukar 🔀");
}

const nowDate = new Date();
const iso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}-${String(nowDate.getDate()).padStart(2, "0")}`;
const wh = hitungWeton(iso);
document.getElementById("hariIni").textContent = `Hari ini: ${wh.hari} ${wh.pasaran} 🌞`;

function pakaiHariIni() {
  SFX.pop();
  const el = document.getElementById("wTgl");
  el.value = iso;
  prev("wTgl", "wPrev");
  toast("Tanggal hari ini terisi 📍");
}

function spawnBurst(cx, cy, count = 6, emojiList) {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const em = emojiList || ["✨", "💖", "⭐", "🔮", "🎉"];
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "burst";
    s.textContent = em[Math.floor(Math.random() * em.length)];
    const ang = Math.random() * 6.28;
    const d = 42 + Math.random() * 54;
    s.style.left = cx + "px";
    s.style.top = cy + "px";
    s.style.setProperty("--dx", Math.cos(ang) * d + "px");
    s.style.setProperty("--dy", Math.sin(ang) * d + "px");
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 850);
  }
}

document.addEventListener("click", e => {
  if (e.target.closest(".visual-stage") || e.target.closest(".hero-orb-btn")) return;
  spawnBurst(e.clientX, e.clientY, 6);
});

document.querySelectorAll(".menu-kartu").forEach(k => {
  k.addEventListener("mousemove", e => {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const r = k.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    k.style.transition = "none";
    k.style.transform = `perspective(700px) rotateX(${-y * 14}deg) rotateY(${x * 14}deg) translateY(-6px)`;
  });
  k.addEventListener("mouseleave", () => {
    k.style.transition = "";
    k.style.transform = "";
  });
});

/* ---------- Interactive Mystical Stardust Canvas ---------- */
(() => {
  const canvas = document.getElementById("bgCanvas");
  if (!canvas || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  const pointer = { x: -999, y: -999 };
  let dots = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = Math.min(48, Math.max(22, Math.floor((canvas.width * canvas.height) / 26000)));
    dots = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.5 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      c: Math.random() > 0.5 ? "rgba(255,210,63,0.45)" : "rgba(255,255,255,0.38)"
    }));
  }

  window.addEventListener("mousemove", e => { pointer.x = e.clientX; pointer.y = e.clientY; });
  window.addEventListener("resize", resize);
  resize();

  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < dots.length; i++) {
      const p = dots[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 130 && dist > 1) {
        p.x += (dx / dist) * 0.85;
        p.y += (dy / dist) * 0.85;
        ctx.strokeStyle = `rgba(255, 210, 63, ${(1 - dist / 130) * 0.35})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(pointer.x, pointer.y);
        ctx.stroke();
      }

      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
