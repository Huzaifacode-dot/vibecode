# 🎓 CampusConnect AI

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.9+-blue.svg)
![Flask](https://img.shields.io/badge/flask-v2.0+-lightgrey.svg)
![Vanilla JS](https://img.shields.io/badge/frontend-Vanilla_JS-yellow.svg)
![Machine Learning](https://img.shields.io/badge/ML-Scikit_Learn-orange.svg)

**CampusConnect AI** is a full-stack Smart Campus Social Networking System designed specifically for college students. It enables students to seamlessly connect, collaborate on projects, and manage campus events. The platform is supercharged with machine learning capabilities, featuring an AI-powered smart matching system and anomaly detection for fake profiles.

---

## ✨ Key Features

- **🤖 AI-Powered Smart Matching:** Utilizes **Cosine Similarity** to recommend project partners based on overlapping skills and interests.
- **🛡️ Fake Profile Detection:** Implements an **Isolation Forest** model to detect anomalies and flag potentially fake profiles in the network.
- **💬 Real-Time Chat:** Seamless messaging module allowing instant communication between peers.
- **📅 Event Management:** Discover, create, and join campus events like hackathons, study groups, and workshops.
- **🛠️ Admin Control Center:** A dedicated portal for system administrators to monitor platform analytics and execute manual anomaly detection scans.
- **📱 Modern UI/UX:** A responsive, modular Single-Page Application (SPA) built with a sleek Glassmorphism aesthetic.

---

## 🏗️ Technology Stack

### Backend
- **Python / Flask:** RESTful API and core business logic.
- **SQLite / PostgreSQL:** Lightweight local database (SQLite) with production support for PostgreSQL.
- **Scikit-Learn:** Machine learning models for recommendations and anomaly detection.
- **Socket.io:** Real-time bi-directional event-based communication.

### Frontend
- **HTML5 & CSS3:** Modern layout with a custom Glassmorphism design system.
- **Modular Vanilla JavaScript:** Component-based ES6 architecture utilizing the Fetch API and client-side routing.

---

## 🚀 Getting Started

You can run CampusConnect AI locally using either Docker (Recommended) or a manual setup.

### Option 1: Using Docker Compose (Recommended)

1. Ensure **Docker** and **Docker Compose** are installed on your machine.
2. Clone the repository and navigate to the project root.
3. Run the following command to build and start the containers:
   ```bash
   docker-compose up --build -d
   ```
4. The API will be available at `http://localhost:5000` (connected to a PostgreSQL container).

### Option 2: Manual Setup (Development)

#### Backend Setup
1. Open a terminal and navigate to the `backend/` directory.
2. Create and activate a virtual environment:
   - **Windows:** `python -m venv venv` and `.\venv\Scripts\activate`
   - **Mac/Linux:** `python3 -m venv venv` and `source venv/bin/activate`
3. Install the required Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. *(Optional)* Seed the database with dummy data for testing:
   ```bash
   python seed.py
   ```
5. Start the Flask server:
   ```bash
   python app.py
   ```
   > The API will run locally on `http://127.0.0.1:5000`.

#### Frontend Setup
Because the frontend utilizes modern ES6 modules, it must be served via a local web server to avoid browser CORS restrictions.
1. Open a new terminal and navigate to the `frontend/` directory.
2. Start a local web server. For example, using Python:
   ```bash
   python -m http.server 8000
   ```
3. Open your browser and navigate to `http://localhost:8000`.

---

## 🎮 Demo Walkthrough

### 1. Student Experience
- **Login:** Use the `Demo Student` quick-login button, or login manually using `priyasharma@college.edu` / `password123`.
- **Dashboard:** Explore the **AI Recommendations** section to see your Match % with other students based on skill vectors.
- **Events:** Navigate to the Events tab to browse upcoming events or host your own (e.g., Hackathons).
- **Network & Chat:** Connect with peers and start real-time conversations.

### 2. Administrator Experience
- **Login:** Sign in using the System Administrator credentials (`admin@university.edu` / `adminpassword`).
- **Control Center:** You will be automatically redirected to the **Admin Control Center**.
- **Anomaly Detection:** Navigate to **Fake Profile Detection** and click **Execute System Scan** to trigger the ML anomaly model.
- **Analytics:** View active trends and platform health in the **Platform Analytics** tab.

---

## 📸 Screenshots

| Student Dashboard | Admin Control Center |
| :---: | :---: |
| ![Student Dashboard](images/student_dashboard.png) | ![Admin Control Center](images/admin_control_center.png) |

---

## 📄 License
This project is licensed under the MIT License.

---
*Built with ❤️ using Flask, Vanilla JS, and Scikit-Learn.*
