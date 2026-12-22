using System;
using System.Collections.Generic;
using RentRide.Models;
using RentRide.Services;
using MySqlConnector;

class Program
{
    static void Main(string[] args)
    {
        // "dotnet run -- demo" menjalankan contoh konsep PBO di terminal
        if (args.Contains("demo"))
        {
            DemoPBO();
            return;
        }

        var builder = WebApplication.CreateBuilder(args);
        var app = builder.Build();

        app.UseDefaultFiles(); // membuka index.html
        // menyajikan isi folder wwwroot; no-store agar browser selalu memuat file terbaru
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = ctx => ctx.Context.Response.Headers["Cache-Control"] = "no-store"
        });

        // DIAGNOSA sementara: buka http://localhost:5000/api/diagnosa untuk memeriksa file yang dibaca server
        app.MapGet("/api/diagnosa", (IWebHostEnvironment env) =>
        {
            string Baca(string nama)
            {
                string jalur = Path.Combine(env.WebRootPath, "js", nama);
                return File.Exists(jalur) ? File.ReadAllText(jalur) : "";
            }
            string folderFoto = Path.Combine(env.WebRootPath, "img", "kendaraan");

            return Results.Ok(new
            {
                folderWeb = env.WebRootPath,
                mainJsBaru = Baca("main.js").Contains("photoFallback"),
                vehiclesJsBaru = !Baca("vehicles.js").Contains("Demo"),
                authJsBaru = Baca("auth.js").Contains("await api"),
                fileFoto = Directory.Exists(folderFoto)
                    ? Directory.GetFiles(folderFoto).Select(f => Path.GetFileName(f)).ToArray()
                    : new string[0]
            });
        });

        // API: data kendaraan dari database untuk halaman web
        app.MapGet("/api/kendaraan", () => Aman(() =>
            Results.Ok(new KendaraanDatabase().AmbilSemua().Select(k => new
            {
                id = k.PlatNomor,
                name = k.Merk + " " + k.Model,
                type = k is Mobil ? "Mobil" : "Motor",
                price = k.HargaSewa,
                year = k.Tahun,
                seats = k is Mobil mobil ? mobil.JumlahKursi : 2,
                detail = k is Motor motor ? motor.JenisMotor : "Mobil"
            }))));

        // API: daftar akun baru
        app.MapPost("/api/daftar", (DaftarReq r) => Aman(() =>
        {
            if (string.IsNullOrWhiteSpace(r.Nama) || string.IsNullOrWhiteSpace(r.Email) || string.IsNullOrWhiteSpace(r.NoTelepon))
                return Results.BadRequest(new { pesan = "Semua kolom wajib diisi" });
            if (r.Password == null || r.Password.Length < 8)
                return Results.BadRequest(new { pesan = "Kata sandi minimal 8 karakter" });

            bool berhasil = new AkunDatabase().Daftar(r.Nama.Trim(), r.NoTelepon.Trim(), r.Email.Trim().ToLower(), r.Password);
            return berhasil
                ? Results.Ok(new { pesan = "Akun berhasil dibuat" })
                : Results.BadRequest(new { pesan = "Email sudah terdaftar" });
        }));

        // API: masuk
        app.MapPost("/api/masuk", (MasukReq r) => Aman(() =>
        {
            Akun? akun = new AkunDatabase().Masuk((r.Email ?? "").Trim().ToLower(), r.Password ?? "");
            return akun == null
                ? Results.Json(new { pesan = "Email atau kata sandi salah" }, statusCode: 401)
                : Results.Ok(new { id = akun.Id, nama = akun.Nama, email = akun.Email, role = akun.Role });
        }));

        // API: buat pemesanan dan catat pembayaran sebagai menunggu verifikasi
        app.MapPost("/api/rental", (PesanReq r) => Aman(() =>
        {
            if (!DateOnly.TryParse(r.TanggalMulai, out DateOnly mulai))
                return Results.BadRequest(new { pesan = "Tanggal mulai tidak valid" });
            return Results.Ok(new RentalDatabase().Pesan(r.IdUser, r.PlatNomor ?? "", mulai, r.LamaHari, r.Metode ?? ""));
        }));

        // API: riwayat pemesanan milik satu pengguna
        app.MapGet("/api/rental/{idUser:int}", (int idUser) => Aman(() =>
            Results.Ok(new RentalDatabase().Riwayat(idUser))));

        // API: dashboard admin
        RentRide.Services.AdminEndpoints.Map(app);

        // ===== LIVE TRACKING =====

        // API: HP di kendaraan mengirim lokasi (dicek dengan token kendaraan)
        app.MapPost("/api/lokasi", (KirimLokasi r) => Aman(() =>
        {
            if (new TrackingDatabase().Simpan(r))
                return Results.Ok(new { pesan = "Tersimpan" });
            return Results.Json(new { pesan = "Token salah" }, statusCode: 401);
        }));

        // API: admin membaca posisi semua kendaraan
        app.MapGet("/api/tracking", (HttpRequest req) => Aman(() =>
        {
            if (req.Headers["X-Kunci"] != "admin-rahasia")
                return Results.Json(new { pesan = "Kunci salah" }, statusCode: 401);
            return Results.Ok(new TrackingDatabase().AmbilSemua());
        }));

        app.Run("http://localhost:5000");
    }

    // Menangkap error supaya web menerima pesan yang jelas, bukan halaman error
    static IResult Aman(Func<IResult> aksi)
    {
        try
        {
            return aksi();
        }
        catch (ArgumentException e)
        {
            return Results.BadRequest(new { pesan = e.Message });
        }
        catch (MySqlException e)
        {
            Console.WriteLine("Gagal terhubung ke database: " + e.Message);
            return Results.Json(new { pesan = "Gagal terhubung ke database" }, statusCode: 500);
        }
    }

    static void DemoPBO()
    {
        Console.WriteLine("================================");
        Console.WriteLine("       RENTRIDE SYSTEM");
        Console.WriteLine("================================");

        // MEMBUAT OBJECT MOBIL
        Mobil mobil = new Mobil(
            "Toyota",
            "Avanza",
            "D1234AB",
            350000,
            7
        ) { Tahun = 2022 };

        // MEMBUAT OBJECT MOTOR
        Motor motor = new Motor(
            "Honda",
            "Vario 160",
            "D5678CD",
            100000,
            "Matic"
        ) { Tahun = 2023 };

        // DATABASE: simpan lalu ambil kembali
        KendaraanDatabase database = new KendaraanDatabase();

        // COLLECTION: LIST
        List<Kendaraan> daftar;

        try
        {
            database.Simpan(mobil);
            database.Simpan(motor);
            daftar = database.AmbilSemua();
        }
        catch (MySqlException e)
        {
            Console.WriteLine("Gagal terhubung ke database: " + e.Message);
            return;
        }

        Console.WriteLine("\nDAFTAR KENDARAAN");

        foreach (Kendaraan kendaraan in daftar)
        {
            kendaraan.TampilkanInfo();

            Console.WriteLine(
                "Biaya 2 hari: Rp" +
                kendaraan.HitungBiaya(2)
            );

            Console.WriteLine("------------------------");
        }

        // DICTIONARY
        Dictionary<string, Kendaraan> data =
            new Dictionary<string, Kendaraan>();

        data.Add(mobil.PlatNomor, mobil);
        data.Add(motor.PlatNomor, motor);

        Console.WriteLine("\nPENCARIAN KENDARAAN");

        Kendaraan ditemukan = data["D1234AB"];

        ditemukan.TampilkanInfo();

        // GENERIC
        Repository<Kendaraan> repository =
            new Repository<Kendaraan>();

        repository.Tambah(mobil);
        repository.Tambah(motor);

        Console.WriteLine("\nJUMLAH DATA REPOSITORY: " +
            repository.AmbilSemua().Count);

        // INTERFACE
        PembayaranTunai pembayaran =
            new PembayaranTunai();

        decimal total = mobil.HitungBiaya(2);

        Console.WriteLine("\nPROSES PEMBAYARAN");

        pembayaran.ProsesPembayaran(total);

        Console.WriteLine("\n================================");
        Console.WriteLine("       PROGRAM SELESAI");
        Console.WriteLine("================================");
    }
}

record DaftarReq(string Nama, string NoTelepon, string Email, string Password);
record MasukReq(string Email, string Password);
record PesanReq(int IdUser, string PlatNomor, string TanggalMulai, int LamaHari, string Metode);