const form = $('rent');
const submitButton = form.querySelector('button[type="submit"]');
const message = $('rent-message');
let kendaraanTerpilih = null;

form.addEventListener('submit', event => {
  event.preventDefault();

  if (!kendaraanTerpilih) {
    message.textContent = 'Data kendaraan masih dimuat. Tunggu sebentar lalu coba lagi.';
    return;
  }
  if (!form.reportValidity()) return;

  const pesanan = ringkasanPesanan();
  if (!pesanan) {
    message.textContent = 'Periksa tanggal dan durasi sewa Anda.';
    return;
  }

  sessionStorage.setItem('rentrideDraft', JSON.stringify(pesanan));
  if (!currentUser()) {
    location.href = '/login.html?next=booking.html';
    return;
  }
  location.href = '/booking.html';
});
form.addEventListener('input', perbaruiRingkasan);

function ringkasanPesanan() {
  const hari = Number($('days').value);
  const mulai = $('start').value;
  if (!mulai || !Number.isInteger(hari) || hari < 1 || hari > 30) return null;

  const selesai = new Date(`${mulai}T00:00:00`);
  selesai.setDate(selesai.getDate() + hari);
  return {
    id: kendaraanTerpilih.id,
    name: kendaraanTerpilih.name,
    start: mulai,
    end: dateLocal(selesai),
    days: hari,
    total: kendaraanTerpilih.price * hari
  };
}

function perbaruiRingkasan() {
  const pesanan = kendaraanTerpilih && ringkasanPesanan();
  $('end').textContent = pesanan ? pesanan.end : '-';
  $('total').textContent = pesanan ? rupiah(pesanan.total) : '-';
}

vehiclesReady.then(() => {
  if (window.vehicleLoadError) {
    $('info').textContent = 'Data kendaraan gagal dimuat. Pastikan server dan database aktif, lalu muat ulang halaman.';
    form.hidden = true;
    return;
  }

  kendaraanTerpilih = vehicles.find(item => item.id === new URLSearchParams(location.search).get('id'));
  if (!kendaraanTerpilih) {
    $('info').textContent = 'Kendaraan tidak ditemukan. Silakan pilih dari katalog.';
    form.hidden = true;
    return;
  }

  const v = kendaraanTerpilih;
  $('info').innerHTML = `${vehicleArt(v)}<h2>${escapeHtml(v.name)}</h2><span class="badge">Tersedia</span><div class="specs"><div><i data-lucide="users"></i><small>Kapasitas</small>${v.seats} penumpang</div><div><i data-lucide="car-front"></i><small>Jenis</small>${v.type === 'Motor' ? 'Motor ' + escapeHtml(v.detail) : 'Mobil'}</div><div><i data-lucide="map-pin"></i><small>Tahun · Plat</small>${v.year} · ${escapeHtml(v.id)}</div><div><i data-lucide="calendar-days"></i><small>Durasi</small>1–30 hari</div></div><div class="price">${rupiah(v.price)}/hari</div>`;
  const hariIni = dateLocal(new Date());
  $('start').min = hariIni;
  $('start').value = hariIni;
  submitButton.disabled = false;
  submitButton.textContent = 'Lanjut Pemesanan →';
  perbaruiRingkasan();
  refreshIcons();
}).catch(() => {
  $('info').textContent = 'Data kendaraan gagal dimuat. Pastikan server dan database aktif, lalu muat ulang halaman.';
  form.hidden = true;
});