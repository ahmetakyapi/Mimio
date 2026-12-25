# Ekranlar

Her ekran tek işe hizmet eder. Yeni bir öge eklemeden önce o işi kolaylaştırıp
kolaylaştırmadığına bakılır.

## Ekran Detayları

| Ekran | Kim | Tek İş | Kalıp | Birincil Eylem | Sıradaki Adım | Durumlar |
|---|---|---|---|---|---|---|
| Tanıtım | İlk kez gelen terapist | Ürünün ne yaptığını oynayarak anlamak | Dev başlık, altında imlece ve dokunuşa tepki veren blok zemini, ortasında oynanan tahta, yanında kendini yazan not; ardından tek konulu bölümler | Ücretsiz Başlayın | Kayıt | Hareket azaltmada zemin durur, oyun yine oynanır |
| Giriş ve Kayıt | Terapist | Hesaba girmek | Solda form, sağda oyun çizimi | Giriş Yap / Hesabı Oluştur | Bugün | Hata alanın altında, şifre yardımı |
| Bugün | Günün başındaki terapist | Sıradaki seansı başlatmak | Tek öne çıkan seans, haftanın blok kuleleri, günün akışı ve istisnalar | Seansı Başlat | Canlı seans | Danışan yok, bugün seans yok |
| Danışanlar | Terapist | Kişiyi bulmak | Tablo; telefonda satır listesi | Yeni Danışan | Danışan dosyası | Boş liste, eşleşme yok |
| Danışan Dosyası | Seansa hazırlanan terapist | Gidişatı görmek | Üç sekme, yanda hedef ve profil | Seansı Başlat | Canlı seans | Seans yok, hedef yok |
| Haftalık Plan | Haftayı kuran terapist | Seansları güne yerleştirmek | Yedi sütun; telefonda gün listesi | Seans Planla | Bugün | Boş hafta |
| Oyunlar | Terapist | Oyunu seçmek | Yedi çizim, üstte tek satır öneri | Öneriyi Başlat | Canlı seans | Danışan seçilmemiş |
| Canlı Seans | Terapist ve danışan | Oynamak ve gözlemek | Sahne, yanında destek ve not | Oyunu Başlat | Sonuç | Hazır, oyunda, duraklatıldı |
| Oyun Sonucu | Danışan | Nasıl geçtiğini söylemek | Tek ortalı sütun | Seansı Değerlendir | Değerlendirme | Set içinde sıradaki oyun |
| Değerlendirme | Terapist | Notu tamamlamak | Solda sonuç, sağda hazır taslak | Notu Kaydet | Bugün | Yarım kalan oyun |
| Seans Notları | Terapist | Eski notu okumak | Liste ve okuma alanı | Yeni Not | Danışan dosyası | Not yok |
| İlerleme Raporu | Terapist, aile | Dönemi belgelemek | Tek sayfa belge | PDF Kaydet | Paylaşım | Dönemde seans yok |
| Aktiviteler | Terapist | Ev çalışması seçmek | Liste ve ayrıntı | Plana Ekle | Haftalık plan | Eşleşme yok |
| Ayarlar | Terapist | Tercih değiştirmek | Başlıklı satırlar | Yok | | Çevrimdışı kayıt |

## Kurallar

- Ekranda en çok bir dolu düğme bulunur.
- Az kullanılan eylemler başlıktaki "…" menüsündedir.
- Telefonda gezinme alttaki beş sekmededir; "Daha" kalan ekranları açar.
- Seans sırasında kenar çubuğu ve bildirimler görünmez.

## Görsel Dil

- Tanıtım, kapaklar ve oyun tahtası aynı sakin zeminde durur: açık temada soluk mavi, koyu temada kısık lacivert (`--color-field`, `game.css` `--a-*`).
- Dört blok tonu alanı anlatır: mavi bilişsel, yeşil motor, mor görsel, sarı bellek (`blockTone`). Simge renkleri iki temada da aynıdır.
- Kapaklar durağan resim değil, oyunun kendisini oynayan izometrik sahnelerdir (`components/blocks/engine.ts`, `GameCover`). Ekran dışında durur, azaltılmış harekette tek kare çizer.
