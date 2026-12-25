# RotAI — Microsoft Azure 3 Katmanlı ve Yüksek Erişilebilirlikli (HA) Bulut Dağıtımı

Bu depo, **RotAI** (yapay zekâ destekli kariyer ve otonom iş eşleştirme platformu) uygulamasının **Microsoft Azure** bulut ortamına **IaaS / Rehost** stratejisiyle taşınmasını, yüksek erişilebilirlikli (High Availability) üç katmanlı mimarisini ve canlı failover doğrulamasını içermektedir.

* **Canlı Erişim Adresi (Load Balancer):** `http://68.210.93.16`
* **Demo Video:** https://drive.google.com/file/d/1u2nEFYVC-khK9TZmhM8YrC53lBz-DWGy/view?usp=drive_link
* **Rapor Linki:** https://drive.google.com/file/d/1rxJ0C-qJ0kSfo0P9OKNgrtVRnKdQEr1b/view?usp=drive_link

---

## 1. Mimari Özet

Tüm altyapı **Austria East** bölgesinde, `rotai-rg` kaynak grubu ve `vnet-austriaeast-1` sanal ağı altında izole edilmiştir.

| Katman | Kaynak Adı | Özel IP / Genel IP | Görev / Bileşenler |
| :--- | :--- | :--- | :--- |
| **Yük Dengeleyici** | `rotai-lb` | `68.210.93.16` (Public) | Azure Standard Load Balancer (`TCP/80` → `TCP/80`, `rotai-http-probe`) |
| **Uygulama Sunucusu 1** | `rotai-app-vm-1` | `172.16.1.4` | Nginx Reverse Proxy, React/Vite (dist), Node.js/Express (PM2) |
| **Uygulama Sunucusu 2** | `rotai-app-vm-2` | `172.16.1.5` (Public IP yok) | Nginx Reverse Proxy, React/Vite (dist), Node.js/Express (PM2) |
| **Veritabanı Katmanı** | `rotai-db-vm` | `172.16.0.4` | Docker üzerinde PostgreSQL (yalnızca özel ağ erişimi) |

---

## 2. Ağ İzolasyonu ve Güvenlik Tasarımı

* **Özel Ağ (VNet) Ayrımı:** Uygulama sunucuları (`172.16.1.x`) ile veritabanı sunucusu (`172.16.0.4`) aynı sanal ağda farklı alt ağlarda konumlandırılmıştır.
* **Bastion / Jump-Host Yaklaşımı:** `rotai-app-vm-2` doğrudan internete kapalıdır (Public IP tanımlanmamıştır); yönetim ve SSH erişimi yalnızca özel ağ üzerinden `rotai-app-vm-1` aracılığıyla sağlanır.
* **Yük Dengeleyici Girişi:** Dış dünyadan gelen tüm HTTP trafiği doğrudan sanal makineler yerine `rotai-lb` (`68.210.93.16`) ön uç IP adresinden karşılanır.
* **Gizli Bilgi Güvenliği:** `.env` dosyaları, SSH anahtarları ve veritabanı kimlik bilgileri sürüm kontrolüne dahil edilmemiştir.

---

## 3. Azure Load Balancer ve Yüksek Erişilebilirlik

* **Ön Uç IP Yapılandırması:** `rotai-lb-ip` (`68.210.93.16`)
* **Arka Uç Havuzu:** `rotai-backend-pool` (`rotai-app-vm-1` ve `rotai-app-vm-2`)
* **Sistem Durumu Yoklaması:** `rotai-http-probe` (`HTTP / Port 80`, `/` yolu)
* **Yük Dengeleme Kuralı:** `rotai-http-rule` (`TCP / 80` → `Backend 80`)

### Canlı Failover (Kesintisizlik) Testi
1. `http://68.210.93.16` üzerinden giriş yapılarak uygulamanın aktif olarak çalıştığı doğrulandı.
2. Azure Portal üzerinden `rotai-app-vm-2` sanal makinesi durduruldu (`Stop`).
3. `rotai-http-probe` sağlık yoklaması düşen düğümü otomatik olarak havuzdan çıkardı.
4. `http://68.210.93.16` sayfası yenilendiğinde uygulamanın **kesintisiz olarak** `rotai-app-vm-1` üzerinden hizmet vermeye devam ettiği doğrulandı.

---

## 4. Kullanılan Teknolojiler

* **Bulut & Altyapı:** Microsoft Azure (VM, VNet, Load Balancer, Cloud Shell / Azure CLI)
* **Sunucu & Süreç Yönetimi:** Ubuntu Linux, Nginx, PM2, Docker
* **Ön Yüz:** React, Vite, TypeScript
* **Arka Yüz & Veritabanı:** Node.js, Express.js, Prisma ORM, PostgreSQL

---

## 5. Ekran Görüntüleri

* **Azure Kaynak Grubu (`rotai-rg`):**
* <img width="1917" height="871" alt="Ekran görüntüsü 2026-12-25 141135" src="https://github.com/user-attachments/assets/af574301-9ed8-479b-8404-30e3c9b0eece" />

* **Load Balancer ve Arka Uç Havuzu (`rotai-lb`):**
* <img width="1913" height="796" alt="Ekran görüntüsü 2026-12-25 142346" src="https://github.com/user-attachments/assets/cad79dd5-349a-4bc6-a90a-a2fa9845511b" />

* **Canlı Uygulama Arayüzü (`68.210.93.16`):**
<img width="1902" height="955" alt="Ekran görüntüsü 2026-12-25 141016" src="https://github.com/user-attachments/assets/e2637087-8b1a-45d4-b24c-c04501623f64" />



## 6. Gelecek Geliştirmeler

* Azure for Students kotası nedeniyle IaaS (`rotai-db-vm`) üzerinde Docker ile çalıştırılan veritabanının, yönetilen PaaS servisi olan **Azure Database for PostgreSQL Flexible Server**'a taşınması.
* Alan adı ve **HTTPS (SSL/TLS)** sertifikası yapılandırması.
* **GitHub Actions** ile otomatik derleme ve dağıtım (CI/CD) hattının kurulması.

