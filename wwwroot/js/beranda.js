const wadahPopuler = document.getElementById('populer');

fetch('/api/kendaraan')
  .then(response => {
    if (!response.ok) throw new Error('API kendaraan tidak berhasil');
    return response.json();
  })
  .then(kendaraan => {
    const populer = kendaraan.slice(0, 3);
    wadahPopuler.innerHTML = populer.map(k => `
      <article class="rr-card">
        ${vehicleArt(k)}
        <span class="rr-badge">Tersedia</span>
        <p class="rr-jenis">${escapeHtml(k.type)}</p>
        <h3 class="rr-nama">${escapeHtml(k.name)}</h3>
        <p class="rr-spek">${k.seats} penumpang · ${k.year}</p>
        <p class="rr-harga">${rupiah(k.price)} <span>/hari</span></p>
        <a class="rr-btn-detail" href="/detail.html?id=${encodeURIComponent(k.id)}">Lihat Detail →</a>
      </article>
    `).join('') || '<p class="rr-kosong">Belum ada kendaraan tersedia.</p>';
  })
  .catch(() => {
    wadahPopuler.innerHTML = '<p class="rr-kosong">Data kendaraan belum dapat dimuat. Silakan coba lagi nanti.</p>';
  });
