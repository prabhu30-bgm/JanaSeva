# JanaSeva Backend API Documentation

**Version:** 1.0.0  
**Base URL:** `http://localhost:5000/api`  
**WebSocket URL:** `http://localhost:5000`  
**Authentication Scheme:** Bearer Token (`Authorization: Bearer <accessToken>`) + HttpOnly Cookie (`refreshToken`)  
**Format:** JSON (`Content-Type: application/json`, `Accept: application/json`)

---

## Standard Response Envelopes

### Success Response
```json
{
  "success": true,
  "message": "Optional human-readable confirmation message",
  "data": { ... }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "message": "Descriptive error message",
    "code": "ERROR_CODE_STRING",
    "details": null
  }
}
```

---

## 1. Authentication & Identity (`/api/auth`)

### 1.1 Register User / Volunteer
- **Endpoint:** `POST /api/auth/register`
- **Access:** Public (Rate limited)
- **Request Body:**
  ```json
  {
    "name": "Aarav Sharma",
    "email": "volunteer@janaseva.org",
    "password": "Volunteer@123",
    "phone": "+91 98450 33445",
    "role": "volunteer"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Registration successful. Please verify your contact code.",
    "data": {
      "user": {
        "id": "672728...",
        "name": "Aarav Sharma",
        "email": "volunteer@janaseva.org",
        "role": "volunteer",
        "status": "pending",
        "isContactVerified": false,
        "volunteerId": "VOL-1001"
      },
      "requiresVerification": true
    }
  }
  ```

### 1.2 Verify Contact Code
- **Endpoint:** `POST /api/auth/verify-contact`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "volunteer@janaseva.org",
    "code": "123456"
  }
  ```
- **Response (200 OK):** Sets `refreshToken` HttpOnly cookie.
  ```json
  {
    "success": true,
    "message": "Contact verified successfully. Welcome to JanaSeva!",
    "data": {
      "user": { ... },
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6..."
    }
  }
  ```

### 1.3 Resend Verification Code
- **Endpoint:** `POST /api/auth/resend-verification`
- **Access:** Public
- **Request Body:** `{ "email": "volunteer@janaseva.org" }`

### 1.4 Login
- **Endpoint:** `POST /api/auth/login`
- **Access:** Public (Rate limited)
- **Request Body:**
  ```json
  {
    "email": "volunteer@janaseva.org",
    "password": "Volunteer@123"
  }
  ```
- **Response (200 OK):** Sets `refreshToken` HttpOnly cookie.
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "user": {
        "id": "672728...",
        "name": "Aarav Sharma",
        "email": "volunteer@janaseva.org",
        "role": "volunteer",
        "status": "active",
        "volunteerId": "VOL-1001",
        "points": 140,
        "level": "Senior Community Volunteer",
        "assignedHubs": ["HUB-01", "HUB-02"]
      },
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6..."
    }
  }
  ```

### 1.5 Refresh Access Token
- **Endpoint:** `POST /api/auth/refresh-token`
- **Access:** Requires valid `refreshToken` HttpOnly cookie
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6..."
    }
  }
  ```

### 1.6 Get Current User (`/me`)
- **Endpoint:** `GET /api/auth/me`
- **Access:** Authenticated (`Bearer <accessToken>`)
- **Response (200 OK):** Returns `{ "success": true, "data": { "user": { ... } } }`

### 1.7 Logout
- **Endpoint:** `POST /api/auth/logout`
- **Access:** Public / Authenticated
- **Response (200 OK):** Clears `refreshToken` cookie.

### 1.8 QR Identity Pass Generation
- **Endpoint:** `GET /api/auth/qr-identity`
- **Access:** Authenticated Volunteer
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "qrPayload": "JANASEVA:VOL:VOL-1001:179372...:8a4f9...",
      "volunteerId": "VOL-1001",
      "name": "Aarav Sharma",
      "issuedAt": "2026-11-03T21:00:00.000Z",
      "expiresAt": "2026-12-03T21:00:00.000Z"
    }
  }
  ```

