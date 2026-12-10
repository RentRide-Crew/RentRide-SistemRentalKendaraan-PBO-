(async()=>{
  const u=currentUser(),box=$('list');
  const notice=sessionStorage.getItem('rentrideCheckoutNotice');
  if(notice){
    const message=document.createElement('p');
    message.className='checkout-message success';
    message.textContent=notice;
    box.before(message);
    sessionStorage.removeItem('rentrideCheckoutNotice');
  }
  if(!u){box.innerHTML='<div class="card">Silakan <a class="blue" href="login.html?next=riwayat.html">masuk</a> untuk melihat riwayat sewa.</div>';return;}
  const {ok,data}=await api('/api/rental/'+u.id);
  if(!ok){box.textContent=(data&&data.pesan)||'Riwayat gagal dimuat';return;}
  if(!data.length){box.innerHTML='<div class="card">Belum ada pemesanan. <a class="blue" href="kendaraan.html">Lihat kendaraan</a></div>';return;}
  data.forEach(r=>{
    const c=document.createElement('article');c.className='card';
    const h=document.createElement('h3');h.textContent=r.kendaraan+' · '+r.platNomor;c.append(h);
    for(const [l,v] of [['Pesanan','#'+r.idRental],['Tanggal',r.tanggalMulai+' s/d '+r.tanggalSelesai+' ('+r.lamaRental+' hari)'],['Status',r.status],['Pembayaran',(r.metode||'-')+(r.statusBayar?' · '+r.statusBayar:'')],['Total',rupiah(r.totalHarga)]]){
      const row=document.createElement('div');row.className='summary-line';row.textContent=l+': '+v;c.append(row);
    }
    c.style.marginBottom='18px';box.append(c);
  });
})();