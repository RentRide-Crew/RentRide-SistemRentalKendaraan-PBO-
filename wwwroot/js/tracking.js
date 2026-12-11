// ====== PENGATURAN ======
if (typeof L === 'undefined') {
  const peta = document.getElementById('peta');
  if (peta) peta.innerHTML = '<p style="padding:24px;color:#94a3b8">Peta tidak dapat dimuat. Periksa koneksi internet untuk Leaflet.</p>';
  throw new Error('Leaflet belum tersedia');
}
const PUSAT_PETA = [-6.9175, 107.6191]; // Bandung
const SIM_FACTOR = 25;                  // makin besar, kendaraan makin cepat terlihat

// ====== DATA ARMADA (ganti plat/rute sesuai kebutuhan) ======
const armada = [
  {
    id: 1, nama: 'Toyota Avanza', plat: 'D 1234 RR', ikon: '🚗', maks: 55,
    rute: [[-6.9218,107.6071],[-6.9147,107.6098],[-6.9021,107.6186],[-6.8957,107.6338],[-6.9100,107.6350],[-6.9218,107.6071]]
  },
  {
    id: 2, nama: 'Honda Vario 160', plat: 'D 5678 RR', ikon: '🏍️', maks: 60,
    rute: [[-6.9330,107.6040],[-6.9250,107.6190],[-6.9180,107.6330],[-6.9260,107.6420],[-6.9370,107.6250],[-6.9330,107.6040]]
  },
  {
    id: 3, nama: 'Honda Brio', plat: 'D 9012 RR', ikon: '🚙', maks: 50,
    rute: [[-6.9000,107.6000],[-6.9080,107.6160],[-6.9140,107.6280],[-6.9050,107.6400],[-6.8950,107.6200],[-6.9000,107.6000]]
  }
];

// ====== STATE ======
armada.forEach(v => {
  v.pos = v.rute[0].slice();
  v.idx = 1;
  v.speed = 0;
  v.jarak = 0;       // km
  v.trail = [v.pos.slice()];
});

let berjalan = false;
let timer = null;
let terpilihId = armada[0].id;

// ====== ELEMEN ======
const elDaftar  = document.getElementById('daftar-armada');
const elDetail  = document.getElementById('detail-kendaraan');
const elBtn     = document.getElementById('btn-simulasi');
const elArmada  = document.getElementById('stat-armada');
const elGerak   = document.getElementById('stat-gerak');
const elHenti   = document.getElementById('stat-henti');
const elStatus  = document.getElementById('stat-status');
const elDot     = document.getElementById('stat-dot');

// ====== PETA (tema gelap) ======
const peta = L.map('peta', { zoomControl: true }).setView(PUSAT_PETA, 13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19
}).addTo(peta);

// Marker + jejak untuk tiap kendaraan
armada.forEach(v => {
  v.marker = L.marker(v.pos, {
    icon: L.divIcon({
      className: '',
      html: '<div class="tk-marker" id="mk-' + v.id + '">' + v.ikon + '</div>',
      iconSize: [42, 42],
      iconAnchor: [21, 21]
    })
  }).addTo(peta);

  v.marker.on('click', () => pilih(v.id, false));
  v.garis = L.polyline([v.pos], { color: '#3b82f6', weight: 3, opacity: 0.7 }).addTo(peta);
});

// ====== UTIL ======
function acak(min, max) { return Math.random() * (max - min) + min; }

function perbaruiStatistik() {
  const gerak = armada.filter(v => v.speed > 0).length;
  elArmada.textContent = armada.length;
  elGerak.textContent  = gerak;
  elHenti.textContent  = armada.length - gerak;
  elStatus.textContent = berjalan ? 'Live' : 'Siap';
  elDot.className = 'tk-dot' + (berjalan ? ' tk-live' : '');
}

function renderDaftar() {
  elDaftar.innerHTML = armada.map(v => {
    const gerak = v.speed > 0;
    return (
      '<div class="tk-item' + (v.id === terpilihId ? ' tk-pilih' : '') + '" data-id="' + v.id + '">' +
        '<div class="tk-item-ikon">' + v.ikon + '</div>' +
        '<div class="tk-item-info">' +
          '<p class="tk-item-nama">' + v.nama + '</p>' +
          '<p class="tk-item-meta">' + v.plat + ' · ' + Math.round(v.speed) + ' km/j</p>' +
        '</div>' +
        '<span class="tk-badge' + (gerak ? ' tk-b-gerak' : '') + '">' + (gerak ? 'Bergerak' : 'Berhenti') + '</span>' +
      '</div>'
    );
  }).join('');
}

