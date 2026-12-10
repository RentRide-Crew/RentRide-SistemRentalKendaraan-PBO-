const draftText = sessionStorage.getItem('rentrideDraft');
const draft = draftText ? JSON.parse(draftText) : null;
const user = currentUser();

const pesanan = draft ? {
  id: 'ORD-' + Date.now(),
  platNomor: draft.id,
  kendaraan: draft.name,
  tanggalMulai: draft.start,
  lamaHari: draft.days,
  total: draft.total
} : null;

if (!pesanan) {
  const notice = document.getElementById('payment-detail');
  if (notice) notice.innerHTML = '<p class="hint">Pesanan belum tersedia. Silakan pilih kendaraan dan tanggal sewa terlebih dahulu.</p>';
  document.getElementById('metode').disabled = true;
  document.getElementById('btn-pesan').disabled = true;
} else if (!user) {
  location.href = 'login.html?next=booking.html';
} else {
  const kendaraanJudul = document.createElement('h2');
  kendaraanJudul.textContent = pesanan.kendaraan;
  const ringkasan = document.createElement('p');
  ringkasan.className = 'hint';
  ringkasan.textContent = `${pesanan.tanggalMulai} · ${pesanan.lamaHari} hari`;
  document.querySelector('.card')?.prepend(ringkasan, kendaraanJudul);
}

// ====== DAFTAR BANK & E-WALLET (ganti nomor dengan milik Anda) ======
const daftarBank = [
  { kode: 'bca',     nama: 'BCA',     nomor: '1234567890',    atasNama: 'RentRide' },
  { kode: 'bni',     nama: 'BNI',     nomor: '0987654321',    atasNama: 'RentRide' },
  { kode: 'bri',     nama: 'BRI',     nomor: '112233445566',  atasNama: 'RentRide' },
  { kode: 'mandiri', nama: 'Mandiri', nomor: '1300012345678', atasNama: 'RentRide' }
];

const daftarEwallet = [
  { kode: 'gopay',     nama: 'GoPay',     nomor: '081234567890', atasNama: 'RentRide' },
  { kode: 'ovo',       nama: 'OVO',       nomor: '081234567890', atasNama: 'RentRide' },
  { kode: 'dana',      nama: 'DANA',      nomor: '081234567890', atasNama: 'RentRide' },
  { kode: 'shopeepay', nama: 'ShopeePay', nomor: '081234567890', atasNama: 'RentRide' }
];

// ====== ELEMEN ======
const selectMetode = document.getElementById('metode');
const subWrap      = document.getElementById('sub-wrap');
const subLabel     = document.getElementById('sub-label');
const selectSub    = document.getElementById('sub-metode');
const detail       = document.getElementById('payment-detail');
const btnPesan     = document.getElementById('btn-pesan');

function rupiah(angka) {
  return 'Rp ' + angka.toLocaleString('id-ID');
}

// ====== QR ======
function buatQR(teks) {
  const qr = qrcode(0, 'M');
  qr.addData(teks);
  qr.make();
  return qr.createImgTag(6, 8);
}

// ====== ISI DROPDOWN KEDUA ======
function isiSubMetode(daftar, labelTeks, placeholder) {
  subLabel.textContent = labelTeks;
  selectSub.innerHTML =
    `<option value="">${placeholder}</option>` +
    daftar.map(d => `<option value="${d.kode}">${d.nama}</option>`).join('');
  subWrap.hidden = false;
}

// ====== TAMPILKAN DETAIL ======
function tampilkanAkun(item) {
  detail.innerHTML = `
    <p class="total">${rupiah(pesanan.total)}</p>
    <div class="akun">
      <p class="nama-bank">${item.nama}</p>
      <p class="nomor" id="nomor-akun">${item.nomor}</p>
      <p class="atas-nama">a.n. ${item.atasNama}</p>
    </div>
    <button type="button" class="btn-salin" id="btn-salin">Salin nomor</button>
    <p class="hint">Informasi rekening ini hanya contoh demo. Tidak ada transfer yang diproses.</p>
  `;

  document.getElementById('btn-salin').addEventListener('click', () => {
    navigator.clipboard.writeText(item.nomor).then(() => {
      document.getElementById('btn-salin').textContent = 'Tersalin ✓';
    });
  });
}

function updateTampilan() {
  if (!pesanan) return;
  const metode = selectMetode.value;

  if (metode === 'qris') {
    subWrap.hidden = true;
    const isiQR = [
      'RENTRIDE-DEMO',
      pesanan.id,
      pesanan.platNomor,
      pesanan.tanggalMulai,
      pesanan.lamaHari,
      pesanan.total
    ].join('|');
    detail.innerHTML = `
      <span class="demo-badge">QR DEMO · BUKAN QRIS/GOPAY</span>
      ${buatQR(isiQR)}
      <p class="total">${rupiah(pesanan.total)}</p>
      <p class="hint">QR ini hanya menampilkan data pesanan saat dipindai. Tidak bisa digunakan untuk membayar.</p>
    `;
    return;
  }

  const daftar = metode === 'transfer' ? daftarBank : daftarEwallet;
  const label  = metode === 'transfer' ? 'Pilih bank' : 'Pilih e-wallet';
  const ph     = metode === 'transfer' ? '-- Pilih bank --' : '-- Pilih e-wallet --';

  isiSubMetode(daftar, label, ph);
  detail.innerHTML = '<p class="hint">Silakan pilih dulu di atas.</p>';
}

selectMetode.addEventListener('change', updateTampilan);

selectSub.addEventListener('change', () => {
  const daftar = selectMetode.value === 'transfer' ? daftarBank : daftarEwallet;
  const item = daftar.find(d => d.kode === selectSub.value);
  if (item) {
    tampilkanAkun(item);
  } else {
    detail.innerHTML = '<p class="hint">Silakan pilih dulu di atas.</p>';
  }
});

updateTampilan(); // QRIS tampil default

// ====== TOMBOL PESAN DAN BAYAR ======
btnPesan.addEventListener('click', async () => {
  if (!pesanan || !user) return;

  const metodeUi = selectMetode.value;
  if (metodeUi !== 'qris' && !selectSub.value) {
    alert('Silakan pilih ' + (metodeUi === 'transfer' ? 'bank' : 'e-wallet') + ' terlebih dahulu.');
    return;
  }

  const metodeApi = metodeUi === 'qris'
    ? 'QRIS'
    : metodeUi === 'transfer'
      ? 'Transfer'
      : 'E-Wallet';

  btnPesan.disabled = true;
  btnPesan.textContent = 'Memproses pemesanan...';
  const pesan = document.getElementById('checkout-message');
  pesan.textContent = '';
  pesan.className = 'checkout-message';
  const { ok, data } = await api('/api/rental', {
    idUser: user.id,
    platNomor: pesanan.platNomor,
    tanggalMulai: pesanan.tanggalMulai,
    lamaHari: pesanan.lamaHari,
    metode: metodeApi
  });
  btnPesan.disabled = false;
  btnPesan.textContent = 'Buat Pesanan Demo';

  if (!ok) {
    pesan.textContent = (data && data.pesan) || 'Pemesanan gagal diproses. Periksa koneksi, lalu coba lagi.';
    pesan.classList.add('error');
    return;
  }

  sessionStorage.removeItem('rentrideDraft');
  sessionStorage.setItem('rentrideCheckoutNotice',
    `Pesanan demo #${data.idRental} berhasil dibuat. Pembayaran masih menunggu dan belum diverifikasi.`);
  location.href = 'riwayat.html';
});