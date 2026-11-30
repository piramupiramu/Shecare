# SheCare - Architecture & System Design Document

**Application Name:** SheCare  
**Tagline:** Find Care. Access Support. Stay Informed.  
**Version:** 1.0.0

---

## 1. System Overview

SheCare is a location-based menstrual-care facility discovery application designed for women across Tamil Nadu. The system helps users quickly identify nearby:
- Menstrual-friendly restrooms
- Menstrual product availability (vending machines, pads, cups)
- Clean running water facilities
- Hygiene and sanitization stations
- Safe disposal units & incinerators
- Healthcare support & clinics
- Emergency menstrual care and assistance

---

## 2. Core Architecture

The architecture consists of three integrated tiers:

```
[ Android App (Capacitor + Angular + Leaflet) ]
                        │
                        ▼ (REST APIs / JSON)
        [ Node.js + Express + TypeScript Backend ]
                        │
                        ▼ (SQL Queries & Haversine Distance)
            [ PostgreSQL / Embedded Database Engine ]
```

### 2.1 Frontend Tier
- **Framework:** Angular 17 (Standalone Components, reactive state with RxJS).
- **Packaging:** Capacitor 5 with Android native wrapper.
- **Mapping:** Leaflet interactive map powered by OpenStreetMap tiles (no Google Maps API key or billing dependency).
- **Location:** Capacitor Geolocation plugin with native Android GPS permissions.
- **Design System:** Minimal, accessible pink-and-white healthcare theme (#E91E63, #FCE4EC, #FFFFFF, #1E293B).

### 2.2 Backend Tier
- **Server:** Node.js + Express with TypeScript.
- **Security:** Bcrypt password hashing (salt rounds = 10), JWT tokens, and strict server-side role authorization guards.
- **Distance Computation:** Haversine formula for exact distance calculations (km) between GPS coordinates and venue coordinates.
- **File Uploads:** Multer with file type restrictions (images only) and size constraints (5MB max).

### 2.3 Database Tier
- **Tables:**
  - `roles`: RBAC definition (`user`, `facility_owner`, `admin`).
  - `users`: Authenticated user accounts with bcrypt password hashes.
  - `facility_categories`: Standardized categories (Restrooms, Products, Water, Hygiene, Disposal, Healthcare, Support).
  - `services`: Granular service catalogue.
  - `facilities`: Facility metadata, GPS coordinates (latitude, longitude), operating hours, status (`PENDING`, `APPROVED`, `REJECTED`), and `is_demo` flag.
  - `facility_services`: Real-time availability status for each service at a facility (`Available`, `Unavailable`, `Temporarily Unavailable`, `Under Maintenance`, `Unknown`).
  - `availability_history`: Audit trail for every availability update.
  - `facility_photos`: Facility imagery.
  - `facility_submissions`: Owner submission lifecycle tracking.
  - `reviews`: Genuine user reviews, cleanliness ratings, and privacy ratings.
  - `reports`: User issue reporting and integrity flags.
  - `saved_facilities`: User bookmarks.
  - `admin_actions`: Administrative verification logs and audits.

---

## 3. Role-Based Access Control (RBAC)

The system enforces three distinct roles:

1. **User (`user`):**
   - Accesses map-first discovery within 10 km (or custom radius: 2, 5, 10, 20, 50 km).
   - Views verified facilities and clearly tagged demonstration data.
   - Accesses real-time service availability, address, photos, and reviews.
   - Posts authentic reviews and bookmarks facilities.

2. **Facility Owner (`facility_owner`):**
   - Submits new facilities (status defaults to `PENDING`).
   - Updates daily service availability with immediate real-time sync.
   - Monitors approval status and reads admin rejection reasons if rejected.
   - Cannot self-approve facilities.

3. **Admin (`admin`):**
   - Inspects pending submissions (photos, coordinates, amenities).
   - Approves facilities to instantly publish them on the public map.
   - Rejects non-compliant facilities with mandatory feedback reasons.
   - Monitors facility integrity, outdated records, and user reports.