function renderDetail() {
  const v = armada.find(a => a.id === terpilihId);
  if (!v) {
    elDetail.innerHTML = '<p class="tk-detail-kosong">Pilih kendaraan untuk melihat detail.</p>';
    return;
  }
  const persen = Math.min(100, (v.speed / v.maks) * 100);
  elDetail.innerHTML =
    '<div class="tk-detail-baris"><span>Kendaraan</span><span>' + v.nama + '</span></div>' +
    '<div class="tk-detail-baris"><span>Plat nomor</span><span>' + v.plat + '</span></div>' +
    '<div class="tk-detail-baris"><span>Kecepatan</span><span>' + Math.round(v.speed) + ' km/j</span></div>' +
    '<div class="tk-detail-baris"><span>Koordinat</span><span>' + v.pos[0].toFixed(4) + ', ' + v.pos[1].toFixed(4) + '</span></div>' +
    '<div class="tk-detail-baris"><span>Jarak tempuh</span><span>' + v.jarak.toFixed(2) + ' km</span></div>' +
    '<div class="tk-bar"><div class="tk-bar-isi" style="width:' + persen + '%"></div></div>';
}

function perbaruiMarker() {
  armada.forEach(v => {
    const el = document.getElementById('mk-' + v.id);
    if (!el) return;
    el.classList.toggle('tk-gerak', v.speed > 0);
    el.classList.toggle('tk-terpilih', v.id === terpilihId);
  });
}

function pilih(id, geserPeta) {
  terpilihId = id;
  const v = armada.find(a => a.id === id);
  if (geserPeta && v) peta.flyTo(v.pos, 15, { duration: 0.8 });
  renderDaftar();
  renderDetail();
  perbaruiMarker();
}

// Klik pada daftar armada
elDaftar.addEventListener('click', e => {
  const item = e.target.closest('.tk-item');
  if (item) pilih(Number(item.dataset.id), true);
});

// ====== SIMULASI ======
function langkah() {
  armada.forEach(v => {
    // kecepatan naik-turun sedikit supaya terasa hidup
    v.speed = Math.max(20, Math.min(v.maks, (v.speed || 30) + acak(-6, 6)));

    const target = v.rute[v.idx];
    const dLat = target[0] - v.pos[0];
    const dLng = target[1] - v.pos[1];
    const jarakDeg = Math.hypot(dLat, dLng);
    const stepDeg = (v.speed / 3600) * SIM_FACTOR / 111; // derajat per detik

    if (jarakDeg <= stepDeg) {
      v.pos = target.slice();
      v.idx = (v.idx + 1) % v.rute.length;
      v.jarak += jarakDeg * 111;
    } else {
      v.pos = [v.pos[0] + (dLat / jarakDeg) * stepDeg, v.pos[1] + (dLng / jarakDeg) * stepDeg];
      v.jarak += stepDeg * 111;
    }

    v.trail.push(v.pos.slice());
    if (v.trail.length > 80) v.trail.shift();

    v.marker.setLatLng(v.pos);
    v.garis.setLatLngs(v.trail);
  });

  renderDaftar();
  renderDetail();
  perbaruiMarker();
  perbaruiStatistik();
}

function mulai() {
  if (berjalan) return;
  berjalan = true;
  elBtn.textContent = 'Hentikan Simulasi';
  elBtn.classList.add('tk-stop');
  timer = setInterval(langkah, 1000);
  langkah();
}

function berhenti() {
  berjalan = false;
  clearInterval(timer);
  armada.forEach(v => { v.speed = 0; });
  elBtn.textContent = 'Mulai Simulasi';
  elBtn.classList.remove('tk-stop');
  renderDaftar();
  renderDetail();
  perbaruiMarker();
  perbaruiStatistik();
}

elBtn.addEventListener('click', () => (berjalan ? berhenti() : mulai()));

// ====== TAMPILAN AWAL ======
renderDaftar();
renderDetail();
perbaruiMarker();
perbaruiStatistik();