
using System.Collections.Generic;

namespace RentRide.Services;

public class Repository<T>
{
    private List<T> data = new List<T>();

    public void Tambah(T item)
    {
        data.Add(item);
    }

    public List<T> AmbilSemua()
    {
        return data;
    }
}