### 1.9 Verify QR Identity (Kiosk Scan)
- **Endpoint:** `POST /api/auth/verify-qr-identity`
- **Access:** Public / Hub Kiosk
- **Request Body:** `{ "qrPayload": "VOL-1001" }` or cryptographic token string
- **Response (200 OK):** Returns volunteer identity payload.

---

## 2. Hub Management & Public Discovery (`/api/hubs`)

### 2.1 Get Public Impact Statistics
- **Endpoint:** `GET /api/hubs/stats/public`
- **Access:** Public (Direct database aggregation)
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "stats": {
        "totalResourcesRedistributed": 125,
        "activeHubs": 4,
        "verifiedVolunteers": 2,
        "completedDistributions": 1,
        "availableStock": 283
      }
    }
  }
  ```

### 2.2 List Hubs (with Radius & Category Filter)
- **Endpoint:** `GET /api/hubs`
- **Query Parameters:**
  - `status` (e.g. `active`)
  - `category` (e.g. `food`, `clothing`, `books`, `medical`)
  - `search` (text search in name, address, city)
  - `lat`, `lng`, `radius` (radius in kilometers using MongoDB `$geoWithin` spherical index)
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "hubs": [
        {
          "id": "672728...",
          "hubId": "HUB-01",
          "name": "Koramangala Community Point",
          "address": "80 Feet Rd, 4th Block, Koramangala",
          "city": "Bengaluru",
          "lat": 12.9352,
          "lng": 77.6245,
          "capacity": 500,
          "currentOccupancy": 158,
          "operatingStatus": "active",
          "operatingHours": "08:00 AM - 08:00 PM",
          "contactPhone": "+91 80 2553 0001",
          "categories": ["food", "clothing", "books", "medical"]
        }
      ],
      "total": 4
    }
  }
  ```

### 2.3 Get Hub Inventory
- **Endpoint:** `GET /api/hubs/:hubId/inventory`
- **Access:** Public
- **Response (200 OK):** Returns items with `qtyAvailable > 0`.

### 2.4 Get All Available Inventory Across Network
- **Endpoint:** `GET /api/hubs/inventory/all`
- **Query Parameters:** `category`, `search`, `hubId`

### 2.5 Get Batch Details
- **Endpoint:** `GET /api/hubs/inventory/batch/:batchId`

---

## 3. Hub Kiosk Shell & Collection Sessions (`/api/hubs/:hubId/...`)

### 3.1 Check Active Collection Session
- **Endpoint:** `GET /api/hubs/:hubId/collection-sessions/active/:userId`
- **Access:** Kiosk Terminal
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "reservation": {
        "reservationId": "RES-2026-001",
        "volunteerId": "VOL-1001",
        "batchId": "BATCH-FOOD-01",
        "itemName": "Nutritious Rice & Lentil Meal Packs",
        "quantity": 10,
        "unit": "portions",
        "status": "confirmed",
        "collectionToken": "PASS-8472"
      }
    }
  }
  ```

### 3.2 Verify Pass Code at Kiosk
- **Endpoint:** `POST /api/hubs/:hubId/collection-sessions/verify-pass`
- **Request Body:**
  ```json
  {
    "passPayload": "PASS-8472",
    "volunteerId": "VOL-1001"
  }
  ```
- **Response (200 OK):** Returns verified reservation and collection token.

### 3.3 Confirm Collection (Idempotent Stock Transition)
- **Endpoint:** `POST /api/hubs/:hubId/collection-sessions/confirm`
- **Headers:** `Idempotency-Key: <unique-key>`
- **Request Body:**
  ```json
  {
    "reservationId": "RES-2026-001",
    "volunteerId": "VOL-1001",
    "collectionToken": "PASS-8472",
    "idempotencyKey": "IDEM-CONFIRM-001"
  }
  ```
- **Behavior:**
  - Moves stock atomically from `qtyReserved` to `qtyDistributed`.
  - Marks reservation status as `collected`.
  - Awards volunteer activity points (+20).
  - Emits real-time Socket.IO `inventory:updated` and `reservation:updated` events.
  - Safe against duplicate calls via idempotency key and collected state guard.

### 3.4 Physical Donation Intake at Hub Kiosk
- **Endpoint:** `POST /api/hubs/:hubId/donate`
- **Request Body:**
  ```json
  {
    "volunteerId": "VOL-1001",
    "category": "food",
    "quantity": 25,
    "unit": "portions",
    "itemDescription": "Fresh Cooked Vegetable Biryani Packs",
    "details": { "dietaryType": "Vegetarian" }
  }
  ```
- **Behavior:**
  - Creates donation record with status `received`.
  - Creates new inventory batch available immediately for reservation.
  - Emits real-time Socket.IO broadcasts.

---

## 4. Volunteer Portal Operations (`/api/volunteers`)

All routes require `Authorization: Bearer <accessToken>`.

### 4.1 Volunteer Dashboard
- **Endpoint:** `GET /api/volunteers/dashboard`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "volunteer": { ... },
      "metrics": {
        "resourcesContributed": 140,
        "donationsSubmitted": 2,
        "collectionsCompleted": 3,
        "distributionsRecorded": 2
      },
      "activeReservations": [ ... ],
      "recentActivities": [ ... ]
    }
  }
  ```

