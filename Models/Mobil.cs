
using RentRide.Models;

namespace RentRide.Models;

public class Mobil : Kendaraan
{
    public int JumlahKursi { get; set; }

    public Mobil(
        string merk,
        string model,
        string platNomor,
        decimal hargaSewa,
        int jumlahKursi)
        : base(merk, model, platNomor, hargaSewa)
    {
        JumlahKursi = jumlahKursi;
    }

    public override decimal HitungBiaya(int hari)
    {
        return HargaSewa * hari;
    }
}
