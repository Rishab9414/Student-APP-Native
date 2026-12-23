# GyanTutor ERP — Complete Backend API Documentation

This document defines all REST API endpoints, request payloads, and response schemas required by the **GyanTutor** React Native mobile application for **Student**, **Teacher**, and **Parent** logins.

> **Source Alignment:** Endpoints match `src/api/endpoints.ts`, and payload/response fields match `src/types/*` in the mobile codebase.

---

## 1. General Conventions

### Base URL
```
https://api.gyantutor.example.com/v1
```
*(Configured in mobile via `EXPO_PUBLIC_API_URL` in `src/config/environment.ts`.)*

### Standard Headers
| Header | Value | Required |
| :--- | :--- | :--- |
| `Content-Type` | `application/json` | Yes |
| `Accept` | `application/json` | Yes |
| `Authorization` | `Bearer <access_token>` | All protected endpoints |

### Standard Error Response
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid mobile number or password.",
    "details": []
  }
}
```
Common HTTP status codes:
- `200 OK` / `201 Created` — Success
- `400 Bad Request` — Validation error
- `401 Unauthorized` — Missing/expired access token (triggers `/auth/refresh`)
- `403 Forbidden` — Role or resource permission denied (e.g., parent accessing an unlinked student)
- `404 Not Found` — Record not found

---

## 2. Authentication & Session (Unified Single Login)

The mobile app uses **one single login screen** (Mobile Number + Password). The backend must look up the user by `mobile`, validate `password`, and automatically return `role` (`"student" | "teacher" | "parent"`) along with the role-specific `user` profile.

### 2.1 Login
**`POST /auth/login`** (Public)

**Request Payload:**
```json
{
  "mobile": "9876543210",
  "password": "123456"
}
```

**Response (`200 OK`) — Student Example:**
```json
{
  "session": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "def50200a8b9...",
    "role": "student",
    "userId": "stu-aarav",
    "expiresAt": "2026-12-14T12:00:00.000Z"
  },
  "user": {
    "id": "stu-aarav",
    "role": "student",
    "name": "Aarav Sharma",
    "mobile": "9876543210",
    "email": "aarav.sharma@gyantutor.edu.in",
    "avatarUrl": "https://cdn.gyantutor.example.com/avatars/stu-aarav.jpg",
    "schoolName": "GyanTutor Public School",
    "academicYear": "2026–27",
    "admissionNumber": "ADM20240012",
    "className": "8",
    "section": "A",
    "rollNumber": 12,
    "attendancePercentage": 92,
    "house": "Vivekananda House",
    "bloodGroup": "B+",
    "dateOfBirth": "2013-05-14",
    "fatherName": "Rajesh Sharma",
    "motherName": "Meera Sharma",
    "address": "42, Shanti Niketan, Sector 14, Gurugram, Haryana"
  }
}
```

**Response (`200 OK`) — Teacher Example (`user` object):**
```json
{
  "session": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "def50200...",
    "role": "teacher",
    "userId": "tch-priya",
    "expiresAt": "2026-12-14T12:00:00.000Z"
  },
  "user": {
    "id": "tch-priya",
    "role": "teacher",
    "name": "Priya Sharma",
    "mobile": "9876543211",
    "email": "priya.sharma@gyantutor.edu.in",
    "schoolName": "GyanTutor Public School",
    "academicYear": "2026–27",
    "employeeId": "EMP1005",
    "department": "Science",
    "designation": "PGT Teacher",
    "assignedClasses": ["8-A", "9-A", "10-B"],
    "subjects": ["Science", "Biology"],
    "joiningDate": "2019-07-01",
    "qualification": "M.Sc. Biology, B.Ed."
  }
}
```

**Response (`200 OK`) — Parent Example (`user` object):**
```json
{
  "session": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "def50200...",
    "role": "parent",
    "userId": "par-rajesh",
    "expiresAt": "2026-12-14T12:00:00.000Z"
  },
  "user": {
    "id": "par-rajesh",
    "role": "parent",
    "name": "Rajesh Sharma",
    "mobile": "9876543212",
    "email": "rajesh.sharma@example.com",
    "schoolName": "GyanTutor Public School",
    "academicYear": "2026–27",
    "occupation": "Senior Software Architect",
    "address": "42, Shanti Niketan, Sector 14, Gurugram, Haryana",
    "childIds": ["stu-aarav", "stu-ananya"]
  }
}
```

### 2.2 Refresh Token
**`POST /auth/refresh`**

**Request Payload:**
```json
{
  "refreshToken": "def50200a8b9..."
}
```

**Response (`200 OK`):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "new_refresh_token...",
  "expiresAt": "2026-12-14T18:00:00.000Z"
}
```