### 4.2 Create Reservation (Concurrency-Safe Stock Lock)
- **Endpoint:** `POST /api/volunteers/reservations`
- **Request Body:**
  ```json
  {
    "hubId": "HUB-01",
    "batchId": "BATCH-FOOD-01",
    "quantity": 5
  }
  ```
- **Atomic Concurrency Guarantee:**
  ```javascript
  Inventory.findOneAndUpdate(
    { batchId, hubId, qtyAvailable: { $gte: quantity } },
    { $inc: { qtyAvailable: -quantity, qtyReserved: quantity } },
    { new: true }
  )
  ```
  Returns 400 `INSUFFICIENT_STOCK` if requested quantity exceeds available stock.

### 4.3 Cancel Reservation
- **Endpoint:** `POST /api/volunteers/reservations/:id/cancel`
- **Request Body:** `{ "reason": "Logistics rescheduling" }`
- **Behavior:** Atomically increments `qtyAvailable` and decrements `qtyReserved`.

### 4.4 Record Community Distribution
- **Endpoint:** `POST /api/volunteers/distributions`
- **Headers:** `Idempotency-Key: <unique-uuid>`
- **Request Body:**
  ```json
  {
    "reservationId": "RES-2026-001",
    "quantityDistributed": 5,
    "notes": "Distributed to families at transit camp",
    "location": "Transit Shelter Area"
  }
  ```

### 4.5 List Collected Items Ready for Distribution
- **Endpoint:** `GET /api/volunteers/collections`

### 4.6 Notifications & Activities
- `GET /api/volunteers/notifications`
- `PATCH /api/volunteers/notifications/:id/read`
- `GET /api/volunteers/activities`

---

## 5. Resource Catalogue (`/api/catalogue`)

- `GET /api/catalogue/categories`: Returns authoritative categories (`food`, `cloth`, `books`, `other`) with detailed safety guidance, packaging conditions, and verification criteria.
- `GET /api/catalogue/categories/:id`: Details for single category.

---

## 6. Admin Management (`/api/admin`)

- `GET /api/admin/users`: Complete list of platform volunteers and administrators.
- `PATCH /api/admin/users/:userId/status`: Update status (`active`, `suspended`, `inactive`).
- `DELETE /api/admin/users/:userId`: Delete user account.
- `GET /api/admin/analytics`: Aggregated platform totals.

---

## 7. Real-Time Socket.IO Events (`ws://localhost:5000`)

### Client Emits:
- `authenticate(token)`: Authenticates socket connection with JWT.
- `subscribe:hub(hubId)`: Joins room for real-time updates of specific hub.
- `unsubscribe:hub(hubId)`: Leaves room.

### Server Broadcasts:
- `inventory:updated`: Triggered when inventory changes (contains `hubId`, `batchId`, `qtyAvailable`).
- `hub:inventory:updated`: Sent to hub-specific room.
- `notification:new`: Dispatched directly to target user/volunteer room.
- `reservation:updated`: Dispatched on status change (`confirmed`, `collected`, `cancelled`).
- `activity:new`: Broadcast on platform distribution or donation activity.

