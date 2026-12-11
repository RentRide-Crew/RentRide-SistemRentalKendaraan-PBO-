using MySqlConnector;
using RentRide.Interfaces;
using RentRide.Models;

namespace RentRide.Services;

public record HasilPesan(int IdRental, decimal Total, string TanggalSelesai, string Metode);

public record RiwayatRental(int IdRental, string Kendaraan, string PlatNomor, string TanggalMulai,
    string TanggalSelesai, int LamaRental, decimal TotalHarga, string Status, string? Metode, string? StatusBayar);

public class RentalDatabase
{
    // Validate the payment method selected for this order.
    private static IPembayaran PilihPembayaran(string metode) => metode switch
    {
        "Cash" => new PembayaranTunai(),
        "Transfer" => new PembayaranTransfer(),
        "E-Wallet" => new PembayaranEWallet(),
        "QRIS" => new PembayaranQris(),
        _ => throw new ArgumentException("Metode pembayaran tidak dikenal")
    };

    // Melempar ArgumentException (pesan aman ditampilkan ke pengguna) kalau data tidak valid
    public HasilPesan Pesan(int idUser, string platNomor, DateOnly mulai, int hari, string metode)
    {
        if (hari < 1 || hari > 30) throw new ArgumentException("Durasi sewa harus 1 sampai 30 hari");
        if (mulai < DateOnly.FromDateTime(DateTime.Today)) throw new ArgumentException("Tanggal mulai tidak boleh sudah lewat");
        _ = PilihPembayaran(metode);

        Kendaraan? kendaraan = new KendaraanDatabase().AmbilSemua().FirstOrDefault(k => k.PlatNomor == platNomor);
        if (kendaraan == null) throw new ArgumentException("Kendaraan tidak ditemukan");

        DateOnly selesai = mulai.AddDays(hari);
        decimal total = kendaraan.HitungBiaya(hari); // POLIMORFISME: Mobil dan Motor

        using var koneksi = new MySqlConnection(KendaraanDatabase.KoneksiString);
        koneksi.Open();
        using var trx = koneksi.BeginTransaction();

        int idKendaraan;
        using (var cek = new MySqlCommand("SELECT id_kendaraan, status FROM kendaraan WHERE plat_nomor = @p", koneksi, trx))
        {
            cek.Parameters.AddWithValue("@p", platNomor);
            using var baca = cek.ExecuteReader();
            if (!baca.Read()) throw new ArgumentException("Kendaraan tidak ditemukan");
            if (baca.GetString("status") == "Perawatan") throw new ArgumentException("Kendaraan sedang dalam perawatan");
            idKendaraan = baca.GetInt32("id_kendaraan");
        }

        using (var bentrok = new MySqlCommand(@"SELECT COUNT(*) FROM rental
            WHERE id_kendaraan = @k AND status IN ('Menunggu','Dibayar','Berjalan')
              AND tanggal_mulai < @selesai AND tanggal_selesai > @mulai", koneksi, trx))
        {
            bentrok.Parameters.AddWithValue("@k", idKendaraan);
            bentrok.Parameters.AddWithValue("@mulai", mulai.ToString("yyyy-MM-dd"));
            bentrok.Parameters.AddWithValue("@selesai", selesai.ToString("yyyy-MM-dd"));
            if (Convert.ToInt32(bentrok.ExecuteScalar()) > 0)
                throw new ArgumentException("Kendaraan sudah dipesan pada tanggal tersebut, pilih tanggal lain");
        }

        long idRental;
        using (var tambah = new MySqlCommand(@"INSERT INTO rental
            (id_user, id_kendaraan, tanggal_mulai, tanggal_selesai, lama_rental, total_harga, status)
            VALUES (@u, @k, @mulai, @selesai, @hari, @total, 'Menunggu')", koneksi, trx))
        {
            tambah.Parameters.AddWithValue("@u", idUser);
            tambah.Parameters.AddWithValue("@k", idKendaraan);
            tambah.Parameters.AddWithValue("@mulai", mulai.ToString("yyyy-MM-dd"));
            tambah.Parameters.AddWithValue("@selesai", selesai.ToString("yyyy-MM-dd"));
            tambah.Parameters.AddWithValue("@hari", hari);
            tambah.Parameters.AddWithValue("@total", total);
            try { tambah.ExecuteNonQuery(); }
            catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.NoReferencedRow2)
            { throw new ArgumentException("Akun tidak ditemukan, silakan masuk ulang"); }
            idRental = tambah.LastInsertedId;
        }

        using (var bayar = new MySqlCommand(@"INSERT INTO pembayaran (id_rental, metode, jumlah, tanggal_bayar, status)
            VALUES (@r, @metode, @jumlah, NOW(), 'Menunggu')", koneksi, trx))
        {
            bayar.Parameters.AddWithValue("@r", idRental);
            bayar.Parameters.AddWithValue("@metode", metode);
            bayar.Parameters.AddWithValue("@jumlah", total);
            bayar.ExecuteNonQuery();
        }

        trx.Commit();
        return new HasilPesan((int)idRental, total, selesai.ToString("yyyy-MM-dd"), metode);
    }

    public List<RiwayatRental> Riwayat(int idUser)
    {
        var daftar = new List<RiwayatRental>();

        using var koneksi = new MySqlConnection(KendaraanDatabase.KoneksiString);
        koneksi.Open();

        using var perintah = new MySqlCommand(@"
            SELECT r.id_rental, k.merk, k.model, k.plat_nomor,
                   DATE_FORMAT(r.tanggal_mulai,'%Y-%m-%d') AS mulai,
                   DATE_FORMAT(r.tanggal_selesai,'%Y-%m-%d') AS selesai,
                   r.lama_rental, r.total_harga, r.status,
                   (SELECT p.metode FROM pembayaran p WHERE p.id_rental = r.id_rental ORDER BY p.id_pembayaran DESC LIMIT 1) AS metode,
                   (SELECT p.status FROM pembayaran p WHERE p.id_rental = r.id_rental ORDER BY p.id_pembayaran DESC LIMIT 1) AS status_bayar
            FROM rental r JOIN kendaraan k ON k.id_kendaraan = r.id_kendaraan
            WHERE r.id_user = @u ORDER BY r.id_rental DESC", koneksi);
        perintah.Parameters.AddWithValue("@u", idUser);
        using var baca = perintah.ExecuteReader();

        while (baca.Read())
        {
            daftar.Add(new RiwayatRental(
                baca.GetInt32("id_rental"),
                baca.GetString("merk") + " " + baca.GetString("model"),
                baca.GetString("plat_nomor"),
                baca.GetString("mulai"), baca.GetString("selesai"),
                baca.GetInt32("lama_rental"), baca.GetDecimal("total_harga"), baca.GetString("status"),
                baca["metode"] as string, baca["status_bayar"] as string));
        }

        return daftar;
    }
}