### 2.3 Get Current User
**`GET /auth/me`** (Protected)

**Response (`200 OK`):** Same shape as `/auth/login` (`{ "session": {...}, "user": {...} }`).

### 2.4 Logout
**`POST /auth/logout`** (Protected)

**Request Payload:** `{}`  
**Response (`200 OK`):**
```json
{ "success": true, "message": "Logged out successfully." }
```

---

## 3. Dynamic Menus & Dashboard Configuration

Menus and dashboard widgets are **server-driven** per authenticated user role.

### 3.1 Get Role Menus
**`GET /menus`** (Protected; role derived from JWT)

**Response (`200 OK`):**
```json
[
  {
    "id": "stu-menu-home",
    "code": "HOME",
    "name": "Home",
    "icon": "Home",
    "screenKey": "dashboard",
    "order": 1,
    "visible": true,
    "permission": "student.dashboard.view",
    "showInBottomTab": true,
    "tabRoute": "index",
    "badgeCount": 0,
    "submenus": []
  },
  {
    "id": "stu-menu-academics",
    "code": "ACADEMICS",
    "name": "Academics",
    "icon": "GraduationCap",
    "screenKey": "examinations",
    "order": 7,
    "visible": true,
    "permission": "student.academics.view",
    "showInBottomTab": false,
    "submenus": [
      {
        "id": "stu-sub-exams",
        "code": "EXAMS",
        "name": "Examination Schedule",
        "icon": "FileSpreadsheet",
        "screenKey": "examinations",
        "order": 1,
        "visible": true
      }
    ]
  }
]
```

### 3.2 Get Dashboard Widget Configuration
**`GET /dashboard/config`** (Protected; role derived from JWT)

**Response (`200 OK`):**
```json
[
  {
    "id": "stu-w-welcome",
    "code": "WELCOME",
    "title": "Welcome",
    "type": "welcome",
    "order": 1,
    "visible": true,
    "navigationTarget": "profile"
  },
  {
    "id": "stu-w-summary",
    "code": "SUMMARY_GRID",
    "title": "Overview",
    "type": "summary_grid",
    "order": 2,
    "visible": true
  }
]
```
Allowed `type` values: `welcome`, `child_selector`, `achievement_banner`, `summary_grid`, `quick_actions`, `quick_module_grid`, `timetable_events_split`, `upcoming_events`, `todays_timetable`, `upcoming_exams`, `recent_homework`, `learning_progress`, `recent_notices`, `my_classes`, `attendance_pending`, `homework_evaluation`, `leave_status`, `parent_messages`, `latest_results`, `transport_info`.

---

## 4. Student & Parent-Child APIs

> **Note for Parent Login:** For all student-scoped endpoints below, a **Student** token uses the logged-in student's ID automatically, while a **Parent** token passes `?studentId=stu-aarav` (backend must verify `studentId` belongs to `parent.childIds`, returning `403 Forbidden` otherwise).

### 4.1 Student Profile
**`GET /student/profile?studentId={id}`**  
**Response (`200 OK`):** `StudentProfile` object (same as `user` in Student Login).

### 4.2 Attendance
**`GET /student/attendance?studentId={id}&month=2026-12`**

**Response (`200 OK`):**
```json
{
  "summary": {
    "studentId": "stu-aarav",
    "month": "December 2026",
    "totalDays": 25,
    "presentDays": 23,
    "absentDays": 1,
    "lateDays": 1,
    "percentage": 92
  },
  "records": [
    {
      "id": "att-1",
      "studentId": "stu-aarav",
      "date": "2026-12-01",
      "status": "present",
      "remarks": null
    },
    {
      "id": "att-4",
      "studentId": "stu-aarav",
      "date": "2026-12-04",
      "status": "absent",
      "remarks": "Medical leave"
    }
  ]
}
```

