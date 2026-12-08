// Data contoh; nantinya diganti respons API C#.
const vehicles = [
{id:'avanza',name:'Toyota Avanza',type:'Mobil',price:350000,seats:7},
{id:'brio',name:'Honda Brio',type:'Mobil',price:300000,seats:5},
{id:'innova',name:'Toyota Innova',type:'Mobil',price:550000,seats:7},
{id:'vario',name:'Honda Vario 160',type:'Motor',price:100000,seats:2},
{id:'nmax',name:'Yamaha NMAX',type:'Motor',price:150000,seats:2},
{id:'pcx',name:'Honda PCX 160',type:'Motor',price:140000,seats:2}
].map(v=>({...v,image:v.type==='Mobil'?'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=800':'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800'}));
if($('catalog')){let type='Semua';function render(){const list=vehicles.filter(v=>(type==='Semua'||v.type===type)&&v.name.toLowerCase().includes($('search').value.toLowerCase()));$('catalog').innerHTML=list.map(v=>`<article class="card">${vehicleArt(v)}<p><span class="badge">Tersedia · Demo</span></p><small>${v.type}</small><h3>${v.name}</h3><p>${v.seats} penumpang · GPS demo</p><div class="price">${rupiah(v.price)} <small>/hari</small></div><a class="btn full" href="detail.html?id=${v.id}">Lihat Detail →</a></article>`).join('')||'Kendaraan tidak ditemukan.';refreshIcons();}document.querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{type=b.dataset.type;document.querySelectorAll('[data-type]').forEach(x=>x.classList.toggle('active',x===b));render();});$('search').oninput=render;render();}