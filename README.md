# FoodBridge

> ### Intelligent Food Donation & Logistics Platform

<p align="center">

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)

![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![BullMQ](https://img.shields.io/badge/BullMQ-EA4C89?style=for-the-badge)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![PostGIS](https://img.shields.io/badge/PostGIS-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![MIT License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

</p>

A backend-focused full-stack web application that streamlines the food donation process by intelligently connecting food donors, NGOs, and volunteers through an automated logistics workflow. The platform matches donations to NGO requests using a weighted scoring algorithm, assigns volunteers asynchronously using BullMQ, and enables real-time pickup tracking with Socket.IO.

Unlike a traditional CRUD application, this project emphasizes scalable backend system design by integrating asynchronous job processing, geospatial querying with PostGIS, Redis caching, role-based access control, and real-time communication to simulate a production-style logistics system.

> **Note:** The primary objective of this project was to design and implement a scalable backend architecture. The frontend is intentionally kept simple and serves as a functional interface to demonstrate the complete donation workflow.

## Project Overview

**Project Type:** Full-Stack Web Application

**Primary Focus:** Designing a scalable backend architecture for food donation logistics using asynchronous processing, real-time communication, and geospatial querying.

**Core Technologies:** Node.js, Express.js, React (Vite), PostgreSQL, PostGIS, Redis, BullMQ, Socket.IO, JWT, Tailwind CSS, Leaflet.

**Architecture:** RESTful APIs, WebSockets, Background Workers, Redis Caching, and PostgreSQL with PostGIS for geospatial operations.

**User Roles:** Donor, NGO, Volunteer.

**Backend Highlights:**
- Intelligent NGO matching using a weighted scoring algorithm.
- Asynchronous volunteer assignment with BullMQ.
- Real-time GPS tracking using Socket.IO.
- Redis caching for live location updates.
- Finite State Machine (FSM) to enforce valid donation lifecycle transitions.
- Audit logging for tracking critical system events.

## Why this Project?

Food donation platforms typically focus on connecting donors with NGOs through simple request and response workflows. However, efficiently managing the complete donation lifecycle involves additional challenges such as identifying the most suitable NGO, assigning an available volunteer, tracking the pickup in real time, and ensuring every operation follows a valid workflow.

This project was built to address these challenges by simulating a real-world logistics system rather than a basic CRUD application. It incorporates intelligent donation matching, asynchronous volunteer assignment, real-time location tracking, geospatial querying, and workflow validation to improve scalability, reliability, and maintainability.

## Features

### Backend & System Design

- **Intelligent Donation Matching** – Matches donations to the most suitable NGO request using a weighted scoring algorithm based on distance, quantity compatibility, and urgency.
- **Finite State Machine (FSM)** – Enforces valid donation lifecycle transitions (`CREATED → MATCHED → ASSIGNED → PICKED_UP → DELIVERED`) while preventing inconsistent states.
- **Asynchronous Volunteer Assignment** – Uses BullMQ background workers with retry and backoff mechanisms to assign the nearest available volunteer without blocking API requests.
- **Audit Logging** – Records every significant donation lifecycle event for traceability and debugging.

### Real-Time Features

- **Live GPS Tracking** – Volunteers continuously stream their location using Socket.IO, allowing donors and NGOs to monitor deliveries in real time.
- **Redis Location Cache** – Stores the latest volunteer locations in Redis, ensuring fast retrieval and reducing database load during live tracking.

### User Experience

- **Role-Based Authentication** – Separate dashboards and permissions for Donors, NGOs, and Volunteers using JWT-based authentication and protected routes.
- **Interactive Maps** – Leaflet-powered maps for selecting pickup and delivery locations and visualizing donor, NGO, and volunteer positions.


## Tech Stack

The project combines asynchronous processing, real-time communication, geospatial querying, and caching to simulate a production-style logistics platform.

| Category | Technologies |
| :-------- | :----------- |
| **Frontend** | React (Vite), Tailwind CSS, React Router, Axios, Leaflet, React-Leaflet |
| **Backend** | Node.js, Express.js |
| **Database** | PostgreSQL, PostGIS |
| **Authentication & Authorization** | JWT, bcrypt |
| **Caching** | Redis |
| **Background Processing** | BullMQ |
| **Real-Time Communication** | Socket.IO |
| **Maps & Geospatial** | Leaflet, PostGIS |
| **Version Control** | Git, GitHub |


## System Architecture

The application follows a modular backend architecture where REST APIs handle client requests, BullMQ processes asynchronous volunteer assignment, Redis caches frequently updated location data, PostgreSQL with PostGIS stores application data and performs geospatial queries, and Socket.IO enables real-time communication.

<p align="center">
  <img src="docs/images/system-architecture.png"
       alt="FoodBridge System Architecture"
       width="95%">
</p>

<p align="center">
  <em>High-level architecture of the FoodBridge platform.</em>
</p>

---

## Donation Workflow

The diagram below illustrates the complete lifecycle of a food donation, from creation to successful delivery. It highlights the intelligent NGO matching process, asynchronous volunteer assignment using BullMQ, real-time location tracking with Socket.IO and Redis, and the donation state transitions enforced by the Finite State Machine (FSM).

<p align="center">
  <img src="docs/images/donation-workflow.png"
       alt="FoodBridge Donation Workflow"
       width="95%">
</p>

<p align="center">
  <em>End-to-end donation lifecycle within the FoodBridge platform.</em>
</p>


## Project Structure

```text
Food_donation/
│
├── frontend/                     # React (Vite) frontend application
│   ├── src/
│   │   ├── components/           # Reusable UI components
│   │   ├── pages/                # Donor, NGO & Volunteer dashboards
│   │   ├── services/             # API communication
│   │   ├── utils/                # Helper functions
│   │   └── App.jsx
│   └── package.json
│
├── src/                          # Backend source code
│   ├── config/                   # PostgreSQL & Redis configuration
│   ├── controllers/              # Request handling & business logic
│   ├── middleware/               # JWT authentication & authorization
│   ├── queues/                   # BullMQ queues & background workers
│   ├── routes/                   # REST API routes
│   ├── services/                 # Matching algorithm & FSM implementation
│   └── utils/                    # Logging & scheduled background jobs
│
├── app.js                        # Express application configuration
├── server.js                     # Server entry point & Socket.IO initialization
├── schema.sql                    # PostgreSQL database schema
├── package.json
├── README.md
└── .env.example
```

## Project Modules

| Module | Responsibility |
| :------ | :------------- |
| **Authentication** | Handles user registration, login, JWT-based authentication, and role-based access control (Donor, NGO, Volunteer). |
| **Donation Management** | Manages donation creation, retrieval, lifecycle updates, and validation. |
| **NGO Request Management** | Allows NGOs to create and manage food requests based on their requirements. |
| **Matching Engine** | Matches donations to the most suitable NGO using a weighted scoring algorithm based on distance, quantity compatibility, and urgency. |
| **Volunteer Assignment** | Uses BullMQ background workers to asynchronously assign the nearest available volunteer without blocking API requests. |
| **Real-Time Tracking** | Streams volunteer location updates using Socket.IO, enabling donors and NGOs to monitor deliveries in real time. |
| **Finite State Machine (FSM)** | Enforces valid donation lifecycle transitions and prevents inconsistent state updates. |
| **Caching** | Stores live volunteer locations in Redis for faster access and reduced database load. |
| **Audit Logging** | Records important donation lifecycle events to improve traceability and debugging. |


## Getting Started

### Prerequisites

Before running the project, ensure the following are installed:

- Node.js (v18 or later)
- PostgreSQL with the PostGIS extension enabled
- Redis

---

### Installation

Clone the repository and install the dependencies.

```bash
git clone https://github.com/<your-username>/Food_donation.git
cd Food_donation

# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

---

### Environment Variables

Create a `.env` file in the project root using the following template:

```env
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=food_donation
DB_USER=postgres
DB_PASSWORD=your_database_password

JWT_SECRET=your_jwt_secret

REDIS_URL=redis://127.0.0.1:6379
```

---

### Database Setup

Create the PostgreSQL database, enable the PostGIS extension, and import the schema.

```bash
createdb food_donation

psql -d food_donation -c "CREATE EXTENSION IF NOT EXISTS postgis;"

psql -d food_donation -f schema.sql
```

---

### Run the Application

Start the backend server.

```bash
npm run dev
```

In another terminal, start the frontend.

```bash
cd frontend
npm run dev
```

The application will be available at:

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:5000 |

---


## API Overview

The backend exposes RESTful APIs grouped by functional modules. Authentication is handled using JWT, and protected routes are accessible only to authorized user roles.

### Authentication

| Method | Endpoint | Description |
| :----: | :------- | :---------- |
| POST | `/api/auth/register` | Register as Donor, NGO, or Volunteer |
| POST | `/api/auth/login` | Authenticate user and return JWT |
| PUT | `/api/auth/update-location` | Update the authenticated user's location |

---

### Donations

| Method | Endpoint | Description |
| :----: | :------- | :---------- |
| POST | `/api/donations` | Create a new donation |
| GET | `/api/donations` | Retrieve all donations |
| GET | `/api/donations/matched` | View donations matched to the logged-in NGO |
| POST | `/api/donations/:id/assign-ngo` | Manually assign an NGO to a donation |

---

### NGO Requests

| Method | Endpoint | Description |
| :----: | :------- | :---------- |
| POST | `/api/requests` | Create a new NGO request |
| GET | `/api/requests/my-requests` | Retrieve requests created by the logged-in NGO |

---

### Matching

| Method | Endpoint | Description |
| :----: | :------- | :---------- |
| POST | `/api/match/:donationId` | Execute the donation-to-NGO matching algorithm |

---

### Volunteer Assignments

| Method | Endpoint | Description |
| :----: | :------- | :---------- |
| GET | `/api/assignments` | Retrieve volunteer assignments |
| PATCH | `/api/assignments/:id` | Update assignment status |

---





## Design Decisions

The project was designed with scalability, maintainability, and responsiveness in mind. The following architectural decisions were made to address common challenges in real-world logistics systems.

| Decision | Reason |
| :------- | :----- |
| **BullMQ for Volunteer Assignment** | Volunteer assignment is processed asynchronously to keep API response times low and prevent long-running operations from blocking client requests. |
| **Redis for Live Location Caching** | Frequently updated volunteer locations are stored in Redis, reducing database load and enabling fast real-time tracking. |
| **Socket.IO for Real-Time Communication** | Enables instant location updates between volunteers, donors, and NGOs without requiring continuous polling. |
| **PostGIS for Geospatial Queries** | Provides accurate distance calculations for donation matching and volunteer assignment using spatial database functions. |
| **Finite State Machine (FSM)** | Restricts donation lifecycle transitions to valid states, ensuring data consistency throughout the workflow. |
| **Role-Based Access Control (RBAC)** | Ensures users can only access resources and actions permitted for their role (Donor, NGO, or Volunteer). |
| **Audit Logging** | Records important system events to improve traceability, debugging, and system monitoring. |

## Learning Outcomes

Developing this project provided practical experience in designing and implementing a scalable backend system. The key technical learnings include:

- Designing modular backend architectures by separating business logic into controllers, services, routes, middleware, and background workers.
- Implementing asynchronous processing using BullMQ to improve system responsiveness and handle long-running tasks efficiently.
- Building real-time communication systems using Socket.IO for live location tracking.
- Optimizing performance using Redis caching to reduce database load during frequent location updates.
- Performing geospatial queries with PostGIS for accurate distance-based matching.
- Designing secure REST APIs using JWT-based authentication and Role-Based Access Control (RBAC).
- Managing complex business workflows using a Finite State Machine (FSM) to enforce valid state transitions.
- Understanding the importance of scalability, maintainability, and separation of concerns while building production-style backend applications.

## Future Improvements

The following enhancements can further improve the platform:

- Containerize the application using Docker for simplified deployment.
- Implement CI/CD pipelines using GitHub Actions.
- Add automated unit and integration testing.
- Introduce push notifications for donors, NGOs, and volunteers.
- Optimize volunteer assignment using route optimization algorithms.
- Add monitoring and centralized logging for better observability.
- Deploy the application using cloud infrastructure for public access.

## License

This project is licensed under the **MIT License**.

See the `LICENSE` file for more details.