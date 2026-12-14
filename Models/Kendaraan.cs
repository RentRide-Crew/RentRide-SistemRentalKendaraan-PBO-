namespace RentRide.Models;

public abstract class Kendaraan
{
    // VARIABLE / FIELD
    private decimal hargaSewa;

    // PROPERTY GET DAN SET
    public string Merk { get; set; }
    public string Model { get; set; }
    public string PlatNomor { get; set; }
    public int Tahun { get; set; }

    public decimal HargaSewa
    {
        get
        {
            return hargaSewa;
        }
        set
        {
            if (value > 0)
            {
                hargaSewa = value;
            }
            else
            {
                throw new ArgumentException(
                    "Harga sewa harus lebih dari 0"
                );
            }
        }
    }

    // CONSTRUCTOR
    public Kendaraan(
        string merk,
        string model,
        string platNomor,
        decimal hargaSewa)
    {
        Merk = merk;
        Model = model;
        PlatNomor = platNomor;
        HargaSewa = hargaSewa;
    }

    // METHOD
    public void TampilkanInfo()
    {
        Console.WriteLine("Merk       : " + Merk);
        Console.WriteLine("Model      : " + Model);
        Console.WriteLine("Plat Nomor : " + PlatNomor);
        Console.WriteLine("Harga      : Rp" + HargaSewa);
    }

    // ABSTRACT METHOD
    public abstract decimal HitungBiaya(int hari);
}