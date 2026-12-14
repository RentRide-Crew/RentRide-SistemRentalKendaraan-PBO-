window.$ = id => document.getElementById(id);

window.rupiah = angka => 'Rp ' + Number(angka).toLocaleString('id-ID');

window.dateLocal = date => {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, '0');
  const hari = String(date.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
};

window.api = async (url, body) => {
  try {
    const response = await fetch(url, body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    } : undefined);
    const data = await response.json().catch(() => null);
    return { ok: response.ok, data };
  } catch {
    return { ok: false, data: { pesan: 'Tidak dapat terhubung ke server RentRide' } };
  }
};

window.currentUser = () => {
  try { return JSON.parse(localStorage.getItem('rentrideUser')); }
  catch { return null; }
};

window.escapeHtml = value => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

window.photoForVehicle = vehicle => {
  const photos = {
    D1234AB: 'toyota-avanza.png',
    D2345BC: 'honda-brio.jpg',
    D3456CD: 'toyota-innova.jpg',
    D5678CD: 'honda-vario-160.png',
    D6789DE: 'yamaha-nmax.jpg',
    D7890EF: 'honda-pcx-160.jpg'
  };
  return '/img/kendaraan/' + (photos[vehicle.id] || 'honda-brio.jpg');
};

window.vehicleArt = vehicle => `
  <div class="vehicle-art">
    <img src="${photoForVehicle(vehicle)}" alt="${escapeHtml(vehicle.name)}"
         onerror="this.style.display='none';this.parentElement.classList.add('vehicle-art-fallback')">
  </div>`;

window.refreshIcons = () => {
  if (window.lucide) window.lucide.createIcons();
};

window.addEventListener('DOMContentLoaded', window.refreshIcons);

const loggedUser = currentUser();
if (loggedUser) {
  document.querySelectorAll('.rr-auth, .nav-actions, .tk-auth').forEach(container => {
    container.innerHTML = `<a class="${container.classList.contains('tk-auth') ? 'tk-btn-masuk' : 'rr-btn-masuk btn outline'}" href="riwayat.html">Hi, ${escapeHtml(loggedUser.nama)}</a>
      <button type="button" class="${container.classList.contains('tk-auth') ? 'tk-btn-daftar' : 'rr-btn-daftar btn'}" id="logoutRentRide">Keluar</button>`;
  });
  document.querySelectorAll('#logoutRentRide').forEach(button => {
    button.addEventListener('click', () => {
      localStorage.removeItem('rentrideUser');
      sessionStorage.removeItem('rentrideDraft');
      location.href = 'index.html';
    });
  });
}