### 4.3 Fee Details & Payment History
**`GET /student/fees?studentId={id}`**

**Response (`200 OK`):**
```json
{
  "overview": {
    "studentId": "stu-aarav",
    "academicYear": "2026–27",
    "totalFee": 45000,
    "paidAmount": 45000,
    "pendingAmount": 0,
    "dueDate": "2026-10-15",
    "status": "Paid",
    "components": [
      { "id": "fc-1", "title": "Tuition Fee (Q1–Q3)", "amount": 30000, "status": "paid" },
      { "id": "fc-2", "title": "Science Lab & Library Fee", "amount": 6000, "status": "paid" }
    ]
  },
  "paymentHistory": [
    {
      "id": "pay-1",
      "studentId": "stu-aarav",
      "receiptNo": "RCPT-2026-0812",
      "amount": 15000,
      "paidOn": "2026-10-10",
      "method": "UPI",
      "status": "Success",
      "term": "Term 3"
    }
  ]
}
```

**`POST /student/fees/pay`** (Initiate/record fee payment)  
**Request Payload:**
```json
{
  "studentId": "stu-ananya",
  "amount": 12000,
  "method": "UPI",
  "componentIds": ["fc-6"]
}
```
**Response (`201 Created`):**
```json
{
  "id": "pay-901",
  "studentId": "stu-ananya",
  "receiptNo": "RCPT-2026-4910",
  "amount": 12000,
  "paidOn": "2026-12-13",
  "method": "UPI",
  "status": "Success",
  "term": "Q3"
}
```

### 4.4 Homework List & Submission
**`GET /student/homework?studentId={id}&status=pending`**

**Response (`200 OK`):**
```json
[
  {
    "id": "hw-1",
    "className": "8",
    "section": "A",
    "subject": "Science",
    "title": "Cell Structure & Functions Diagram",
    "description": "Draw a neat labeled diagram of plant and animal cells.",
    "assignedDate": "2026-12-10",
    "dueDate": "2026-12-14",
    "teacherId": "tch-priya",
    "teacherName": "Priya Sharma",
    "status": "pending",
    "maxMarks": 20
  }
]
```

**`POST /student/homework/{homeworkId}/submit`**  
**Request Payload (`multipart/form-data` or JSON with uploaded file URL):**
```json
{
  "studentId": "stu-aarav",
  "attachmentName": "Aarav_Cell_Diagram.pdf",
  "attachmentUrl": "https://cdn.gyantutor.example.com/uploads/hw-1-aarav.pdf",
  "notes": "Completed all diagrams."
}
```
**Response (`200 OK`):** Updated `HomeworkItem` with `"status": "submitted"` and `"submittedAt"`.

### 4.5 Timetable
**`GET /student/timetable?studentId={id}&day=Monday`**

**Response (`200 OK`):**
```json
[
  {
    "id": "tt-1",
    "day": "Monday",
    "period": 1,
    "startTime": "08:30 AM",
    "endTime": "09:15 AM",
    "subject": "Science",
    "teacherId": "tch-priya",
    "teacherName": "Priya Sharma",
    "classLabel": "8-A",
    "room": "Room 204"
  }
]
```

### 4.6 Examination Schedule & Results
**`GET /student/examinations?studentId={id}`**
```json
[
  {
    "id": "exam-1",
    "title": "Unit Test 2",
    "classLabel": "8-A",
    "subject": "Science",
    "date": "2026-12-18",
    "startTime": "09:00 AM",
    "endTime": "10:30 AM",
    "room": "Hall A",
    "maxMarks": 50,
    "syllabus": "Chapters 7, 8 & 9"
  }
]
```

**`GET /student/results?studentId={id}`**
```json
[
  {
    "id": "res-1",
    "studentId": "stu-aarav",
    "examTitle": "Half-Yearly Examination",
    "term": "Term 1 (2026–27)",
    "publishedDate": "2026-10-25",
    "percentage": 91.4,
    "overallGrade": "A1",
    "rank": 3,
    "subjects": [
      {
        "subject": "Science",
        "marksObtained": 94,
        "maxMarks": 100,
        "grade": "A1",
        "remarks": "Excellent"
      }
    ]
  }
]
```

