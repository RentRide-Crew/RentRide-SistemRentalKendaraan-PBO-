
using System;
using System.Collections.Generic;
using RentRide.Models;
using RentRide.Services;

class Program
{
    static void Main(string[] args)
    {
        Console.WriteLine("================================");
        Console.WriteLine("       RENTRIDE SYSTEM");
        Console.WriteLine("================================");

        // MEMBUAT OBJECT MOBIL
        Mobil mobil = new Mobil(
            "Toyota",
            "Avanza",
            "D1234AB",
            350000,
            7
        );

        // MEMBUAT OBJECT MOTOR
        Motor motor = new Motor(
            "Honda",
            "Vario 160",
            "D5678CD",
            100000,
            "Matic"
        );

        // COLLECTION: LIST
        List<Kendaraan> daftar = new List<Kendaraan>();

        daftar.Add(mobil);
        daftar.Add(motor);

        Console.WriteLine("\nDAFTAR KENDARAAN");

        foreach (Kendaraan kendaraan in daftar)
        {
            kendaraan.TampilkanInfo();

            Console.WriteLine(
                "Biaya 2 hari: Rp" +
                kendaraan.HitungBiaya(2)
            );

            Console.WriteLine("------------------------");
        }

        // DICTIONARY
        Dictionary<string, Kendaraan> data =
            new Dictionary<string, Kendaraan>();

        data.Add(mobil.PlatNomor, mobil);
        data.Add(motor.PlatNomor, motor);

        Console.WriteLine("\nPENCARIAN KENDARAAN");

        Kendaraan ditemukan = data["D1234AB"];

        ditemukan.TampilkanInfo();

        // GENERIC
        Repository<Kendaraan> repository =
            new Repository<Kendaraan>();

        repository.Tambah(mobil);
        repository.Tambah(motor);

        Console.WriteLine("\nJUMLAH DATA REPOSITORY: " +
            repository.AmbilSemua().Count);

        // INTERFACE
        PembayaranTunai pembayaran =
            new PembayaranTunai();

        decimal total = mobil.HitungBiaya(2);

        Console.WriteLine("\nPROSES PEMBAYARAN");

        pembayaran.ProsesPembayaran(total);

        Console.WriteLine("\n================================");
        Console.WriteLine("       PROGRAM SELESAI");
        Console.WriteLine("================================");
    }
}
