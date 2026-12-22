# RotAI – Yapay Zekâ Destekli Kariyer Platformu

RotAI, iş arayan adaylar ile işverenleri yapay zekâ destekli analiz ve eşleştirme mekanizmalarıyla bir araya getirmeyi amaçlayan akıllı kariyer platformudur.

Platform; CV analizi, aday profili oluşturma, iş ilanı eşleştirme, işveren tarafında aday değerlendirme ve kişiselleştirilmiş kariyer desteği gibi özellikleri tek bir sistemde sunar.

## Temel Özellikler

- **Akıllı CV Analizi:** CV belgelerinden aday bilgilerini, yetkinlikleri ve deneyimleri yapılandırılmış biçimde çıkarma.
- **Yapay Zekâ Destekli Eşleştirme:** Aday profilleri ile iş ilanlarını beceri, deneyim, eğitim ve proje kriterlerine göre değerlendirme.
- **CV Stüdyosu:** İş ilanlarına yönelik CV iyileştirme ve özelleştirme.
- **Aday Paneli:** Profil, CV, başvuru ve kariyer süreçlerini yönetme.
- **İşveren Paneli:** İş ilanı oluşturma, adayları inceleme ve değerlendirme.
- **Otonom İş İlanı Toplama:** Harici kariyer platformlarından ilanları toplama ve insan onayına sunma.
- **İnsan Denetimli Yapay Zekâ:** Kritik otomatik işlemlerde insan onayını sürece dahil etme.

## Teknolojiler

| Katman | Teknolojiler |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Veritabanı | PostgreSQL, Prisma ORM |
| Yapay Zekâ | Qwen2.5-VL-7B, QLoRA Fine-Tuning, Gemini API |
| Harici Servisler | Python, FastAPI, n8n |
| Geliştirme ve Test | Git, Docker, Node.js Test Runner |

## Sistem Mimarisi

```text
                    ROTAI PLATFORMU
                           |
             +-------------+-------------+
             |                           |
       React Frontend              Backend API
       (Vite / TypeScript)       (Node.js / Express)
                                         |
                    +--------------------+------------------+
                    |                    |                  |
               PostgreSQL           AI Services        External Services
               (Prisma ORM)         (CV Analysis)      (FastAPI / n8n)
                                         |
                                  Qwen2.5-VL-7B
                                  Custom QLoRA

## Proje Yapısı

RotAI/
├── backend/
├── frontend/
├── Kariyerium-CV-Model-Research/
├── CV_MODEL_TRAINING_GUIDE.md
├── SmartCareer_CV_Model_Training.ipynb
├── colab_inference_server.py
├── cv_schema.json
├── dataset_creation.py
├── inference.py
└── README.md


Yerel Kurulum
Gereksinimler
- Node.js
- npm
- PostgreSQL veya Docker Desktop
- Python (AI servisleri için)
Backend
cd backend
npm install


.env.example dosyasını .env olarak kopyalayın ve ortam değişkenlerini yapılandırın.
npm run build


Frontend
cd frontend
npm install
npm run dev


Yapay Zekâ Modeli
RotAI'nin CV analiz katmanında Qwen2.5-VL-7B tabanlı, QLoRA yöntemiyle özelleştirilmiş model yaklaşımı kullanılmaktadır.

Detaylar için: CV Model Training Guide
Güvenlik
- API anahtarları ve parolalar .env dosyalarında tutulmalıdır.
- Gerçek kullanıcı CV'leri ve özel veri setleri repository'ye eklenmemelidir.
- Gizli bilgiler kaynak koduna yazılmamalıdır.
Proje Durumu
RotAI, akademik bitirme projesi kapsamında geliştirilmektedir. Bulut dağıtımı ve servis entegrasyonları geliştirme sürecinin parçalarıdır.
Lisans
Bu proje akademik amaçlarla geliştirilmiştir. Lisans ve kullanım koşulları ayrıca belirlenecektir.



```powershell