### 4.7 ID Card, Transport, Library & Leave
- **`GET /student/id-card?studentId={id}`** → `{ studentId, admissionNumber, name, classSection, rollNumber, bloodGroup, dateOfBirth, validUpto, emergencyContact, address, qrValue }`
- **`GET /student/transport?studentId={id}`** → `{ studentId, routeNumber, routeName, busNumber, driverName, driverMobile, attendantName, pickupStop, pickupTime, dropTime }`
- **`GET /student/library?studentId={id}`** → `[{ id, title, author, isbn, issuedToStudentId, issueDate, dueDate, status }]`
- **`POST /student/leave`**
  ```json
  {
    "studentId": "stu-aarav",
    "fromDate": "2026-12-15",
    "toDate": "2026-12-16",
    "leaveType": "Medical Leave",
    "reason": "Doctor appointment"
  }
  ```

---

## 5. Teacher APIs

### 5.1 Teacher Profile & Assigned Classes
- **`GET /teacher/profile`** → `TeacherProfile`
- **`GET /teacher/classes`**
  ```json
  [
    {
      "id": "tc-8a",
      "className": "8",
      "section": "A",
      "classLabel": "8-A",
      "subject": "Science",
      "studentCount": 40,
      "roomNumber": "Room 204",
      "isClassTeacher": true
    }
  ]
  ```
- **`GET /teacher/classes/{classLabel}/students`**
  ```json
  [
    {
      "id": "stu-aarav",
      "name": "Aarav Sharma",
      "admissionNumber": "ADM20240012",
      "className": "8",
      "section": "A",
      "rollNumber": 12,
      "attendancePercentage": 92,
      "parentName": "Rajesh Sharma",
      "parentMobile": "9876543212"
    }
  ]
  ```

### 5.2 Mark Class Attendance
**`POST /teacher/attendance`**

**Request Payload:**
```json
{
  "classLabel": "8-A",
  "date": "2026-12-13",
  "entries": [
    { "studentId": "stu-aarav", "status": "present" },
    { "studentId": "stu-diya", "status": "present" },
    { "studentId": "stu-kabir", "status": "absent" }
  ]
}
```
**Response (`200 OK`):**
```json
{ "success": true, "savedCount": 3, "date": "2026-12-13" }
```

### 5.3 Homework Management & Evaluation
- **`GET /teacher/homework`** → List of `HomeworkItem` created by teacher
- **`POST /teacher/homework`** (Create Homework)
  ```json
  {
    "className": "8",
    "section": "A",
    "subject": "Science",
    "title": "Light & Reflection Worksheet",
    "description": "Complete Q1 to Q8.",
    "dueDate": "2026-12-18",
    "maxMarks": 20
  }
  ```
- **`PUT /teacher/homework/{homeworkId}`** (Edit Homework)
- **`GET /teacher/homework/{homeworkId}/submissions`**
  ```json
  [
    {
      "id": "sub-1",
      "homeworkId": "hw-1",
      "studentId": "stu-diya",
      "studentName": "Diya Verma",
      "rollNumber": 13,
      "submittedAt": "2026-12-12 09:15 AM",
      "attachmentName": "Diya_Cell_Diagram.pdf",
      "status": "submitted",
      "maxMarks": 20
    }
  ]
  ```
- **`POST /teacher/homework/submissions/{submissionId}/evaluate`**
  ```json
  {
    "marksObtained": 18,
    "feedback": "Well labeled diagrams!"
  }
  ```

### 5.4 Marks Entry
**`POST /teacher/marks`**

**Request Payload:**
```json
{
  "examId": "exam-1",
  "classLabel": "8-A",
  "subject": "Science",
  "records": [
    { "studentId": "stu-aarav", "marksObtained": 47, "maxMarks": 50 },
    { "studentId": "stu-diya", "marksObtained": 45, "maxMarks": 50 }
  ]
}
```
**Response (`200 OK`):**
```json
{ "success": true, "updatedCount": 2 }
```

