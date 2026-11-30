# 🌸 SheCare - Menstrual-Care Facility Discovery Android Application

> **Tagline:** Find Care. Access Support. Stay Informed.  
> **Platform:** Android (Capacitor Native Application) & Web API Server  
> **Geographic Focus:** Tamil Nadu (Coimbatore, Chennai, Madurai, Salem, Tiruppur, Erode, Tiruchirappalli, Vellore, Thanjavur, Tirunelveli)

---

## 📱 Application Overview

**SheCare** is a location-based menstrual-care facility discovery application built from the ground up to assist women in locating clean, safe, and accessible:
- **Restrooms:** Private, sanitary, women-friendly washrooms.
- **Menstrual Products:** Sanitary pad vending machines, tampons, cups, and dispensaries.
- **Water Facilities:** Continuous clean running wash water.
- **Hygiene Facilities:** Touchless handwash stations, antibacterial soap, and sanitizers.
- **Disposal Facilities:** Sanitary incinerators and touchless pedal waste bins.
- **Healthcare Facilities:** Primary health centers, emergency first-aid, and medical support.
- **Menstrual Support:** Counseling kiosks, emergency hotlines, and peer support.

---

## 👥 Three Dedicated Role Portals

SheCare provides three role-based experiences with server-side authorization:

### 1. 🌸 User Portal (Map-First Experience)
- **Map Coverage (80–90% Screen):** Leaflet interactive map powered by OpenStreetMap tiles (no Google Maps API key or billing dependency).
- **GPS Location Detection:** Integrates Capacitor Geolocation to detect real-time GPS coordinates and display the user's location with a live pulsing indicator.
- **10 km Nearby Search:** Default 10 km discovery radius with customizable filters (2 km, 5 km, 10 km, 20 km, 50 km).
- **Dynamic Tamil Nadu Navigation:** Quick one-tap switcher across key cities (Coimbatore, Chennai, Madurai, Salem, etc.).
- **Expandable Bottom Sheet:** Shows 3 nearest facilities initially, expandable to full view while keeping the map visible.
- **Service-Wise Availability:** Real-time statuses for every service (*Available*, *Unavailable*, *Temporarily Unavailable*, *Under Maintenance*, *Unknown*).
- **Genuine Reviews & Ratings:** User reviews with ratings (1–5 stars), cleanliness scores, and privacy ratings.
- **Four Bottom Navigation Tabs:** Map, Saved, Updates, and Profile.

### 2. 🏢 Facility Owner Portal
- **Managed Facilities:** View all submitted venues with real-time status badges (*PENDING*, *APPROVED*, *REJECTED* with administrator rejection feedback).
- **Add Facility:** Register venue details, city, address, exact GPS coordinates, operating hours, and photos. Status automatically becomes **PENDING**.
- **Daily Availability Management:** Update service statuses on a daily basis with immediate database synchronization.
- **Strict Integrity Rule:** Facility owners cannot approve their own submissions.

### 3. 🛡️ Administrator Portal
- **Pending Verifications:** Review submitted coordinates, facility photos, and selected services.
- **One-Click Approval:** Instantly updates database status to `APPROVED`, publishing the facility to the live public map without needing an APK update.
- **Rejection Workflow:** Requires a mandatory rejection reason to guide facility owners.
- **Governance & Monitoring:** Monitor outdated availability records, audit logs, and user feedback reports.

---

## 🔑 Demonstration Accounts

| Role | Username | Password | Purpose |
| :--- | :--- | :--- | :--- |
| **User** | `shecare_user` | `User@123` | Map discovery, reviews, saved items |
| **Facility Owner** | `shecare_owner` | `Owner@123` | Add venue, daily availability updates |
| **Admin** | `shecare_admin` | `Admin@123` | Verification, approvals, governance |

*All accounts are securely seeded using Bcrypt password hashing (10 salt rounds).*

---

## 🛠️ Technology Stack

- **Frontend:** Angular 17, TypeScript, HTML5, CSS3.
- **Mobile Packaging:** Capacitor 5 (Android).
- **Interactive Map:** Leaflet 1.9, OpenStreetMap Tiles.
- **Geolocation:** `@capacitor/geolocation`.
- **Backend:** Node.js, Express.js, TypeScript REST APIs.
- **Database:** PostgreSQL (with embedded zero-dependency SQLite fallback engine).
- **Security:** JWT authentication, Bcrypt password hashing, Role Guards.

---

## 📦 Android APK Deliverables

The compiled Android application packages are available in the `builds/` folder:
- **Debug APK:** `builds/shecare-debug.apk`
- **Release APK:** `builds/shecare-release.apk`

---

## 🚀 How to Run the Application

### 1. Start the Backend Server
```bash
cd backend
npm install
npm run build
npm start
```
The server will run on `http://localhost:3000` (and `http://10.0.2.2:3000` for Android emulator).

### 2. Run the Web Application
```bash
cd frontend
npm install
npm run build
npx ng serve
```
Open `http://localhost:4200` in your browser.

### 3. Install on Android Phone / Emulator
```bash
# Install debug APK to a connected device
adb install builds/shecare-debug.apk
```

---

## 🌐 Dynamic Backend Connection Settings

SheCare includes an in-app **Backend Connection Manager** accessible at the bottom of the Login screen. You never need to rebuild the APK when switching networks or laptops:

### 1. Mode 1: PC (Browser / Android Emulator)
- Automatically resolves to `http://localhost:3000` (in browser) or `http://10.0.2.2:3000` (in standard Android Emulator).

### 2. Mode 2: LAN (Real Android Phone over Wi-Fi)
- Connect both your development laptop and Android phone to the same Wi-Fi network.
- Enter your laptop's local IPv4 address (e.g. `10.20.135.203` or `192.168.1.100`) and port `3000`.
- Tap **Test Connection** to ping `GET /api/health`.
- Tap **Save & Apply URL** to persist the address inside Capacitor Preferences (`@capacitor/preferences`). All subsequent API queries automatically route to this URL.

### 3. Mode 3: USB (ADB Reverse Port Forwarding)
- Connect your phone via USB with USB Debugging enabled.
- Run on your laptop:
  ```bash
  adb reverse tcp:3000 tcp:3000
  ```
- The app routes to `http://127.0.0.1:3000` through the USB cable. Tap **Test Connection** to verify before saving.

---

## 🏥 Backend Health Check Endpoint

```http
GET /api/health
```

**Response:**
```json
{
  "status": "ok",
  "database": "connected",
  "version": "1.0.0",
  "timestamp": "2026-11-19T19:27:53.457Z"
}
```

---

## 🧪 Integration Workflow Test


1. **Login as Facility Owner:** Sign in with `shecare_owner` / `Owner@123`.
2. **Submit Facility:** Add "SheCare RS Puram Comfort Pod" in Coimbatore.
3. **Verify Status:** App displays **PENDING**.
4. **Login as Admin:** Sign in with `shecare_admin` / `Admin@123`.
5. **Approve Submission:** Click "Approve & Make Public".
6. **Login as User:** Sign in with `shecare_user` / `User@123`.
7. **Refresh Map:** The newly approved facility immediately appears on the Tamil Nadu map with live distance, photos, and availability!
