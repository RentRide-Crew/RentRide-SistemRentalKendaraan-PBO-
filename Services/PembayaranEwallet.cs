using RentRide.Interfaces;

namespace RentRide.Services;

public class PembayaranEWallet : IPembayaran
{
    public void ProsesPembayaran(decimal jumlah)
    {
        Console.WriteLine("Pembayaran E-Wallet Berhasil!");
        Console.WriteLine("Total: Rp" + jumlah);
    }
}