### 5.5 Teacher Leave & Timetable
- **`GET /teacher/timetable`** → `TimetableSlot[]`
- **`GET /teacher/leave`** → `LeaveRequestItem[]`
- **`POST /teacher/leave`**
  ```json
  {
    "fromDate": "2026-12-24",
    "toDate": "2026-12-24",
    "leaveType": "Casual Leave",
    "reason": "Personal work"
  }
  ```

---

## 6. Parent APIs

### 6.1 Linked Children
**`GET /parent/children`**

**Response (`200 OK`):**
```json
[
  {
    "id": "stu-aarav",
    "name": "Aarav Sharma",
    "admissionNumber": "ADM20240012",
    "className": "8",
    "section": "A",
    "classSection": "Class 8-A",
    "rollNumber": 12,
    "attendancePercentage": 92,
    "feeStatus": "Paid",
    "pendingHomeworkCount": 3,
    "upcomingExamsCount": 2
  },
  {
    "id": "stu-ananya",
    "name": "Ananya Sharma",
    "admissionNumber": "ADM20250045",
    "className": "5",
    "section": "B",
    "classSection": "Class 5-B",
    "rollNumber": 7,
    "attendancePercentage": 96,
    "feeStatus": "Pending",
    "pendingHomeworkCount": 2,
    "upcomingExamsCount": 1
  }
]
```

### 6.2 PTM Appointment Booking
- **`GET /parent/ptm?studentId={id}`** → `PTMAppointment[]`
- **`POST /parent/ptm`**
  ```json
  {
    "studentId": "stu-aarav",
    "teacherId": "tch-priya",
    "date": "2026-12-19",
    "timeSlot": "10:30 AM - 10:45 AM",
    "purpose": "Mid-term Science project discussion"
  }
  ```
  **Response (`201 Created`):** `PTMAppointment` with `"status": "scheduled"`.

### 6.3 Parent–Teacher Communication
- **`GET /parent/messages?studentId={id}`**
  ```json
  [
    {
      "id": "msg-1",
      "parentId": "par-rajesh",
      "parentName": "Rajesh Sharma",
      "teacherId": "tch-priya",
      "teacherName": "Priya Sharma",
      "studentId": "stu-aarav",
      "senderRole": "teacher",
      "message": "Aarav performed very well in the Science lab activity today!",
      "timestamp": "2026-12-11 03:45 PM",
      "read": false
    }
  ]
  ```
- **`POST /parent/messages`** (Used by both Parent and Teacher)
  ```json
  {
    "studentId": "stu-aarav",
    "recipientId": "tch-priya",
    "message": "Thank you ma'am! Could you share next week's quiz syllabus?"
  }
  ```

### 6.4 Authorized Pickup Persons
**`GET /parent/pickups?studentId={id}`**
```json
[
  {
    "id": "pick-1",
    "studentId": "stu-aarav",
    "name": "Rajesh Sharma",
    "relation": "Father",
    "mobile": "9876543212",
    "idProofType": "Aadhaar Card",
    "idProofLast4": "4821"
  }
]
```

---

## 7. Common APIs (All Roles)

### 7.1 Notices
**`GET /notices?page=1&limit=20`** (Filtered by JWT role on backend)
```json
[
  {
    "id": "not-1",
    "title": "Annual Science Exhibition 2026",
    "category": "Event",
    "date": "2026-12-12",
    "summary": "Students of Classes 5 to 10 are invited to showcase their working science models.",
    "content": "Full notice body...",
    "targetRoles": ["student", "teacher", "parent"],
    "isNew": true,
    "publishedBy": "Principal Office"
  }
]
```

### 7.2 Upcoming Events
**`GET /events`**
```json
[
  {
    "id": "evt-1",
    "title": "Science Exhibition",
    "date": "2026-12-14",
    "time": "10:00 AM",
    "venue": "Main Auditorium",
    "category": "Academic",
    "description": "Annual inter-house Science & Robotics exhibition."
  }
]
```

### 7.3 Notifications
- **`GET /notifications`** → `NotificationItem[]`
- **`PATCH /notifications/{id}/read`** → `{ "success": true }`
- **`GET /downloads`** → `DownloadItem[]` (filtered by role)
