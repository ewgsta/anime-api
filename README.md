# Anime API

Weeb CLI için geliştirilen, resmi (QWHUEGQWUTWEGT) anime API'si için dökümantasyon.

---

## API Dökümantasyonu

### Anime Listesi (GET /animes)
Tüm animeleri sayfalamalı olarak listeler.

**Parametreler:**
- page: Sayfa numarası (Varsayılan: 1)
- limit: Sayfa başına öğe (Varsayılan: 20)

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "6781edaad8b0745f144982ef",
      "name": "Ubel Blatt",
      "slug": "ubel-blatt",
      "first_image": "https://...",
      "season_number": 1
    }
  ],
  "page": 1,
  "limit": 20
}
```

---

### Anime Detayi (GET /animes/:slug)
Animenin bölümleri, kategorileri ve ilişkili içerikleriyle birlikte tüm detayını getirir.

**Parametreler:**
- :slug: Animenin benzersiz slug bilgisi (Orn: ubel-blatt).

**Response (200 OK):**
```json
{
  "data": {
    "id": "6781edaad8b0745f144982ef",
    "name": "Ubel Blatt",
    "description": "Destansı bir fantastik macera...",
    "categories": ["Aksiyon", "Macera"],
    "episodes": [
      {
        "episode_number": 1,
        "type": "TV",
        "sources": [
          { "label": "Primary (CDN)", "watch_url": "/watch/eyJpZCI6IjY3ODFlZGM3ZDhiMDc0NWYxNDQ5ODJmOSIsInNyYyI6ImJhY2tibGF6ZSIsInRzIjoxNzQxNTM4NTQzMTIxfQ==" },
          { "label": "Mirror 1", "watch_url": "/watch/..." }
        ]
      }
    ],
    "related_animes": [
      { "id": "...", "name": "...", "slug": "...", "first_image": "..." }
    ]
  }
}
```

---

### Video Stream (GET /watch/:token)
**Not:** Bu endpoint doğrudan video verisini (binary) döner. Token'lar zaman damgası içerir ve geçicidir. HTML5 Video Player ile uyumludur (Range headers desteklenir).

---

### Arama (GET /search)
İsim bazlı hızlı arama yapar.

**Parametreler:**
- q: Arama terimi (Minimum 2 karakter).

**Response (200 OK):**
```json
{
  "data": [
    {
      "id": "...",
      "name": "One Piece",
      "slug": "one-piece",
      "first_image": "..."
    }
  ]
}
```

---

### Kategoriler ve Filtreleme

| Endpoint | Aciklama |
| :--- | :--- |
| GET /categories | Tüm kategorileri ve ID'lerini listeler. |
| GET /categories/:id/animes | Belirli bir kategori ID'sine sahip tüm animeleri listeler. |

**Kategori ID Tablosu:**
1: Aksiyon, 2: Askeri, 3: Bilim Kurgu, 4: Büyü, 5: Doğaüstü, 6: Dram, 7: Ecchi, 8: Fantastik, 9: Gerilim, 10: Gizem... (Tamamı /categories endpoint'inden alınabilir).

---

## Hata Yonetimi

- 400 Bad Request: Eksik veya hatalı parametre.
- 403 Forbidden: IP Yasaklı veya Token Geçersiz.
- 404 Not Found: Kayıt bulunamadı.
- 429 Too Many Requests: Rate Limit aşıldı.
- 500 Internal Server Error: Beklenmedik sunucu hatası.
