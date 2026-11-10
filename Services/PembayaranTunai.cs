
using RentRide.Interfaces;

namespace RentRide.Services;

public class PembayaranTunai : IPembayaran
{
    public void ProsesPembayaran(decimal jumlah)
    {
        Console.WriteLine("Pembayaran Tunai Berhasil!");
        Console.WriteLine("Total: Rp" + jumlah);
    }
}
