$('toggle').onclick=()=>{const p=$('password');p.type=p.type==='password'?'text':'password';$('toggle').textContent=p.type==='password'?'Tampilkan kata sandi':'Sembunyikan kata sandi';};
const nextPage=new URLSearchParams(location.search).get('next');
if(nextPage==='booking.html'){
  $('message').textContent='Masuk untuk melanjutkan pemesanan. Pilihan kendaraan dan jadwal Anda tetap tersimpan.';
  const loginLink=document.querySelector('.form-area a.blue');
  if(loginLink)loginLink.href=($('name')?'login.html':'register.html')+'?next=booking.html';
}
$('authForm').onsubmit=async e=>{
  e.preventDefault();
  const daftar=!!$('name'),btn=e.target.querySelector('button.full');
  const body=daftar
    ?{nama:$('name').value.trim(),noTelepon:$('phone').value.trim(),email:$('email').value.trim(),password:$('password').value}
    :{email:$('email').value.trim(),password:$('password').value};
  btn.disabled=true;$('message').textContent='Memproses...';
  const {ok,data}=await api(daftar?'/api/daftar':'/api/masuk',body);
  btn.disabled=false;
  if(!ok){$('message').textContent=(data&&data.pesan)||'Terjadi kesalahan';return;}
  if(daftar){$('message').textContent='Akun berhasil dibuat. Mengalihkan ke halaman masuk...';setTimeout(()=>location.href=nextPage==='booking.html'?'login.html?next=booking.html':'login.html',1200);return;}
  localStorage.setItem('rentrideUser',JSON.stringify(data));
  const next=new URLSearchParams(location.search).get('next');
  location.href=/^[a-z]+\.html$/.test(next||'')?next:'index.html';
};