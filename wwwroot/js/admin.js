"use strict";
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
const esc = value => String(value ?? "—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const day = () => { const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
let data=null,current="dashboard",query="",modalAction=null;
const pages={
 dashboard:["Dashboard","Ringkasan operasional RentRide dari database."],
 kendaraan:["Armada kendaraan","Kelola kendaraan dan status ketersediaannya."],
 rental:["Pemesanan","Pantau transaksi dan mulai atau batalkan rental."],
 pembayaran:["Pembayaran","Verifikasi pembayaran secara manual setelah mengecek bukti."],
 pengembalian:["Pengembalian","Catat kondisi kendaraan dan keterlambatan."],
 denda:["Denda","Pantau dan verifikasi pelunasan denda."],
 pelanggan:["Pelanggan","Daftar akun pelanggan yang terdaftar."],
 tracking:["GPS Tracking","Akses dashboard pelacakan simulasi RentRide."],
 laporan:["Laporan","Rekap nilai pembayaran terverifikasi dan statistik rental."]
};
async function api(path,method="GET",body) {
 const response=await fetch("/api/admin"+path,{method,credentials:"same-origin",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,cache:"no-store"});
 let result;try{result=await response.json();}catch{result={};}
 if(!response.ok){const e=new Error(result.pesan||("Permintaan gagal ("+response.status+")."));e.status=response.status;throw e;}
 return result;
}
function notice(message,error=false){$("notice").hidden=false;$("notice").textContent=message;$("notice").classList.toggle("error",error);}
function loggedOut(message="") {data=null;$("app").hidden=true;$("login").hidden=false;$("password").value="";$("loginMessage").textContent=message;$("view").replaceChildren();if($("modal").open)$("modal").close();}
async function refresh(show=true) {
 try {
  data=await api("/data");
  $("login").hidden=true;$("app").hidden=false;
  render();
  if(show)notice("Data terbaru berhasil dimuat.");
 } catch(e) {
  if(e.status===401||e.status===403){loggedOut(show?"Sesi berakhir. Silakan masuk kembali.":"");return;}
  if($("app").hidden)$("loginMessage").textContent=e.message;
  else notice(e.message,true);
  throw e;
 }
}
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const submit=e.submitter;submit.disabled=true;$("loginMessage").textContent="";
 try {await api("/login","POST",{email:$("email").value,password:$("password").value});$("password").value="";await refresh(false);}
 catch(err){$("loginMessage").textContent=err.message;}
 finally{submit.disabled=false;}
});
$("logout").onclick=async()=>{try{await api("/logout","POST",{});loggedOut();}catch(e){if(e.status===401||e.status===403)loggedOut();else notice(e.message,true);}};
$("refresh").onclick=()=>refresh().catch(()=>{});
$("menu").onclick=()=>$("sidebar").classList.toggle("open");
function navigate(name){if(!Object.hasOwn(pages,name))name="dashboard";current=name;query="";location.hash=name;$("sidebar").classList.remove("open");$("notice").hidden=true;render();}
$("nav").onclick=e=>{const button=e.target.closest("[data-view]");if(button)navigate(button.dataset.view);};
window.addEventListener("hashchange",()=>{const n=location.hash.slice(1);if(n!==current&&Object.hasOwn(pages,n)){current=n;query="";render();}});
function chip(value){const good=["Tersedia","Berhasil","Selesai","Sudah Dibayar","Dibayar"],wait=["Pending","Menunggu","Belum Dibayar","Perawatan"],bad=["Gagal","Dibatalkan"];return '<span class="chip '+(good.includes(value)?"good":wait.includes(value)?"wait":bad.includes(value)?"bad":"blue")+'">'+esc(value)+"</span>";}
function metric(icon,label,value,sub){return '<article class="metric"><div class="metric-icon">'+icon+'</div><small>'+label+'</small><strong>'+esc(value)+'</strong><p>'+sub+'</p></article>';}
function panel(title,body,extra=""){return '<article class="panel"><div class="panel-head"><div><h3>'+title+'</h3></div>'+extra+'</div>'+body+'</article>';}
function bar(label,n,total,color){return '<div><div class="bar-label"><span>'+label+'</span><strong>'+n+'</strong></div><div class="bar-track"><div class="bar-fill" style="width:'+(total?100*n/total:0)+'%;background:'+color+'"></div></div></div>';}
function count(rows,status){return rows.filter(r=>r.status===status).length;}
function revenue(){return data.pembayaran.filter(p=>p.status==="Berhasil").reduce((n,p)=>n+Number(p.jumlah),0);}
function table(headers,rows){return '<div class="table-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(cell=>'<td>'+cell+'</td>').join("")+'</tr>').join(""):'<tr><td class="empty" colspan="'+headers.length+'">Tidak ada data yang cocok.</td></tr>')+'</tbody></table></div>';}
function button(label,action,id,style="secondary"){return '<button class="'+style+'" data-action="'+action+'" data-id="'+Number(id)+'">'+label+'</button>';}
function search(rows){return rows.filter(row=>Object.values(row).some(v=>String(v??"").toLowerCase().includes(query.toLowerCase())));}
function toolbar(action=""){return '<div class="tools"><input id="search" type="search" aria-label="Cari data" placeholder="Cari data..." value="'+esc(query)+'">'+action+'</div>';}
function dashboard(){
 const k=data.kendaraan,r=data.rental;
 return '<div class="metric-grid">'+metric("▰","Total armada",k.length,count(k,"Tersedia")+" tersedia")+metric("▤","Total rental",r.length,count(r,"Berjalan")+" berjalan")+metric("♙","Pelanggan",data.pelanggan.length,"Akun terdaftar")+metric("Rp","Pembayaran terverifikasi",money(revenue()),"Status Berhasil · semua waktu")+'</div>'+
 '<div class="dashboard-grid">'+panel("Status armada",'<div class="panel-body bars">'+bar("Tersedia",count(k,"Tersedia"),k.length,"#22a06b")+bar("Disewa",count(k,"Disewa"),k.length,"#2563eb")+bar("Perawatan",count(k,"Perawatan"),k.length,"#d97706")+'</div>')+
 panel("Status pemesanan",'<div class="panel-body bars">'+bar("Menunggu",count(r,"Menunggu"),r.length,"#d97706")+bar("Dibayar",count(r,"Dibayar"),r.length,"#2563eb")+bar("Berjalan",count(r,"Berjalan"),r.length,"#7c3aed")+bar("Selesai",count(r,"Selesai"),r.length,"#22a06b")+bar("Dibatalkan",count(r,"Dibatalkan"),r.length,"#dc2626")+'</div>')+'</div>'+
 panel("Pemesanan terbaru",table(["ID","Pelanggan","Kendaraan","Total","Status"],r.slice(0,6).map(x=>["#"+x.id_rental,esc(x.pelanggan),esc(x.kendaraan),money(x.total_harga),chip(x.status)])),'<button class="secondary" data-go="rental">Lihat semua →</button>');
}
function kendaraan(){return panel("Daftar armada",table(["Kendaraan","Jenis","Plat nomor","Tahun","Harga/hari","Status","Aksi"],search(data.kendaraan).map(x=>["<strong>"+esc(x.merk+" "+x.model)+"</strong>",esc(x.jenis),esc(x.plat_nomor),esc(x.tahun),money(x.harga_sewa),chip(x.status),'<div class="actions">'+button("Edit","edit",x.id_kendaraan)+button("Hapus","delete",x.id_kendaraan,"danger")+"</div>"])),toolbar(button("+ Tambah kendaraan","add",0,"primary")));}
function rental(){return panel("Daftar pemesanan",table(["ID","Pelanggan","Kendaraan","Mulai","Selesai","Total","Status","Aksi"],search(data.rental).map(x=>["#"+x.id_rental,esc(x.pelanggan),esc(x.kendaraan),esc(x.tanggal_mulai),esc(x.tanggal_selesai),money(x.total_harga),chip(x.status),x.status==="Dibayar"?button("Mulai rental","start",x.id_rental,"primary"):x.status==="Menunggu"?button("Batalkan","cancelRent",x.id_rental,"danger"):x.status==="Berjalan"?button("Kembalikan","return",x.id_rental,"primary"):"—"])),toolbar());}
function pembayaran(){return panel("Riwayat pembayaran",table(["ID","Rental","Pelanggan","Metode","Jumlah","Status","Aksi"],search(data.pembayaran).map(x=>["#"+x.id_pembayaran,"#"+x.id_rental,esc(x.pelanggan),esc(x.metode),money(x.jumlah),chip(x.status),["Pending","Menunggu"].includes(x.status)?'<div class="actions">'+button("Terima","acceptPay",x.id_pembayaran,"primary")+button("Tolak","denyPay",x.id_pembayaran,"danger")+"</div>":"—"])),toolbar());}
function pengembalian(){return panel("Rental yang sedang berjalan",table(["ID","Pelanggan","Kendaraan","Jadwal kembali","Aksi"],search(data.rental.filter(x=>x.status==="Berjalan")).map(x=>["#"+x.id_rental,esc(x.pelanggan),esc(x.kendaraan),esc(x.tanggal_selesai),button("Catat pengembalian","return",x.id_rental,"primary")])),toolbar())+'<div style="height:20px"></div>'+panel("Riwayat pengembalian",table(["ID","Rental","Kendaraan","Kembali","Terlambat","Kondisi","Catatan"],search(data.pengembalian).map(x=>["#"+x.id_pengembalian,"#"+x.id_rental,esc(x.kendaraan),esc(x.tanggal_kembali),esc(x.keterlambatan)+" hari",esc(x.kondisi_kendaraan),esc(x.catatan)])));}
function denda(){return panel("Daftar denda",table(["ID","Pelanggan","Hari","Tarif/hari","Total","Status","Aksi"],search(data.denda).map(x=>["#"+x.id_denda,esc(x.pelanggan),esc(x.jumlah_hari),money(x.tarif_per_hari),money(x.total_denda),chip(x.status),x.status==="Belum Dibayar"?button("Tandai lunas","fine",x.id_denda,"primary"):"—"])),toolbar());}
function pelanggan(){return panel("Data pelanggan",table(["ID","Nama","Email","Telepon","Role"],search(data.pelanggan).map(x=>["#"+x.id_user,esc(x.nama),esc(x.email),esc(x.no_telepon),chip(x.role)])),toolbar());}
function tracking(){return '<div class="track-callout"><div class="kicker">FLEET MONITORING · SIMULASI</div><h2>Lokasi armada dalam satu peta.</h2><p>Gunakan halaman GPS Tracking RentRide yang sudah terhubung dengan navigasi pelanggan. Pergerakan dan koordinat masih simulasi, bukan lokasi perangkat GPS fisik.</p><a class="primary" href="../tracking.html" target="_blank" rel="noopener">Buka dashboard GPS ↗</a></div>';}
function laporan(){
 const methods=["Cash","Transfer","E-Wallet","QRIS"];
 const total=revenue();
 return '<div class="metric-grid">'+metric("Rp","Pembayaran berhasil",money(total),"Tidak termasuk denda")+metric("▤","Rental selesai",count(data.rental,"Selesai"),"Semua waktu")+metric("◷","Denda belum dibayar",money(data.denda.filter(x=>x.status==="Belum Dibayar").reduce((n,x)=>n+Number(x.total_denda),0)),"Tagihan keterlambatan")+metric("▣","Pembayaran menunggu",data.pembayaran.filter(x=>["Pending","Menunggu"].includes(x.status)).length,"Perlu verifikasi")+'</div>'+panel("Pembayaran berhasil per metode",table(["Metode","Jumlah transaksi","Total"],methods.map(m=>{const list=data.pembayaran.filter(x=>x.metode===m&&x.status==="Berhasil");return [esc(m),String(list.length),money(list.reduce((n,x)=>n+Number(x.jumlah),0))];})),'<button class="secondary" data-action="print">Cetak laporan</button>');
}
function render(){if(!data)return;$("title").textContent=pages[current][0];$("crumb").textContent=pages[current][0];$("subtitle").textContent=pages[current][1];document.querySelectorAll("[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view===current));const renderers={dashboard,kendaraan,rental,pembayaran,pengembalian,denda,pelanggan,tracking,laporan};$("view").innerHTML=renderers[current]();const input=$("search");if(input)input.oninput=e=>{const pos=e.target.selectionStart;query=e.target.value;render();$("search").focus();try{$("search").setSelectionRange(pos,pos);}catch{}};}
function field(label,name,value="",type="text",attr=""){return '<label for="f-'+name+'">'+label+'</label><input id="f-'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attr+'>';}
function select(label,name,choices,value){return '<label for="f-'+name+'">'+label+'</label><select name="'+name+'" id="f-'+name+'">'+choices.map(a=>'<option '+(a===value?"selected":"")+'>'+esc(a)+'</option>').join("")+'</select>';}
function dialog(title,body,action,submit="Simpan"){$("modalTitle").textContent=title;$("modalBody").innerHTML=body;$("modalError").textContent="";$("submit").textContent=submit;modalAction=action;$("modal").showModal();}
$("close").onclick=$("cancel").onclick=()=>$("modal").close();
$("modalForm").onsubmit=async e=>{e.preventDefault();$("submit").disabled=true;$("modalError").textContent="";try{const result=await modalAction(new FormData(e.currentTarget));$("modal").close();await refresh(false);notice(result.pesan||"Perubahan tersimpan.");}catch(err){if(err.status===401||err.status===403){loggedOut("Sesi berakhir. Silakan masuk kembali.");}else if($("modal").open)$("modalError").textContent=err.message;else notice(err.message,true);}finally{$("submit").disabled=false;}};
function vehicleForm(id){
 const v=data.kendaraan.find(x=>x.id_kendaraan===id)||{};
 const content='<div class="form-grid">'+select("Jenis","jenis",["Mobil","Motor"],v.jenis||"Mobil")+field("Merek","merk",v.merk,"text","required maxlength=50")+field("Model","model",v.model,"text","required maxlength=50")+field("Tahun","tahun",v.tahun||new Date().getFullYear(),"number","required min=1901")+field("Plat nomor","platNomor",v.plat_nomor,"text","required maxlength=15")+field("Harga sewa per hari","hargaSewa",v.harga_sewa,"number","required min=1 step=1")+select("Status","status",["Tersedia","Perawatan"],v.status||"Tersedia")+'<div id="seatsField">'+field("Jumlah kursi","jumlahKursi",v.jumlah_kursi||5,"number","min=1 max=30")+'</div><div id="motorField">'+field("Jenis motor","jenisMotor",v.jenis_motor||"Matic","text","maxlength=30")+'</div></div>';
 dialog(id?"Edit kendaraan":"Tambah kendaraan",content,form=>{const x=Object.fromEntries(form);x.tahun=Number(x.tahun);x.hargaSewa=Number(x.hargaSewa);x.jumlahKursi=x.jenis==="Mobil"?Number(x.jumlahKursi):null;x.jenisMotor=x.jenis==="Motor"?x.jenisMotor:null;return api("/kendaraan"+(id?"/"+id:""),id?"PUT":"POST",x);});
 const update=()=>{const car=$("f-jenis").value==="Mobil";$("seatsField").hidden=!car;$("motorField").hidden=car;$("f-jumlahKursi").required=car;$("f-jenisMotor").required=!car;};$("f-jenis").onchange=update;update();
}
function confirmAction(title,description,path,method="POST",body={}){dialog(title,"<p style='margin-top:18px'>"+esc(description)+"</p>",()=>api(path,method,body),"Konfirmasi");}
$("view").onclick=e=>{
 const go=e.target.closest("[data-go]");if(go){navigate(go.dataset.go);return;}
 const b=e.target.closest("[data-action]");if(!b)return;
 const id=Number(b.dataset.id);
 switch(b.dataset.action){
  case "add":case "edit":vehicleForm(id);break;
  case "delete":confirmAction("Hapus kendaraan","Kendaraan yang memiliki riwayat rental tidak dapat dihapus.","/kendaraan/"+id,"DELETE");break;
  case "start":confirmAction("Mulai rental","Pastikan kendaraan sudah diserahkan kepada pelanggan.","/rental/"+id+"/aksi","POST",{aksi:"mulai"});break;
  case "cancelRent":confirmAction("Batalkan rental","Pemesanan menunggu akan dibatalkan. Tidak ada pengembalian uang otomatis.","/rental/"+id+"/aksi","POST",{aksi:"batal"});break;
  case "acceptPay":confirmAction("Verifikasi pembayaran","Lanjutkan hanya setelah bukti pembayaran telah dicek. Ini verifikasi manual, bukan payment gateway.","/pembayaran/"+id+"/verifikasi","POST",{aksi:"terima"});break;
  case "denyPay":confirmAction("Tolak pembayaran","Pembayaran ditandai gagal; rental tetap menunggu.","/pembayaran/"+id+"/verifikasi","POST",{aksi:"tolak"});break;
  case "fine":confirmAction("Tandai denda lunas","Pastikan pembayaran denda telah diterima.","/denda/"+id+"/lunas");break;
  case "return":dialog("Catat pengembalian #"+id,field("Tanggal kembali","tanggal",day(),"date","required max="+day())+field("Kondisi kendaraan","kondisi","Baik","text","required maxlength=100")+'<label for="f-catatan">Catatan</label><textarea name="catatan" id="f-catatan" maxlength="1000" rows="3"></textarea>'+field("Tarif denda per hari (Rp)","tarif",50000,"number","required min=0 max=100000000")+'<label><input style="display:inline;width:auto" type="checkbox" name="perawatan"> Kendaraan perlu perawatan</label><p class="muted">Tarif Rp50.000/hari hanya nilai awal; sesuaikan kebijakan rental.</p>',form=>api("/pengembalian","POST",{idRental:id,tanggal:form.get("tanggal"),kondisi:form.get("kondisi"),catatan:form.get("catatan"),tarif:Number(form.get("tarif")),perawatan:form.has("perawatan")}));break;
  case "print":window.print();break;
 }
};
const initial=location.hash.slice(1);if(Object.hasOwn(pages,initial))current=initial;
refresh(false).catch(()=>{});