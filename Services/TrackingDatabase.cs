using MySqlConnector;
using RentRide.Models;

namespace RentRide.Services;

public class TrackingDatabase
{
    // SAMAKAN dengan connection string di KendaraanDatabase.cs
    private const string Koneksi = KendaraanDatabase.KoneksiString;
    private static readonly object SyncLock = new();

    public bool Simpan(KirimLokasi data)
    {
        using var conn = new MySqlConnection(Koneksi);
        conn.Open();
        var cmd = new MySqlCommand(
            @"UPDATE tracking_kendaraan
              SET lat=@lat, lng=@lng, kecepatan=@kec, diperbarui=UTC_TIMESTAMP()
              WHERE id=@id AND token=@token", conn);
        cmd.Parameters.AddWithValue("@lat", data.Lat);
        cmd.Parameters.AddWithValue("@lng", data.Lng);
        cmd.Parameters.AddWithValue("@kec", data.Kecepatan);
        cmd.Parameters.AddWithValue("@id", data.Id);
        cmd.Parameters.AddWithValue("@token", data.Token ?? "");
        return cmd.ExecuteNonQuery() > 0;
    }

    public List<LokasiKendaraan> AmbilSemua()
    {
        using var conn = new MySqlConnection(Koneksi);
        conn.Open();

        // Sinkronisasi otomatis kendaraan yang belum ada di tracking_kendaraan.
        // Mengisi id manual (MAX(id) + 1) agar tidak kena Duplicate entry '0'
        // jika kolom id belum AUTO_INCREMENT.
        lock (SyncLock)
        {
            var belumAda = new List<(string Nama, string Plat)>();
            using (var cek = new MySqlCommand(
                @"SELECT CONCAT(k.merk, ' ', k.model), k.plat_nomor
                  FROM kendaraan k
                  WHERE NOT EXISTS (
                      SELECT 1 FROM tracking_kendaraan t
                      WHERE REPLACE(t.plat, ' ', '') = REPLACE(k.plat_nomor, ' ', '')
                  )
                  ORDER BY k.id_kendaraan", conn))
            using (var rc = cek.ExecuteReader())
            {
                while (rc.Read())
                {
                    var nama = rc.IsDBNull(0) ? "" : rc.GetString(0);
                    var plat = rc.IsDBNull(1) ? "" : rc.GetString(1);
                    belumAda.Add((nama, plat));
                }
            }

            if (belumAda.Count > 0)
            {
                int nextId;
                using (var maxCmd = new MySqlCommand(
                    "SELECT COALESCE(MAX(id), 0) FROM tracking_kendaraan", conn))
                {
                    nextId = Convert.ToInt32(maxCmd.ExecuteScalar());
                }

                foreach (var item in belumAda)
                {
                    nextId++;
                    var token = item.Plat.Replace(" ", "").ToLowerInvariant();
                    using var ins = new MySqlCommand(
                        @"INSERT INTO tracking_kendaraan (id, nama, plat, token, kecepatan)
                          VALUES (@id, @nama, @plat, @token, 0)", conn);
                    ins.Parameters.AddWithValue("@id", nextId);
                    ins.Parameters.AddWithValue("@nama", item.Nama);
                    ins.Parameters.AddWithValue("@plat", item.Plat);
                    ins.Parameters.AddWithValue("@token", token);
                    ins.ExecuteNonQuery();
                }
            }
        }

        var cmd = new MySqlCommand(
            @"SELECT id, nama, plat, lat, lng, kecepatan,
                     TIMESTAMPDIFF(SECOND, diperbarui, UTC_TIMESTAMP())
              FROM tracking_kendaraan ORDER BY id", conn);
        using var r = cmd.ExecuteReader();
        var daftar = new List<LokasiKendaraan>();
        while (r.Read())
        {
            daftar.Add(new LokasiKendaraan(
                r.GetInt32(0), r.GetString(1), r.GetString(2),
                r.IsDBNull(3) ? null : r.GetDouble(3),
                r.IsDBNull(4) ? null : r.GetDouble(4),
                r.GetDouble(5),
                r.IsDBNull(6) ? null : Convert.ToInt64(r.GetValue(6))));
        }
        return daftar;
    }
}