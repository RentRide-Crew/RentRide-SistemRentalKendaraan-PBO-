using System.Collections.Concurrent;
using System.Security.Cryptography;
using MySqlConnector;

namespace RentRide.Services;

// API khusus admin. Tidak mengubah mekanisme login pelanggan yang sudah ada.
public static class AdminEndpoints
{
    private const string Cookie = "rr_admin_session";
    private static readonly ConcurrentDictionary<string, (int Id, DateTimeOffset Expires)> Sessions = new();

    public static void Map(WebApplication app)
    {
        var g = app.MapGroup("/api/admin");
        g.AddEndpointFilter(async (context, next) =>
        {
            var ctx = context.HttpContext;
            ctx.Response.Headers["Cache-Control"] = "no-store";
            if (!HttpMethods.IsGet(ctx.Request.Method))
            {
                var expected = $"{ctx.Request.Scheme}://{ctx.Request.Host}";
                if (!string.Equals(ctx.Request.Headers["Origin"].ToString(), expected, StringComparison.OrdinalIgnoreCase))
                    return Results.StatusCode(403);
            }
            try
            {
                if (ctx.Request.Path.Value != "/api/admin/login")
                {
                    if (!ctx.Request.Cookies.TryGetValue(Cookie, out var token) ||
                        !Sessions.TryGetValue(token, out var session) ||
                        session.Expires <= DateTimeOffset.UtcNow)
                        return Results.Json(new { pesan = "Silakan masuk sebagai admin." }, statusCode: 401);

                    using var db = Open();
                    using var cmd = Cmd(db, null, "SELECT role FROM users WHERE id_user=@id", ("@id", session.Id));
                    if (Convert.ToString(cmd.ExecuteScalar()) != "admin")
                    {
                        Sessions.TryRemove(token, out _);
                        return Results.StatusCode(403);
                    }
                }
                return await next(context);
            }
            catch (ArgumentException e) { return Results.BadRequest(new { pesan = e.Message }); }
            catch (MySqlException e)
            {
                Console.WriteLine("Admin database: " + e.Message);
                return Results.Json(new { pesan = "Operasi database gagal. Periksa log server." }, statusCode: 500);
            }
            catch (Exception e)
            {
                Console.WriteLine("Admin: " + e.Message);
                return Results.Json(new { pesan = "Operasi admin gagal." }, statusCode: 500);
            }
        });

        g.MapPost("/login", (HttpContext ctx, LoginRequest req) =>
        {
            var akun = new AkunDatabase().Masuk((req.Email ?? "").Trim().ToLowerInvariant(), req.Password ?? "");
            if (akun == null || akun.Role != "admin")
                return Results.Json(new { pesan = "Email, kata sandi, atau hak akses admin tidak sesuai." }, statusCode: 401);

            foreach (var item in Sessions)
                if (item.Value.Expires <= DateTimeOffset.UtcNow) Sessions.TryRemove(item.Key, out _);
            if (ctx.Request.Cookies.TryGetValue(Cookie, out var old)) Sessions.TryRemove(old, out _);
            var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            Sessions[token] = (akun.Id, DateTimeOffset.UtcNow.AddHours(4));
            ctx.Response.Cookies.Append(Cookie, token, new CookieOptions
            {
                HttpOnly = true, SameSite = SameSiteMode.Strict, Secure = ctx.Request.IsHttps,
                Path = "/api/admin", MaxAge = TimeSpan.FromHours(4), IsEssential = true
            });
            return Results.Ok(new { akun.Nama, akun.Role });
        });

        g.MapPost("/logout", (HttpContext ctx) =>
        {
            if (ctx.Request.Cookies.TryGetValue(Cookie, out var token)) Sessions.TryRemove(token, out _);
            ctx.Response.Cookies.Delete(Cookie, new CookieOptions { Path = "/api/admin" });
            return Results.Ok(new { pesan = "Keluar berhasil." });
        });

        g.MapGet("/data", () =>
        {
            using var db = Open();
            return Results.Ok(new
            {
                kendaraan = Rows(db, "SELECT id_kendaraan,jenis,merk,model,CAST(tahun AS UNSIGNED) AS tahun,plat_nomor,harga_sewa,status,jumlah_kursi,jenis_motor FROM kendaraan ORDER BY id_kendaraan DESC"),
                rental = Rows(db, @"SELECT r.id_rental,r.id_user,r.id_kendaraan,u.nama AS pelanggan,
                    CONCAT(k.merk,' ',k.model) AS kendaraan,k.plat_nomor,
                    DATE_FORMAT(r.tanggal_mulai,'%Y-%m-%d') AS tanggal_mulai,
                    DATE_FORMAT(r.tanggal_selesai,'%Y-%m-%d') AS tanggal_selesai,
                    r.lama_rental,r.total_harga,r.status FROM rental r JOIN users u ON u.id_user=r.id_user
                    JOIN kendaraan k ON k.id_kendaraan=r.id_kendaraan ORDER BY r.id_rental DESC"),
                pembayaran = Rows(db, @"SELECT p.id_pembayaran,p.id_rental,u.nama AS pelanggan,p.metode,p.jumlah,
                    DATE_FORMAT(p.tanggal_bayar,'%Y-%m-%d %H:%i') AS tanggal_bayar,p.status FROM pembayaran p
                    JOIN rental r ON r.id_rental=p.id_rental JOIN users u ON u.id_user=r.id_user ORDER BY p.id_pembayaran DESC"),
                pengembalian = Rows(db, @"SELECT p.id_pengembalian,p.id_rental,CONCAT(k.merk,' ',k.model) AS kendaraan,
                    DATE_FORMAT(p.tanggal_kembali,'%Y-%m-%d') AS tanggal_kembali,p.keterlambatan,p.kondisi_kendaraan,p.catatan
                    FROM pengembalian p JOIN rental r ON r.id_rental=p.id_rental JOIN kendaraan k ON k.id_kendaraan=r.id_kendaraan
                    ORDER BY p.id_pengembalian DESC"),
                denda = Rows(db, @"SELECT d.id_denda,d.id_pengembalian,u.nama AS pelanggan,d.jumlah_hari,d.tarif_per_hari,d.total_denda,d.status
                    FROM denda d JOIN pengembalian p ON p.id_pengembalian=d.id_pengembalian
                    JOIN rental r ON r.id_rental=p.id_rental JOIN users u ON u.id_user=r.id_user ORDER BY d.id_denda DESC"),
                pelanggan = Rows(db, "SELECT id_user,nama,email,no_telepon,role FROM users WHERE role='pelanggan' ORDER BY id_user DESC")
            });
        });

        g.MapPost("/kendaraan", (VehicleRequest req) => SaveVehicle(null, req));
        g.MapPut("/kendaraan/{id:int}", (int id, VehicleRequest req) => SaveVehicle(id, req));
        g.MapDelete("/kendaraan/{id:int}", (int id) =>
        {
            using var db = Open();
            using var trx = db.BeginTransaction();
            using var lockRow = Cmd(db, trx, "SELECT id_kendaraan FROM kendaraan WHERE id_kendaraan=@id FOR UPDATE", ("@id",id));
            if (lockRow.ExecuteScalar() == null) return Results.NotFound(new { pesan = "Kendaraan tidak ditemukan." });
            using var check = Cmd(db, trx, "SELECT COUNT(*) FROM rental WHERE id_kendaraan=@id", ("@id",id));
            if (Convert.ToInt32(check.ExecuteScalar()) > 0)
                return Results.BadRequest(new { pesan = "Kendaraan memiliki riwayat rental. Gunakan status Perawatan." });
            using var del = Cmd(db, trx, "DELETE FROM kendaraan WHERE id_kendaraan=@id", ("@id",id));
            del.ExecuteNonQuery();
            trx.Commit();
            return Results.Ok(new { pesan = "Kendaraan dihapus." });
        });

        g.MapPost("/rental/{id:int}/aksi", (int id, ActionRequest req) =>
        {
            using var db = Open();
            using var trx = db.BeginTransaction();
            var row = RentalLock(db, trx, id);
            if (req.Aksi == "mulai" && row.Status == "Dibayar")
            {
                using var busy = Cmd(db,trx,"SELECT COUNT(*) FROM rental WHERE id_kendaraan=@k AND id_rental<>@r AND status='Berjalan'",("@k",row.Vehicle),("@r",id));
                if (Convert.ToInt32(busy.ExecuteScalar()) > 0) throw new ArgumentException("Kendaraan masih memiliki rental berjalan.");
                using var update = Cmd(db,trx,"UPDATE rental SET status='Berjalan' WHERE id_rental=@id",("@id",id));
                update.ExecuteNonQuery();
                using var vehicle = Cmd(db,trx,"UPDATE kendaraan SET status='Disewa' WHERE id_kendaraan=@id AND status<>'Perawatan'",("@id",row.Vehicle));
                if (vehicle.ExecuteNonQuery() == 0) throw new ArgumentException("Kendaraan dalam perawatan atau tidak tersedia.");
            }
            else if (req.Aksi == "batal" && row.Status == "Menunggu")
            {
                using var update = Cmd(db,trx,"UPDATE rental SET status='Dibatalkan' WHERE id_rental=@id",("@id",id));
                update.ExecuteNonQuery();
                using var pay = Cmd(db,trx,"UPDATE pembayaran SET status='Gagal' WHERE id_rental=@id AND status IN ('Pending','Menunggu')",("@id",id));
                pay.ExecuteNonQuery();
            }
            else throw new ArgumentException("Aksi tidak sesuai dengan status rental.");
            trx.Commit();
            return Results.Ok(new { pesan = "Status rental diperbarui." });
        });

        // Verifikasi manual: tidak menghubungi payment gateway dan tidak memindahkan uang.
        g.MapPost("/pembayaran/{id:int}/verifikasi", (int id, ActionRequest req) =>
        {
            if (req.Aksi != "terima" && req.Aksi != "tolak") throw new ArgumentException("Aksi tidak valid.");
            using var db = Open();
            using var trx = db.BeginTransaction();
            int rentalId;
            string status;
            using (var cmd = Cmd(db,trx,"SELECT id_rental,status FROM pembayaran WHERE id_pembayaran=@id FOR UPDATE",("@id",id)))
            using (var reader = cmd.ExecuteReader())
            {
                if (!reader.Read()) throw new ArgumentException("Pembayaran tidak ditemukan.");
                rentalId = reader.GetInt32(0); status = reader.GetString(1);
            }
            if (status != "Pending" && status != "Menunggu") throw new ArgumentException("Pembayaran sudah diproses.");
            var rental = RentalLock(db,trx,rentalId);
            if (rental.Status != "Menunggu") throw new ArgumentException("Rental tidak sedang menunggu pembayaran.");
            using var pay = Cmd(db,trx,"UPDATE pembayaran SET status=@s,tanggal_bayar=IF(@s='Berhasil',NOW(),NULL) WHERE id_pembayaran=@id",
                ("@s",req.Aksi=="terima"?"Berhasil":"Gagal"),("@id",id));
            pay.ExecuteNonQuery();
            if (req.Aksi == "terima")
            {
                using var update = Cmd(db,trx,"UPDATE rental SET status='Dibayar' WHERE id_rental=@id",("@id",rentalId));
                update.ExecuteNonQuery();
            }
            trx.Commit();
            return Results.Ok(new { pesan = "Verifikasi manual tersimpan." });
        });

        g.MapPost("/pengembalian", (ReturnRequest req) =>
        {
            if (!DateOnly.TryParseExact(req.Tanggal, "yyyy-MM-dd", null, System.Globalization.DateTimeStyles.None, out var date) ||
                date > DateOnly.FromDateTime(DateTime.Today)) throw new ArgumentException("Tanggal pengembalian tidak valid.");
            if (string.IsNullOrWhiteSpace(req.Kondisi) || req.Kondisi.Length > 100 ||
                (req.Catatan?.Length ?? 0) > 1000 || req.Tarif < 0 || req.Tarif > 100000000)
                throw new ArgumentException("Kondisi, catatan, atau tarif denda tidak valid.");
            using var db = Open();
            using var trx = db.BeginTransaction();
            var rental = RentalLock(db,trx,req.IdRental);
            if (rental.Status != "Berjalan") throw new ArgumentException("Hanya rental berjalan yang bisa dikembalikan.");
            if (date < rental.Start) throw new ArgumentException("Tanggal pengembalian mendahului tanggal mulai.");
            int late = Math.Max(0,date.DayNumber-rental.End.DayNumber);
            long returnId;
            using (var cmd = Cmd(db,trx,@"INSERT INTO pengembalian(id_rental,tanggal_kembali,keterlambatan,kondisi_kendaraan,catatan)
                VALUES (@r,@t,@l,@k,@c)",("@r",req.IdRental),("@t",date.ToString("yyyy-MM-dd")),("@l",late),("@k",req.Kondisi.Trim()),("@c",req.Catatan?.Trim())))
            { cmd.ExecuteNonQuery(); returnId=cmd.LastInsertedId; }
            if (late > 0 && req.Tarif > 0)
            {
                using var fine = Cmd(db,trx,@"INSERT INTO denda(id_pengembalian,jumlah_hari,tarif_per_hari,total_denda,status)
                    VALUES(@p,@h,@t,@total,'Belum Dibayar')",("@p",returnId),("@h",late),("@t",req.Tarif),("@total",late*req.Tarif));
                fine.ExecuteNonQuery();
            }
            using var update = Cmd(db,trx,"UPDATE rental SET status='Selesai' WHERE id_rental=@id",("@id",req.IdRental));
            update.ExecuteNonQuery();
            using var vehicle = Cmd(db,trx,@"UPDATE kendaraan SET status=CASE WHEN @rawat=1 OR status='Perawatan' THEN 'Perawatan' ELSE 'Tersedia' END WHERE id_kendaraan=@id",
                ("@rawat",req.Perawatan?1:0),("@id",rental.Vehicle));
            vehicle.ExecuteNonQuery();
            trx.Commit();
            return Results.Ok(new { pesan = $"Pengembalian tersimpan. Keterlambatan: {late} hari." });
        });

        g.MapPost("/denda/{id:int}/lunas", (int id) =>
        {
            using var db = Open();
            using var cmd = Cmd(db,null,"UPDATE denda SET status='Sudah Dibayar' WHERE id_denda=@id AND status='Belum Dibayar'",("@id",id));
            if (cmd.ExecuteNonQuery() == 0) return Results.BadRequest(new { pesan = "Denda tidak ditemukan atau sudah lunas." });
            return Results.Ok(new { pesan = "Denda ditandai lunas secara manual." });
        });
    }

    private static IResult SaveVehicle(int? id, VehicleRequest r)
    {
        var jenis = r.Jenis ?? "";
        var merk = (r.Merk ?? "").Trim();
        var model = (r.Model ?? "").Trim();
        var plat = (r.PlatNomor ?? "").Trim().ToUpperInvariant().Replace(" ", "");
        if ((jenis != "Mobil" && jenis != "Motor") || merk.Length is < 1 or > 50 || model.Length is < 1 or > 50 ||
            plat.Length is < 1 or > 15 || r.Tahun < 1901 || r.Tahun > DateTime.Today.Year + 1 ||
            r.HargaSewa <= 0 || r.HargaSewa > 9999999999m ||
            (r.Status != "Tersedia" && r.Status != "Perawatan" && r.Status != "Disewa") ||
            (jenis == "Mobil" && (r.JumlahKursi is null or < 1 or > 30)) ||
            (jenis == "Motor" && (string.IsNullOrWhiteSpace(r.JenisMotor) || r.JenisMotor.Length > 30)))
            throw new ArgumentException("Data kendaraan belum valid.");
        using var db = Open();
        using var trx = db.BeginTransaction();
        if (id.HasValue)
        {
            using var lockRow = Cmd(db,trx,"SELECT id_kendaraan FROM kendaraan WHERE id_kendaraan=@id FOR UPDATE",("@id",id.Value));
            if (lockRow.ExecuteScalar()==null) return Results.NotFound(new { pesan = "Kendaraan tidak ditemukan." });
            using var active = Cmd(db,trx,"SELECT COUNT(*) FROM rental WHERE id_kendaraan=@id AND status IN ('Menunggu','Dibayar','Berjalan')",("@id",id.Value));
            if (Convert.ToInt32(active.ExecuteScalar()) > 0) throw new ArgumentException("Kendaraan memiliki pemesanan aktif; perubahan ditunda.");
        }
        if(r.Status=="Disewa") throw new ArgumentException("Status Disewa ditentukan oleh proses mulai rental.");
        try
        {
            using var cmd=Cmd(db,trx,id.HasValue
                ? @"UPDATE kendaraan SET jenis=@j,merk=@m,model=@model,tahun=@t,plat_nomor=@p,harga_sewa=@h,status=@s,jumlah_kursi=@k,jenis_motor=@jm WHERE id_kendaraan=@id"
                : @"INSERT INTO kendaraan(jenis,merk,model,tahun,plat_nomor,harga_sewa,status,jumlah_kursi,jenis_motor) VALUES(@j,@m,@model,@t,@p,@h,@s,@k,@jm)",
                ("@j",jenis),("@m",merk),("@model",model),("@t",r.Tahun),("@p",plat),("@h",r.HargaSewa),("@s",r.Status),
                ("@k",jenis=="Mobil"?r.JumlahKursi:null),("@jm",jenis=="Motor"?r.JenisMotor:null),("@id",id));
            cmd.ExecuteNonQuery(); trx.Commit();
        }
        catch (MySqlException e) when (e.ErrorCode==MySqlErrorCode.DuplicateKeyEntry)
        { throw new ArgumentException("Plat nomor sudah digunakan."); }
        return Results.Ok(new { pesan = "Data kendaraan tersimpan." });
    }

    private static (int Vehicle, string Status, DateOnly Start, DateOnly End) RentalLock(MySqlConnection db, MySqlTransaction trx, int id)
    {
        using var cmd=Cmd(db,trx,@"SELECT id_kendaraan,status,tanggal_mulai,tanggal_selesai FROM rental WHERE id_rental=@id FOR UPDATE",("@id",id));
        using var reader=cmd.ExecuteReader();
        if(!reader.Read()) throw new ArgumentException("Rental tidak ditemukan.");
        return (reader.GetInt32(0),reader.GetString(1),DateOnly.FromDateTime(reader.GetDateTime(2)),DateOnly.FromDateTime(reader.GetDateTime(3)));
    }
    private static MySqlConnection Open()
    {
        var db=new MySqlConnection(KendaraanDatabase.KoneksiString);
        db.Open(); return db;
    }
    private static MySqlCommand Cmd(MySqlConnection db,MySqlTransaction? trx,string sql,params (string Key,object? Value)[] args)
    {
        var command=new MySqlCommand(sql,db,trx);
        foreach(var a in args) command.Parameters.AddWithValue(a.Key,a.Value??DBNull.Value);
        return command;
    }
    private static List<Dictionary<string,object?>> Rows(MySqlConnection db,string sql)
    {
        using var command=Cmd(db,null,sql);
        using var reader=command.ExecuteReader();
        var rows=new List<Dictionary<string,object?>>();
        while(reader.Read())
        {
            var row=new Dictionary<string,object?>();
            for(int i=0;i<reader.FieldCount;i++) row[reader.GetName(i)]=reader.IsDBNull(i)?null:reader.GetValue(i);
            rows.Add(row);
        }
        return rows;
    }
    public record LoginRequest(string Email,string Password);
    public record ActionRequest(string Aksi);
    public record VehicleRequest(string Jenis,string Merk,string Model,int Tahun,string PlatNomor,decimal HargaSewa,string Status,int? JumlahKursi,string? JenisMotor);
    public record ReturnRequest(int IdRental,string Tanggal,string Kondisi,string? Catatan,decimal Tarif,bool Perawatan);
}