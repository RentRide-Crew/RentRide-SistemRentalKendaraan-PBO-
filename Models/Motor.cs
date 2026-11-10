
namespace RentRide.Models;

public class Motor : Kendaraan
{
    public string JenisMotor { get; set; }

    public Motor(
        string merk,
        string model,
        string platNomor,
        decimal hargaSewa,
        string jenisMotor)
        : base(merk, model, platNomor, hargaSewa)
    {
        JenisMotor = jenisMotor;
    }

    public override decimal HitungBiaya(int hari)
    {
        return HargaSewa * hari;
    }
}
