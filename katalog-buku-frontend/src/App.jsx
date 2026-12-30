import { useState, useEffect, useCallback } from 'react'
import './App.css'

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim()
const API_BASE_URL = (rawApiUrl || 'http://localhost:3000').replace(/\/+$/, '')
const BOOKS_API_URL = `${API_BASE_URL}/books`
const AI_API_URL = `${API_BASE_URL}/ai/generate-description`
const TOKEN_STORAGE_KEY = 'katalog_buku_token'
const USER_STORAGE_KEY = 'katalog_buku_user'

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function extractErrorMessage(errData, fallback) {
  if (!errData) return fallback
  if (Array.isArray(errData.message)) {
    return errData.message.join(', ')
  }
  return errData.message || fallback
}

function Header() {
  return (
    <header>
      <h1>Katalog Buku</h1>
      <p>Daftar buku favoritku</p>
    </header>
  )
}

function AuthForm({ onAuthSuccess, authMessage }) {
  const [mode, setMode] = useState('login')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setErrorMsg('Email dan password wajib diisi.')
      return
    }

    if (mode === 'register' && password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.')
      return
    }

    try {
      setSubmitting(true)

      if (mode === 'register') {
        const res = await fetch(`${API_BASE_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(nama.trim() ? { nama: nama.trim() } : {}),
            email: cleanEmail,
            password,
          }),
        })

        const data = await res.json().catch(() => null)
        if (!res.ok) {
          setErrorMsg(extractErrorMessage(data, 'Registrasi gagal.'))
          return
        }

        setSuccessMsg('Registrasi berhasil! Silakan login dengan akun Anda.')
        setMode('login')
        setPassword('')
        return
      }

      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      })

      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setErrorMsg(extractErrorMessage(data, 'Email atau password salah.'))
        return
      }

      if (!data?.access_token) {
        setErrorMsg('Respons server tidak valid (token tidak ditemukan).')
        return
      }

      onAuthSuccess(data.access_token, data.user)
    } catch (err) {
      console.error('Auth request failed:', err)
      setErrorMsg('Gagal menghubungkan backend. Periksa koneksi atau konfigurasi URL API.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-buku auth-card">
      <div className="auth-tabs">
        <button
          type="button"
          className={mode === 'login' ? 'auth-tab auth-tab-active' : 'auth-tab'}
          onClick={() => {
            setMode('login')
            setErrorMsg('')
          }}
        >
          Masuk
        </button>
        <button
          type="button"
          className={mode === 'register' ? 'auth-tab auth-tab-active' : 'auth-tab'}
          onClick={() => {
            setMode('register')
            setErrorMsg('')
            setSuccessMsg('')
          }}
        >
          Daftar Akun
        </button>
      </div>

      <h3 className="form-judul">
        {mode === 'login' ? 'Login Katalog Buku' : 'Registrasi Akun Baru'}
      </h3>

      {authMessage && <p className="ai-feedback ai-feedback-error">{authMessage}</p>}
      {errorMsg && <p className="ai-feedback ai-feedback-error">{errorMsg}</p>}
      {successMsg && <p className="ai-feedback ai-feedback-success">{successMsg}</p>}

      <div className="form-grid">
        {mode === 'register' && (
          <div className="form-group form-group-full">
            <label>Nama Lengkap (Opsional)</label>
            <input
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Masukkan nama Anda"
              minLength={2}
            />
          </div>
        )}
        <div className="form-group form-group-full">
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="contoh@email.com"
            required
          />
        </div>
        <div className="form-group form-group-full">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 6 karakter"
            required
          />
        </div>
      </div>

      <div className="form-aksi">
        <button type="submit" className="btn-simpan" disabled={submitting}>
          {submitting
            ? 'Memproses...'
            : mode === 'login'
              ? 'Masuk'
              : 'Daftar Sekarang'}
        </button>
      </div>
    </form>
  )
}

function Ringkasan({ jumlah, user, onLogout }) {
  return (
    <div className="ringkasan-container">
      <div className="ringkasan-box">
        <span>Total Buku:</span>
        <strong>{jumlah}</strong>
      </div>
      {user && (
        <div className="ringkasan-box user-box">
          <span>{user.nama || user.email}</span>
          <button type="button" onClick={onLogout} className="btn-logout">
            Keluar
          </button>
        </div>
      )}
    </div>
  )
}

function FormBuku({
  token,
  onSimpanBuku,
  bukuDiedit,
  onBatalEdit,
  onUnauthorized,
}) {
  const [judul, setJudul] = useState(bukuDiedit?.judul || '')
  const [penulis, setPenulis] = useState(bukuDiedit?.penulis || '')
  const [penerbit, setPenerbit] = useState(bukuDiedit?.penerbit || '')
  const [tahunTerbit, setTahunTerbit] = useState(
    bukuDiedit?.tahunTerbit ? String(bukuDiedit.tahunTerbit) : '',
  )
  const [kategori, setKategori] = useState(bukuDiedit?.kategori || '')
  const [infoSingkat, setInfoSingkat] = useState('')
  const [deskripsi, setDeskripsi] = useState(bukuDiedit?.deskripsi || '')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiNotice, setAiNotice] = useState('')

  const trimmedJudul = judul.trim()
  const trimmedPenulis = penulis.trim()
  const trimmedInfoSingkat = infoSingkat.trim()

  const isAiInputValid =
    trimmedJudul.length >= 2 &&
    trimmedJudul.length <= 200 &&
    trimmedPenulis.length >= 2 &&
    trimmedPenulis.length <= 150 &&
    trimmedInfoSingkat.length >= 10 &&
    trimmedInfoSingkat.length <= 1000

  async function handleGenerateAi() {
    if (!isAiInputValid || aiLoading) {
      return
    }

    try {
      setAiLoading(true)
      setAiError('')
      setAiNotice('')

      const res = await fetch(AI_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          judul: trimmedJudul,
          penulis: trimmedPenulis,
          infoSingkat: trimmedInfoSingkat,
        }),
      })

      if (res.status === 401) {
        onUnauthorized()
        return
      }

      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setAiError(
          extractErrorMessage(
            data,
            'Gagal menghasilkan deskripsi AI. Silakan coba lagi.',
          ),
        )
        return
      }

      // Isi deskripsi dan kategori sebagai draf (belum disimpan ke database)
      if (typeof data?.deskripsi === 'string') {
        setDeskripsi(data.deskripsi)
      }
      if (typeof data?.kategori === 'string') {
        setKategori(data.kategori)
      }
      setAiNotice(
        'Draf deskripsi dan kategori dari AI berhasil diisi. Silakan tinjau atau edit sebelum menekan tombol Simpan.',
      )
    } catch {
      setAiError(
        'Gagal menghubungi server saat memproses AI. Pastikan backend berjalan.',
      )
    } finally {
      setAiLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()

    if (
      trimmedJudul === '' ||
      trimmedPenulis === '' ||
      penerbit.trim() === '' ||
      tahunTerbit.trim() === '' ||
      kategori.trim() === ''
    ) {
      alert('Semua field wajib diisi!')
      return
    }

    const dataBuku = {
      judul: trimmedJudul,
      penulis: trimmedPenulis,
      penerbit: penerbit.trim(),
      tahunTerbit: Number(tahunTerbit),
      kategori: kategori.trim(),
      ...(deskripsi.trim() !== '' ? { deskripsi: deskripsi.trim() } : {}),
      tersedia: bukuDiedit ? bukuDiedit.tersedia : true,
    }

    const saved = await onSimpanBuku(dataBuku)

    if (saved && !bukuDiedit) {
      setJudul('')
      setPenulis('')
      setPenerbit('')
      setTahunTerbit('')
      setKategori('')
      setInfoSingkat('')
      setDeskripsi('')
      setAiError('')
      setAiNotice('')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-buku">
      <h3 className="form-judul">
        {bukuDiedit ? 'Edit Buku' : 'Tambah Buku'}
      </h3>
      <div className="form-grid">
        <div className="form-group form-group-full">
          <label>Judul Buku</label>
          <input
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            placeholder="Masukkan judul buku"
            required
          />
        </div>
        <div className="form-group">
          <label>Nama Penulis</label>
          <input
            value={penulis}
            onChange={(e) => setPenulis(e.target.value)}
            placeholder="Nama penulis"
            required
          />
        </div>
        <div className="form-group">
          <label>Penerbit</label>
          <input
            value={penerbit}
            onChange={(e) => setPenerbit(e.target.value)}
            placeholder="Nama penerbit"
            required
          />
        </div>
        <div className="form-group">
          <label>Tahun Terbit</label>
          <input
            type="number"
            value={tahunTerbit}
            onChange={(e) => setTahunTerbit(e.target.value)}
            placeholder="Contoh: 2024"
            required
          />
        </div>
        <div className="form-group">
          <label>Kategori</label>
          <input
            value={kategori}
            onChange={(e) => setKategori(e.target.value)}
            placeholder="Contoh: Fiksi, Fantasi, dsb"
            required
          />
        </div>

        <div className="form-group form-group-full ai-section">
          <label htmlFor="infoSingkat">
            Informasi Singkat Buku (untuk Generate AI)
          </label>
          <textarea
            id="infoSingkat"
            rows={2}
            value={infoSingkat}
            onChange={(e) => setInfoSingkat(e.target.value)}
            placeholder="Contoh: Novel tentang persahabatan dan perjuangan mahasiswa di era 1998 (minimal 10 karakter)"
          />
          <div className="ai-actions">
            <button
              type="button"
              onClick={handleGenerateAi}
              className="btn-ai"
              disabled={!isAiInputValid || aiLoading}
            >
              {aiLoading ? 'Membuat Draf AI...' : 'Generate AI'}
            </button>
            <span className="ai-helper">
              Isi Judul, Penulis, dan Informasi Singkat (min. 10 karakter) untuk
              mengaktifkan Generate AI.
            </span>
          </div>
          {aiError && <p className="ai-feedback ai-feedback-error">{aiError}</p>}
          {aiNotice && (
            <p className="ai-feedback ai-feedback-success">{aiNotice}</p>
          )}
        </div>

        <div className="form-group form-group-full">
          <label htmlFor="deskripsi">Deskripsi Buku (Opsional / Draf AI)</label>
          <textarea
            id="deskripsi"
            rows={3}
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            placeholder="Deskripsi buku dapat diisi manual atau lewat Generate AI lalu diedit sebelum disimpan"
          />
        </div>
      </div>

      <div className="form-aksi">
        <button type="submit" className="btn-simpan">
          {bukuDiedit ? 'Simpan Perubahan' : 'Tambah Buku'}
        </button>
        {bukuDiedit && (
          <button
            type="button"
            onClick={onBatalEdit}
            className="btn-batal"
          >
            Batal
          </button>
        )}
      </div>
    </form>
  )
}

function KartuBuku({ buku, onDetail, onEdit, onHapus }) {
  return (
    <div className="kartu">
      <div>
        <div className="kartu-header">
          <h3>{buku.judul}</h3>
          <span
            className={
              buku.tersedia
                ? 'status-badge status-tersedia'
                : 'status-badge status-habis'
            }
          >
            {buku.tersedia ? 'Tersedia' : 'Dipinjam'}
          </span>
        </div>
        <div className="kartu-body">
          <p>
            <strong>Penulis:</strong> {buku.penulis}
          </p>
          <p>
            <strong>Kategori:</strong> {buku.kategori}
          </p>
          <p>
            <strong>Tahun:</strong> {buku.tahunTerbit}
          </p>
        </div>
      </div>

      <div className="kartu-aksi">
        <button
          type="button"
          onClick={() => onDetail(buku.id)}
          className="btn-detail"
        >
          Detail
        </button>
        <button
          type="button"
          onClick={() => onEdit(buku)}
          className="btn-edit"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onHapus(buku.id)}
          className="btn-hapus"
        >
          Hapus
        </button>
      </div>
    </div>
  )
}

function DaftarBuku({ buku, onDetail, onEdit, onHapus }) {
  if (buku.length === 0) {
    return <p className="pesan-kosong">Belum ada data Buku.</p>
  }

  return (
    <div className="daftar">
      {buku.map((item) => (
        <KartuBuku
          key={item.id}
          buku={item}
          onDetail={onDetail}
          onEdit={onEdit}
          onHapus={onHapus}
        />
      ))}
    </div>
  )
}

function ModalDetail({ buku, onClose }) {
  if (!buku) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Detail Buku</h2>
          <button type="button" className="btn-close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="modal-body">
          <div className="detail-item">
            <span className="detail-label">ID Buku</span>
            <span className="detail-value">#{buku.id}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Judul</span>
            <span className="detail-value">{buku.judul}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Penulis</span>
            <span className="detail-value">{buku.penulis}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Penerbit</span>
            <span className="detail-value">{buku.penerbit}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Tahun Terbit</span>
            <span className="detail-value">{buku.tahunTerbit}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Kategori</span>
            <span className="detail-value">{buku.kategori}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Status</span>
            <span
              className={
                buku.tersedia
                  ? 'status-badge status-tersedia'
                  : 'status-badge status-habis'
              }
            >
              {buku.tersedia ? 'Tersedia' : 'Dipinjam'}
            </span>
          </div>
          <div className="detail-item detail-item-stack">
            <span className="detail-label">Deskripsi</span>
            <span className="detail-value detail-deskripsi">
              {buku.deskripsi || '-'}
            </span>
          </div>
        </div>
        <button type="button" onClick={onClose} className="btn-tutup-modal">
          Tutup
        </button>
      </div>
    </div>
  )
}

function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem(TOKEN_STORAGE_KEY) || '',
  )
  const [user, setUser] = useState(readStoredUser)
  const [authMessage, setAuthMessage] = useState('')
  const [buku, setBuku] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [bukuDiedit, setBukuDiedit] = useState(null)
  const [detailBuku, setDetailBuku] = useState(null)

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setToken('')
    setUser(null)
    setBuku([])
    setBukuDiedit(null)
    setDetailBuku(null)
    setAuthMessage('Sesi login berakhir atau tidak valid. Silakan login kembali.')
  }, [])

  function handleAuthSuccess(accessToken, userData) {
    localStorage.setItem(TOKEN_STORAGE_KEY, accessToken)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData))
    setAuthMessage('')
    setToken(accessToken)
    setUser(userData)
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setToken('')
    setUser(null)
    setBuku([])
    setBukuDiedit(null)
    setDetailBuku(null)
    setAuthMessage('')
  }

  const ambilDaftarBuku = useCallback(async () => {
    if (!token) {
      setBuku([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const res = await fetch(BOOKS_API_URL, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401) {
        handleUnauthorized()
        return
      }

      if (!res.ok) {
        throw new Error('Gagal mengambil data buku dari server')
      }

      const data = await res.json()
      setBuku(data)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Terjadi kesalahan saat menghubungi server.')
    } finally {
      setLoading(false)
    }
  }, [token, handleUnauthorized])

  useEffect(() => {
    void ambilDaftarBuku()
  }, [ambilDaftarBuku])

  // Tambah atau Update buku
  async function handleSimpanBuku(dataBuku) {
    try {
      if (bukuDiedit) {
        const res = await fetch(`${BOOKS_API_URL}/${bukuDiedit.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(dataBuku),
        })

        if (res.status === 401) {
          handleUnauthorized()
          return false
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => null)
          alert(
            `Gagal mengubah buku: ${extractErrorMessage(errData, 'Error')}`,
          )
          return false
        }

        setBukuDiedit(null)
      } else {
        const res = await fetch(BOOKS_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(dataBuku),
        })

        if (res.status === 401) {
          handleUnauthorized()
          return false
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => null)
          alert(
            `Gagal menambah buku: ${extractErrorMessage(errData, 'Error')}`,
          )
          return false
        }
      }

      await ambilDaftarBuku()
      return true
    } catch (err) {
      console.error(err)
      alert('Terjadi kesalahan saat menyimpan data.')
      return false
    }
  }

  // Hapus buku
  async function handleHapusBuku(id) {
    if (!window.confirm('Apakah kamu yakin ingin menghapus buku ini?')) {
      return
    }

    try {
      const res = await fetch(`${BOOKS_API_URL}/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401) {
        handleUnauthorized()
        return
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => null)
        alert(`Gagal menghapus buku: ${extractErrorMessage(errData, 'Error')}`)
        return
      }

      if (bukuDiedit && bukuDiedit.id === id) {
        setBukuDiedit(null)
      }

      await ambilDaftarBuku()
    } catch (err) {
      console.error(err)
      alert('Terjadi kesalahan saat menghapus data.')
    }
  }

  // Tampilkan detail buku
  async function handleLihatDetail(id) {
    try {
      const res = await fetch(`${BOOKS_API_URL}/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401) {
        handleUnauthorized()
        return
      }

      if (!res.ok) {
        throw new Error('Gagal memuat detail buku')
      }

      const data = await res.json()
      setDetailBuku(data)
    } catch (err) {
      console.error(err)
      alert(err.message)
    }
  }

  return (
    <main>
      <Header />

      {!token ? (
        <AuthForm
          onAuthSuccess={handleAuthSuccess}
          authMessage={authMessage}
        />
      ) : (
        <>
          <Ringkasan
            jumlah={buku.length}
            user={user}
            onLogout={handleLogout}
          />

          <FormBuku
            key={bukuDiedit ? `edit-${bukuDiedit.id}` : 'create-book'}
            token={token}
            onSimpanBuku={handleSimpanBuku}
            bukuDiedit={bukuDiedit}
            onBatalEdit={() => setBukuDiedit(null)}
            onUnauthorized={handleUnauthorized}
          />

          {loading && (
            <p className="pesan-loading">Memuat data buku dari server...</p>
          )}
          {error && <p className="pesan-error">{error}</p>}

          {!loading && !error && (
            <DaftarBuku
              buku={buku}
              onDetail={handleLihatDetail}
              onEdit={(item) => {
                setBukuDiedit(item)
                window.scrollTo({ top: 120, behavior: 'smooth' })
              }}
              onHapus={handleHapusBuku}
            />
          )}

          <ModalDetail
            buku={detailBuku}
            onClose={() => setDetailBuku(null)}
          />
        </>
      )}
    </main>
  )
}

export default App
