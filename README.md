# Anime API

Weeb CLI için geliştirilen, resmi (QWHUEGQWUTWEGT) anime API'si için dökümantasyon.

---

## API Endpoints

### 1. Anime Listesi
Tüm animeleri sayfalamalı olarak getirir.

*   **URL:** `/animes`
*   **Metot:** `GET`
*   **Query Parametreleri:**
    *   `page` (Sayı): Sayfa numarası (Varsayılan: 1)
    *   `limit` (Sayı): Sayfa başına öğe (Varsayılan: 20, Max: 50)
*   **Yanıt Örneği:**
    ```json
    {
      "data": [{ "id": "...", "name": "...", "slug": "...", "first_image": "..." }],
      "page": 1,
      "limit": 20
    }
    ```

---

### 2. Anime Detayı
Belirli bir animenin tüm detaylarını (kategoriler, bölümler, ilişkili animeler) getirir.

*   **URL:** `/animes/:slug`
*   **Metot:** `GET`
*   **Parametreler:**
    *   `slug` (String): Animenin benzersiz URL adı.
*   **Yanıt:** `id`, `name`, `description`, `categories`, `episodes`, `related_animes` vb. içeren tam obje.

---

### 3. Anime Arama
İsim veya açıklama içerisinde anahtar kelime araması yapar.

*   **URL:** `/search`
*   **Metot:** `GET`
*   **Query Parametreleri:**
    *   `q` (String): Arama terimi (Min: 2 karakter).

---

### 4. Kategoriler
Sistemdeki tüm kategorileri ve ID'lerini listeler.

*   **URL:** `/categories`
*   **Metot:** `GET`

---

### 5. Kategoriye Göre Animeler
Belirli bir kategori ID'sine sahip animeleri listeler.

*   **URL:** `/categories/:id/animes`
*   **Metot:** `GET`

---

## Kategori ID Listesi

Aşağıdaki ID'leri kullanarak `/categories/:id/animes` endpoint'inden filtreleme yapabilirsiniz:

| ID | Kategori Adı | ID | Kategori Adı |
| :--- | :--- | :--- | :--- |
| **1** | Aksiyon | **18** | Mecha |
| **2** | Askeri | **19** | Müzikal |
| **3** | Bilim Kurgu | **20** | Okul |
| **4** | Büyü | **21** | Polisiye |
| **5** | Doğaüstü Güçler | **22** | Psikolojik |
| **6** | Dram | **23** | Romantizm |
| **7** | Ecchi | **24** | Seinen |
| **8** | Fantastik | **25** | Shoujo |
| **9** | Gerilim | **26** | Shounen |
| **10** | Gizem | **27** | Spor |
| **11** | Güçlü Ana Karakter | **28** | Süper Güçler |
| **12** | Hafif Romantizm | **29** | Tarihi |
| **13** | Harem | **30** | Yaşamdan Kesitler |
| **14** | Isekai | **31** | Zayıftan Güçlüye |
| **15** | Komedi | **32** | İntikam |
| **16** | Korku | **33** | Şeytanlar |
| **17** | Macera | | |

---

## Hata Kodları

| Kod | Açıklama |
| :--- | :--- |
| `400` | Hatalı istek (Eksik parametre vb.) |
| `403` | Yasaklı (IP adresi Temp Ban yemiş olabilir) |
| `404` | Kayıt bulunamadı |
| `429` | Çok fazla istek (Rate Limit aşıldı) |
| `500` | Sunucu hatası |

[Weeb CLI deposuna göz at](https://github.com/ewgsta/weeb-cli)
