// Tampilkan atau sembunyikan password
$('toggle').onclick = () => {
    const password = $('password');

    password.type = password.type === 'password'
        ? 'text'
        : 'password';

    $('toggle').textContent =
        password.type === 'password'
            ? 'Tampilkan kata sandi'
            : 'Sembunyikan kata sandi';
};

// Menyimpan tujuan halaman pemesanan
const nextPage = new URLSearchParams(
    location.search
).get('next');

if (nextPage === 'booking.html') {
    $('message').textContent =
        'Masuk untuk melanjutkan pemesanan. Pilihan kendaraan dan jadwal Anda tetap tersimpan.';

    const loginLink = document.querySelector('.form-area a.blue');

    if (loginLink) {
        loginLink.href =
            ($('name') ? 'login.html' : 'register.html')
            + '?next=booking.html';
    }
}

// Proses login dan registrasi
$('authForm').onsubmit = async event => {

    event.preventDefault();

    const daftar = !!$('name');
    const button = event.target.querySelector('button.full');

    const body = daftar
        ? {
            nama: $('name').value.trim(),
            noTelepon: $('phone').value.trim(),
            email: $('email').value.trim(),
            password: $('password').value
        }
        : {
            email: $('email').value.trim(),
            password: $('password').value
        };

    button.disabled = true;

    $('message').textContent = 'Memproses...';

    try {

        const { ok, data } = await api(
            daftar ? '/api/daftar' : '/api/masuk',
            body
        );

        if (!ok) {
            $('message').textContent =
                data?.pesan || 'Terjadi kesalahan';

            return;
        }

        // Registrasi pelanggan
        if (daftar) {

            $('message').textContent =
                'Akun berhasil dibuat. Mengalihkan ke halaman masuk...';

            setTimeout(() => {
                location.href =
                    nextPage === 'booking.html'
                        ? 'login.html?next=booking.html'
                        : 'login.html';
            }, 1200);

            return;
        }

        // =========================================
        // LOGIN ADMINISTRATOR
        // =========================================

        if (String(data?.role).toLowerCase() === 'admin') {

            $('message').textContent =
                'Memverifikasi akses administrator...';

            const adminLogin = await api(
                '/api/admin/login',
                {
                    email: body.email,
                    password: body.password
                }
            );

            if (!adminLogin.ok) {
                $('message').textContent =
                    adminLogin.data?.pesan ||
                    'Akses administrator gagal.';

                return;
            }

            localStorage.removeItem('rentrideUser');

            $('password').value = '';

            location.href = '/admin/index.html';

            return;
        }

        // =========================================
        // LOGIN PELANGGAN
        // =========================================

        if (String(data?.role).toLowerCase() === 'pelanggan') {

            localStorage.setItem(
                'rentrideUser',
                JSON.stringify(data)
            );

            $('password').value = '';

            const next = new URLSearchParams(
                location.search
            ).get('next');

            location.href =
                /^[a-z]+\.html$/.test(next || '')
                    ? next
                    : 'index.html';

            return;
        }

        $('message').textContent =
            'Role pengguna tidak dikenali.';

    } catch (error) {

        $('message').textContent =
            'Terjadi kesalahan saat memproses akun.';

        console.error(error);

    } finally {

        button.disabled = false;

    }
};