using MySqlConnector;
using RentRide.Models;

namespace RentRide.Services;

public class KendaraanDatabase
{
    // Setting bawaan XAMPP: user root, password kosong
    private const string KoneksiString =
        "Server=127.0.0.1;Port=3306;Database=rentride_db;User ID=rentride;Password=rentride123;";

    public void Simpan(Kendaraan kendaraan)
    {
        using var koneksi = new MySqlConnection(KoneksiString);
        koneksi.Open();

        // Kalau plat nomor sudah ada, datanya diperbarui (tidak dobel)
        string sql = @"
            INSERT INTO kendaraan
                (jenis, merk, model, tahun, plat_nomor, harga_sewa, jumlah_kursi, jenis_motor)
            VALUES
                (@jenis, @merk, @model, @tahun, @plat, @harga, @kursi, @jenisMotor)
            ON DUPLICATE KEY UPDATE
                merk = @merk, model = @model, tahun = @tahun, harga_sewa = @harga,
                jumlah_kursi = @kursi, jenis_motor = @jenisMotor";

        using var perintah = new MySqlCommand(sql, koneksi);
        perintah.Parameters.AddWithValue("@jenis", kendaraan is Mobil ? "Mobil" : "Motor");
        perintah.Parameters.AddWithValue("@merk", kendaraan.Merk);
        perintah.Parameters.AddWithValue("@model", kendaraan.Model);
        perintah.Parameters.AddWithValue("@tahun", kendaraan.Tahun);
        perintah.Parameters.AddWithValue("@plat", kendaraan.PlatNomor);
        perintah.Parameters.AddWithValue("@harga", kendaraan.HargaSewa);
        perintah.Parameters.AddWithValue("@kursi", (kendaraan as Mobil)?.JumlahKursi);
        perintah.Parameters.AddWithValue("@jenisMotor", (kendaraan as Motor)?.JenisMotor);
        perintah.ExecuteNonQuery();
    }

    public List<Kendaraan> AmbilSemua()
    {
        var daftar = new List<Kendaraan>();

        using var koneksi = new MySqlConnection(KoneksiString);
        koneksi.Open();

        using var perintah = new MySqlCommand("SELECT * FROM kendaraan ORDER BY id_kendaraan", koneksi);
        using var baca = perintah.ExecuteReader();

        while (baca.Read())
        {
            string merk = baca.GetString("merk");
            string model = baca.GetString("model");
            string plat = baca.GetString("plat_nomor");
            decimal harga = baca.GetDecimal("harga_sewa");

            Kendaraan kendaraan;

            if (baca.GetString("jenis") == "Mobil")
            {
                int kursi = baca["jumlah_kursi"] is DBNull ? 0 : Convert.ToInt32(baca["jumlah_kursi"]);
                kendaraan = new Mobil(merk, model, plat, harga, kursi);
            }
            else
            {
                string jenisMotor = baca["jenis_motor"] as string ?? "-";
                kendaraan = new Motor(merk, model, plat, harga, jenisMotor);
            }

            kendaraan.Tahun = Convert.ToInt32(baca["tahun"]);
            daftar.Add(kendaraan);
        }

        return daftar;
    }
}