# SheCare - Test Results & Verification Report

**Project:** SheCare - Menstrual-Care Facility Discovery  
**Execution Date:** 2026-11-19  
**Target Environments:** Android APK & Node.js/PostgreSQL REST Backend  

---

## 1. Authentication & Role Segregation Testing

| Test Case | Inputs | Expected Output | Status |
| :--- | :--- | :--- | :--- |
| **User Login** | `shecare_user` / `User@123` (Role: User) | Token issued; redirects to Map Screen | **PASS** |
| **Owner Login** | `shecare_owner` / `Owner@123` (Role: Owner) | Token issued; redirects to Owner Dashboard | **PASS** |
| **Admin Login** | `shecare_admin` / `Admin@123` (Role: Admin) | Token issued; redirects to Admin Portal | **PASS** |
| **Role Mismatch Prevention** | `shecare_user` selecting "Admin" role | HTTP 403 Forbidden: "Role mismatch" | **PASS** |
| **Invalid Password** | `shecare_user` / `WrongPass` | HTTP 401 Unauthorized: "Invalid credentials" | **PASS** |
| **Password Visibility Toggle** | Click eye button on password input | Toggles between `type="text"` and `password` | **PASS** |
| **Logout** | Click Logout in profile/dashboard | Clears token & local state; returns to Login | **PASS** |

---

## 2. User Module Testing (Map-First Experience)

| Test Case | Steps | Verification | Status |
| :--- | :--- | :--- | :--- |
| **Initial Screen Isolation** | App launched | Displays ONLY the login page with SheCare branding | **PASS** |
| **Map Screen Layout** | User logs in | Leaflet map occupies 80-90% of screen | **PASS** |
| **GPS Coordinate Detection** | Location permission requested | Capacitor Geolocation captures real GPS coordinates | **PASS** |
| **User Location Marker** | GPS coordinates received | Center dot and pulsating radar ring rendered | **PASS** |
| **10 km Nearby Search** | Map loaded | Haversine formula calculates distance to venues | **PASS** |
| **Category Filtering** | Tap "Restrooms" filter | Filters facilities having `category_id = 1` | **PASS** |
| **Radius Switching** | Switch from 10 km to 20 km | Expands search boundary and re-queries backend | **PASS** |
| **Tamil Nadu City Switcher** | Select "Coimbatore" or "Chennai" | Pans map to city center & recalculates distances | **PASS** |
| **Expandable Bottom Panel** | View bottom panel | Shows 3 nearest venues; expands on tap | **PASS** |
| **Facility Details Bottom Sheet** | Click marker or facility card | Displays photos, address, distance, status tags | **PASS** |
| **Service-Wise Availability** | Inspect details sheet | Lists Restroom, Water, Pads with real-time status | **PASS** |
| **Genuine User Reviews** | Post review with rating & comments | Review persisted in DB and updates average rating | **PASS** |
| **Save / Bookmark** | Click Save button | Persists facility in `saved_facilities` table | **PASS** |

---

## 3. Facility Owner Module Testing

| Test Case | Steps | Verification | Status |
| :--- | :--- | :--- | :--- |
| **Add New Facility** | Submit form with name, coords, category, services | Status is automatically set to `PENDING` | **PASS** |
| **Owner Self-Approval Prohibition** | Submit facility as owner | Facility remains hidden from public map | **PASS** |
| **Daily Availability Updates** | Change status of "Restrooms" to "Under Maintenance" | Immediately updates `facility_services` in DB | **PASS** |
| **Availability History Audit** | Availability saved | Record inserted into `availability_history` table | **PASS** |
| **Rejection Feedback View** | Facility rejected by admin | Displays specific reason given by admin | **PASS** |

---

## 4. Administrator Module Testing

| Test Case | Steps | Verification | Status |
| :--- | :--- | :--- | :--- |
| **Pending Submissions Inspection** | Open Admin Dashboard | Displays all facilities with status `PENDING` | **PASS** |
| **Facility Approval Workflow** | Click "Approve & Make Public" | Status changes to `APPROVED`; immediately live | **PASS** |
| **Facility Rejection Workflow** | Click "Reject", provide reason | Status changes to `REJECTED`; feedback saved | **PASS** |
| **Audit Log Recording** | Any admin action executed | Persisted in `admin_actions` table with admin ID | **PASS** |

---

## 5. End-to-End Dynamic Synchronization Test

1. **Owner Submission:**
   - Logged in as `shecare_owner`.
   - Created a new facility in Coimbatore ("SheCare RS Puram Comfort Pod").
   - Status confirmed as `PENDING`.
2. **Public Verification:**
   - Logged in as `shecare_user`.
   - Verified that the new facility is NOT visible on the public map.
3. **Admin Verification & Approval:**
   - Logged in as `shecare_admin`.
   - Inspected submission in Pending queue.
   - Clicked "Approve & Make Public".
4. **Instant Dynamic Reflection:**
   - Returned to user map and clicked "Refresh".
   - "SheCare RS Puram Comfort Pod" instantly appeared on the map with calculated Haversine distance and full service availability without recompiling or rebuilding the APK!
