# CampusConnect AI

A full-stack Smart Campus Social Networking System built for college students to connect, find project partners, and create events. Features an AI-powered smart matching system (Cosine Similarity) and fake profile detection (Isolation Forest).

## Project Structure
- `backend/` - Python Flask API, SQLite database, and Scikit-Learn ML models.
- `frontend/` - Modular Vanilla JS Single-Page Application (HTML/CSS/JS with ES6 modules).

## How to Run Locally

### 1. Using Docker Compose (Recommended)
1. Ensure Docker and Docker Compose are installed.
2. Run `docker-compose up --build -d` in the root directory.
3. The API will be available at `http://localhost:5000` and connected to a PostgreSQL database.

### 2. Manual Setup (Development)
1. Open a terminal in the `backend/` directory.
2. Activate the virtual environment: `.\venv\Scripts\activate` (Windows) or `source venv/bin/activate` (Mac/Linux).
3. Install dependencies: `pip install -r requirements.txt`
4. (Optional) Run the seed script to reset data: `python seed.py`
5. Start the server: `flask run` or `python app.py`
6. The API will run on `http://127.0.0.1:5000`.

### 3. Start the Frontend Application
Since the frontend now uses modular JavaScript (ES6 modules), you need to serve it via a local web server to avoid CORS issues.
1. Navigate to the `frontend/` directory.
2. Run a local server, for example using Python: `python -m http.server 8000`
3. Open your browser and navigate to `http://localhost:8000`.

## Demo Flow 
1. **Login**: Use the `Demo Student` quick-login button (`priyasharma@college.edu` / `password123`).
2. **Dashboard**: Show the AI Recommendations section. Notice the Match % based on skill vectors.

![Student Dashboard](images/student_dashboard.png)

3. **Events**: Navigate to Events, create a new Hackathon event, and click to join existing ones.
4. **Chat**: Show the messaging module allowing seamless communication with peers.
5. **Admin & Anomaly Detection**:
   - Login using the System Administrator credentials (`admin@university.edu` / `adminpassword`).
   - You will be redirected to the **Admin Control Center**.
   - Navigate to **Fake Profile Detection** and click **Execute System Scan** to trigger the Isolation Forest model.
   - View active trends in the **Platform Analytics** tab.

![Admin Control Center](images/admin_control_center.png)

*Built with Flask, Vanilla JS, and Scikit-Learn.*
