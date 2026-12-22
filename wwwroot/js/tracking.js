document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) lucide.createIcons();
});

const el = id => document.getElementById(id);
const kunci = prompt('Kunci admin:') || '';

const map = L.map('map').setView([-6.9147, 107.6098], 13);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19
}).addTo(map);

setTimeout(() => map.invalidateSize(), 200);

const markers = {};
let selected = null;
let data = [];

const online = v => v.detik !== null && v.detik <= 15;
const bergerak = v => online(v) && v.kecepatan > 3;
const keadaan = v => !online(v) ? 'Offline' : bergerak(v) ? 'Bergerak' : 'Berhenti';
const isMotor = v => /(vario|nmax|pcx|beat|scoopy|aerox|vespa|mio|cbr|ninja|zx|motor)/i.test(v.nama || '');

function render() {
  const fleetEl = el('fleet');
  fleetEl.innerHTML = '';

  if (data.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = 'Belum ada data armada.';
    fleetEl.append(empty);
  }

  data.forEach(v => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fleet' + (selected === v.id ? ' active' : '');

    const nama = document.createElement('strong');
    nama.textContent = v.nama;

    const info = document.createElement('small');
    info.textContent = `${v.plat} · ${keadaan(v)}`;

    b.append(nama, info);
    b.onclick = () => {
      selected = v.id;
      if (markers[v.id] && v.lat !== null && v.lng !== null) {
        map.flyTo([v.lat, v.lng], 16);
        markers[v.id].openPopup();
      }
      render();
    };
    fleetEl.append(b);
  });

  const v = data.find(x => x.id === selected);
  el('location').textContent = !v
    ? 'Pilih kendaraan.'
    : v.lat === null || v.lng === null
      ? `${v.nama}: belum ada lokasi.`
      : `${v.nama} | ${v.lat.toFixed(5)}, ${v.lng.toFixed(5)} | ${Math.round(v.kecepatan)} km/j | update ${v.detik} detik lalu`;

  const jumlahBergerak = data.filter(bergerak).length;
  const jumlahBerhenti = data.filter(v => online(v) && !bergerak(v)).length;
  el('total').textContent = data.length;
  el('moving').textContent = jumlahBergerak;
  el('stopped').textContent = jumlahBerhenti;
}

async function muat() {
  try {
    const res = await fetch('/api/tracking', { headers: { 'X-Kunci': kunci } });
    if (!res.ok) {
      el('status').textContent = res.status === 401 ? 'Kunci salah' : 'Error';
      return;
    }

    data = await res.json();
    data.forEach(v => {
      if (v.lat === null || v.lng === null) return;
      const posisi = [v.lat, v.lng];
      if (!markers[v.id]) {
        markers[v.id] = L.marker(posisi, {
          icon: L.divIcon({
            className: 'gps-marker',
            html: isMotor(v) ? '🏍️' : '🚘',
            iconSize: [36, 36],
            iconAnchor: [18, 18]
          })
        }).addTo(map).bindPopup(`${v.nama} · ${v.plat}`);
      } else {
        markers[v.id].setLatLng(posisi);
      }
    });

    el('status').textContent = 'Aktif';
    render();
  } catch {
    el('status').textContent = 'Terputus';
  }
}

muat();
setInterval(muat, 3000);

(function setupGpsShortcut() {
  const shareBtn = el('gpsShareBtn');
  const modal = el('gpsModal');
  const closeBtn = el('gpsCloseBtn');
  const urlInput = el('gpsUrlInput');
  const copyBtn = el('gpsCopyBtn');
  const localHint = el('gpsLocalHint');
  const qrImg = el('gpsQrImg');
  const qrError = el('gpsQrError');

  if (!shareBtn || !modal) return;

  const defaultUrl = new URL('kirim.html', window.location.href).href;
  let qrTimer = null;

  function renderQr(rawUrl) {
    const url = rawUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      qrImg.style.display = 'none';
      qrError.hidden = false;
      return;
    }
    qrError.hidden = true;
    qrImg.style.display = 'block';
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
  }

  qrImg.addEventListener('error', () => {
    qrImg.style.display = 'none';
    qrError.hidden = false;
  });

  shareBtn.addEventListener('click', () => {
    if (!urlInput.value.trim()) urlInput.value = defaultUrl;
    const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol !== 'https:';
    localHint.hidden = !isLocal;
    renderQr(urlInput.value);
    modal.hidden = false;
  });

  urlInput.addEventListener('input', () => {
    clearTimeout(qrTimer);
    qrTimer = setTimeout(() => renderQr(urlInput.value), 350);
  });

  copyBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      urlInput.select();
      document.execCommand('copy');
    }
    const labelAsli = copyBtn.textContent;
    copyBtn.textContent = 'Tersalin!';
    setTimeout(() => { copyBtn.textContent = labelAsli; }, 1500);
  });

  const tutup = () => { modal.hidden = true; };
  closeBtn.addEventListener('click', tutup);
  modal.addEventListener('click', e => {
    if (e.target === modal) tutup();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modal.hidden) tutup();
  });
})();