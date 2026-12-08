const $ = id => document.getElementById(id);
const rupiah = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
function dateLocal(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
// Shared icons and active navigation.
function refreshIcons(){if(window.lucide)window.lucide.createIcons();}
window.addEventListener('load',refreshIcons);
document.querySelectorAll('nav a').forEach(a=>{if(a.getAttribute('href')===location.pathname.split('/').pop()+location.hash)a.classList.add('current');});
function vehicleArt(v){return `<div class="vehicle-art"><i data-lucide="${v.type==='Mobil'?'car-front':'bike'}"></i><small>Ilustrasi jenis kendaraan</small></div>`;}
