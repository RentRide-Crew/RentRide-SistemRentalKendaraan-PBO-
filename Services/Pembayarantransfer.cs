using RentRide.Interfaces;

namespace RentRide.Services;

public class PembayaranTransfer : IPembayaran
{
    public void ProsesPembayaran(decimal jumlah)
    {
        Console.WriteLine("Pembayaran Transfer Bank Berhasil!");
        Console.WriteLine("Total: Rp" + jumlah);
    }
}