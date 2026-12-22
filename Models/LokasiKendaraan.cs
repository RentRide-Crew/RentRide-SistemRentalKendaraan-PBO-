namespace RentRide.Models;

public record KirimLokasi(int Id, string Token, double Lat, double Lng, double Kecepatan);

public record LokasiKendaraan(int Id, string Nama, string Plat,
    double? Lat, double? Lng, double Kecepatan, long? Detik);