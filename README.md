# BiteSpeed Identity Reconciliation Service

A web service that identifies and tracks customer identity across multiple purchases using different contact information.

## Setup

```bash
npm install
npm run build
npm start
```

Server runs on `http://localhost:3000`

## API Endpoint

### POST /identify

Identifies and consolidates customer contacts.

**URL:** `http://localhost:3000/identify`  
**Method:** `POST`  
**Content-Type:** `application/json`

**Request Body:**

```json
{
  "email": "string (optional)",
  "phoneNumber": "string or number (optional)"
}
```

**Response:**

```json
{
  "contact": {
    "primaryContatctId": 1,
    "emails": ["primary@example.com", "secondary@example.com"],
    "phoneNumbers": ["123456", "789012"],
    "secondaryContactIds": [2, 3]
  }
}
```

## Test Scenarios

### 1. Create New Contact

```json
{
  "email": "abc@gmail.com",
  "phoneNumber": "123456"
}
```

### 2. Link Contact (Same Phone, New Email)

```json
{
  "email": "xyz@gmail.com",
  "phoneNumber": "123456"
}
```

### 3. Query by Phone Only

```json
{
  "phoneNumber": "123456"
}
```

### 4. Query by Email Only

```json
{
  "email": "abc@gmail.com"
}
```

### 5. Merge Two Primary Contacts

Create first contact:

```json
{
  "email": "abc@gmail.com",
  "phoneNumber": "919191"
}
```

Create second contact:

```json
{
  "email": "xyz@gmail.com",
  "phoneNumber": "717171"
}
```

Merge them:

```json
{
  "email": "abc@gmail.com",
  "phoneNumber": "717171"
}
```
