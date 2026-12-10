using System.Security.Cryptography;
using MySqlConnector;

namespace RentRide.Services;

public record Akun(int Id, string Nama, string Email, string Role);

public class AkunDatabase
{
    private const int Iterasi = 100000;

    // Kata sandi tidak disimpan asli, hanya hash-nya
    public static string BuatHash(string password)
    {
        byte[] salt = RandomNumberGenerator.GetBytes(16);
        byte[] hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterasi, HashAlgorithmName.SHA256, 32);
        return $"PBKDF2${Iterasi}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public static bool CocokHash(string password, string tersimpan)
    {
        string[] bagian = tersimpan.Split('$');
        if (bagian.Length != 4 || bagian[0] != "PBKDF2") return false;

        byte[] salt = Convert.FromBase64String(bagian[2]);
        byte[] harapan = Convert.FromBase64String(bagian[3]);
        byte[] hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, int.Parse(bagian[1]), HashAlgorithmName.SHA256, harapan.Length);
        return CryptographicOperations.FixedTimeEquals(hash, harapan);
    }

    // Mengembalikan false kalau email sudah terdaftar
    public bool Daftar(string nama, string noTelepon, string email, string password)
    {
        using var koneksi = new MySqlConnection(KendaraanDatabase.KoneksiString);
        koneksi.Open();

        const string sql = @"INSERT INTO users (nama, email, password, no_telepon, role)
                             VALUES (@nama, @email, @password, @telp, 'pelanggan')";
        using var perintah = new MySqlCommand(sql, koneksi);
        perintah.Parameters.AddWithValue("@nama", nama);
        perintah.Parameters.AddWithValue("@email", email);
        perintah.Parameters.AddWithValue("@password", BuatHash(password));
        perintah.Parameters.AddWithValue("@telp", noTelepon);

        try
        {
            perintah.ExecuteNonQuery();
            return true;
        }
        catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.DuplicateKeyEntry)
        {
            return false;
        }
    }

    // Mengembalikan null kalau email atau kata sandi salah
    public Akun? Masuk(string email, string password)
    {
        using var koneksi = new MySqlConnection(KendaraanDatabase.KoneksiString);
        koneksi.Open();

        using var perintah = new MySqlCommand(
            "SELECT id_user, nama, email, password, role FROM users WHERE email = @email", koneksi);
        perintah.Parameters.AddWithValue("@email", email);
        using var baca = perintah.ExecuteReader();

        if (!baca.Read()) return null;
        if (!CocokHash(password, baca.GetString("password"))) return null;

        return new Akun(baca.GetInt32("id_user"), baca.GetString("nama"),
                        baca.GetString("email"), baca.GetString("role"));
    }
}