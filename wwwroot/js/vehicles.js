// Data kendaraan diambil dari API C# (database rentride_db).
let vehicles = [];

const vehiclesReady = fetch('/api/kendaraan')
  .then(response => {
    if (!response.ok) throw new Error('API kendaraan tidak berhasil');
    return response.json();
  })
  .then(data => {
    vehicles = data;

    const catalog = $('katalog') || $('catalog');
    if (catalog) {
      let type = 'Semua';
      const search = $('search');

      const render = () => {
        const keyword = (search?.value || '').toLowerCase();
        const list = vehicles.filter(v =>
          (type === 'Semua' || v.type === type) &&
          v.name.toLowerCase().includes(keyword));

        catalog.innerHTML = list.map(v => `
          <article class="rr-card">
            ${vehicleArt(v)}
            <p><span class="rr-badge">Tersedia</span></p>
            <p class="rr-jenis">${escapeHtml(v.type)}</p>
            <h3 class="rr-nama">${escapeHtml(v.name)}</h3>
            <p class="rr-spek">${v.seats} penumpang · ${v.year} · GPS</p>
            <p class="rr-harga">${rupiah(v.price)} <span>/hari</span></p>
            <a class="rr-btn-detail" href="detail.html?id=${encodeURIComponent(v.id)}">Lihat Detail →</a>
          </article>`).join('') || '<p class="rr-kosong">Kendaraan tidak ditemukan.</p>';
      };

      document.querySelectorAll('[data-type], [data-jenis]').forEach(button => {
        button.onclick = () => {
          type = button.dataset.type || button.dataset.jenis;
          document.querySelectorAll('[data-type], [data-jenis]').forEach(item =>
            item.classList.toggle('aktif', item === button));
          render();
        };
      });
      if (search) search.oninput = render;
      render();
    }
  })
  .catch(() => {
    window.vehicleLoadError = true;
    const target = $('katalog') || $('catalog') || $('info');
    if (target) target.innerHTML = '<p class="rr-kosong">Data kendaraan gagal dimuat. Pastikan server dan database aktif.</p>';
    if ($('rent')) $('rent').hidden = true;
  });