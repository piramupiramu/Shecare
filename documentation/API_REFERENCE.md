# SheCare - REST API Reference

Base URL (Local/Web): `http://localhost:3000/api`  
Base URL (Android Emulator): `http://10.0.2.2:3000/api`  
Base URL (Mobile LAN): `http://<YOUR_LAN_IP>:3000/api`

---

## 1. Authentication APIs

### 1.1 Login
- **Endpoint:** `POST /api/auth/login`
- **Body:**
```json
{
  "username": "shecare_user",
  "password": "User@123",
  "role": "user"
}
```
- **Response (200 OK):**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOi...",
  "user": {
    "id": 1,
    "username": "shecare_user",
    "fullName": "Ananya Sharma",
    "phone": "+91 98765 43210",
    "role": "user",
    "roleId": 1
  }
}
```
- **Error Codes:**
  - `400 Bad Request`: Missing username or password.
  - `401 Unauthorized`: Invalid credentials.
  - `403 Forbidden`: Role mismatch (e.g., trying to login as admin with user account).

### 1.2 Current User Profile
- **Endpoint:** `GET /api/auth/me`
- **Header:** `Authorization: Bearer <TOKEN>`
- **Response (200 OK):** Returns authenticated user object.

---

## 2. Public Facility Discovery APIs

### 2.1 Nearby Facilities
- **Endpoint:** `GET /api/facilities/nearby`
- **Query Parameters:**
  - `lat` (number): User's current GPS latitude.
  - `lng` (number): User's current GPS longitude.
  - `radius` (number): Discovery search radius in kilometers (`2`, `5`, `10`, `20`, `50`). Default: `10`.
  - `category` (number, optional): Filter by category ID (1: Restrooms, 2: Products, 3: Water, 4: Hygiene, 5: Disposal, 6: Healthcare, 7: Support).
  - `city` (string, optional): Filter by city name.
  - `search` (string, optional): Text search query.
- **Response (200 OK):**
```json
{
  "count": 3,
  "radiusKm": 10,
  "userLocation": { "lat": 11.0168, "lng": 76.9558 },
  "facilities": [
    {
      "id": 1,
      "name": "SheCare Pink Restroom & Hygiene Center - Gandhipuram",
      "categoryId": 1,
      "categoryName": "Restrooms",
      "city": "Coimbatore",
      "fullAddress": "Gandhipuram Central Bus Stand Complex, Cross Cut Road, Coimbatore",
      "latitude": 11.0168,
      "longitude": 76.9558,
      "operatingHours": "05:00 AM - 11:00 PM",
      "distanceKm": 0,
      "isDemo": true,
      "avgRating": 4.8,
      "reviewCount": 12,
      "services": [
        { "id": 1, "name": "Restrooms", "status": "Available" },
        { "id": 2, "name": "Menstrual Products", "status": "Available" },
        { "id": 3, "name": "Water Supply", "status": "Available" }
      ]
    }
  ]
}
```

### 2.2 Facility Full Details
- **Endpoint:** `GET /api/facilities/:id`
- **Response (200 OK):** Complete facility details with photos, all services with statuses, and user reviews.

### 2.3 Post Review
- **Endpoint:** `POST /api/facilities/:id/reviews`
- **Header:** `Authorization: Bearer <TOKEN>`
- **Body:**
```json
{
  "rating": 5,
  "cleanlinessRating": 5,
  "privacyRating": 5,
  "comment": "Exceptionally clean with functional sanitary vending machine."
}
```

### 2.4 Save / Bookmark Facility
- **Endpoint:** `POST /api/facilities/:id/save`
- **Header:** `Authorization: Bearer <TOKEN>`
- **Response:** `{ "saved": true, "message": "Facility saved successfully." }`

### 2.5 List Saved Facilities
- **Endpoint:** `GET /api/facilities/saved/list`
- **Header:** `Authorization: Bearer <TOKEN>`

---

## 3. Facility Owner APIs

### 3.1 List Owner's Facilities
- **Endpoint:** `GET /api/owner/facilities`
- **Header:** `Authorization: Bearer <TOKEN>`

### 3.2 Add New Facility
- **Endpoint:** `POST /api/owner/facilities`
- **Header:** `Authorization: Bearer <TOKEN>` (Role: `facility_owner` or `admin`)
- **Body (Multipart / FormData):**
  - `name`: string
  - `description`: string
  - `categoryId`: number
  - `city`: string
  - `fullAddress`: string
  - `latitude`: number
  - `longitude`: number
  - `contactNumber`: string
  - `operatingHours`: string
  - `photoUrl`: string or image file
  - `services`: JSON array of `{ service_id, status }`
- **Behavior:** Status automatically set to `PENDING`. Owner cannot self-approve.

### 3.3 Daily Availability Updates
- **Endpoint:** `PUT /api/owner/facilities/:id/availability`
- **Header:** `Authorization: Bearer <TOKEN>`
- **Body:**
```json
{
  "updates": [
    { "serviceId": 1, "status": "Available" },
    { "serviceId": 2, "status": "Unavailable" },
    { "serviceId": 3, "status": "Available" }
  ]
}
```
- **Behavior:** Immediate database update, records entry in `availability_history`.

---

## 4. Admin APIs

### 4.1 Pending Approvals
- **Endpoint:** `GET /api/admin/pending-facilities`
- **Header:** `Authorization: Bearer <TOKEN>` (Role: `admin`)

### 4.2 Approve Facility
- **Endpoint:** `POST /api/admin/facilities/:id/approve`
- **Header:** `Authorization: Bearer <TOKEN>` (Role: `admin`)
- **Behavior:** Updates status to `APPROVED`, makes immediately live on public map, logs audit entry.

### 4.3 Reject Facility
- **Endpoint:** `POST /api/admin/facilities/:id/reject`
- **Header:** `Authorization: Bearer <TOKEN>` (Role: `admin`)
- **Body:**
```json
{
  "reason": "Provided GPS coordinates do not match the physical street address."
}
```

### 4.4 Approved Facilities
- **Endpoint:** `GET /api/admin/approved-facilities`

### 4.5 Facility Owners Roster
- **Endpoint:** `GET /api/admin/owners`

### 4.6 Reports & Audits
- **Endpoint:** `GET /api/admin/reports`
- **Endpoint:** `GET /api/admin/audit-logs`
