# GridWatch-GH — Backend

## Project Overview

GridWatch-GH is a community-based platform that helps people in Ghana report power outages, check electricity conditions in different areas and share useful information about electricity safety and backup power.

The backend is responsible for managing the information used by the application. It handles user accounts, authentication, outage reports, community confirmations, safety tips and administrator activities.

Instead of allowing the frontend to communicate directly with the database, the backend provides API endpoints through which information can be submitted, retrieved and updated. This makes it easier to manage information and control who can access or modify it.

## Project Information

- Institution: Academic City University
- Course: CS3139 — Web Technologies
- Academic Year: 2026/2027
- Semester: First Semester
- Selected Question: Question 1 — GridWatch GH
- Lecturer: Kimkpe Arnold Sylvian

## Deployment and Repository Links

| Resource | Link |
|---|---|
| Live Website | https://michael-decreator.github.io/gridwatch-frontend/ |
| Backend API | https://gridwatch-backend-kqgu.onrender.com/ |
| Frontend Repository | https://github.com/michael-decreator/gridwatch-frontend |
| Backend Repository | https://github.com/michael-decreator/gridwatch-backend |
| Database Connection Test | https://gridwatch-backend-kqgu.onrender.com/test-db |

The backend and PostgreSQL database are hosted on Render. The frontend is hosted on GitHub Pages and communicates with the backend through HTTPS requests.

## Demonstration Login Details

| Account Type | Email | Password |

| Standard User | demo@gridwatch.example | Provided privately with the submission on Kosi|
| Administrator | demo.admin@gridwatch.example | Provided privately with the submission on Kosi |

These accounts were created specifically for testing and examination purposes.

Passwords are shared privately through KOSI rather than published in the public repository.

Database credentials and JWT secrets must also be kept private.

## Technologies Used

| Technology | Purpose |

| Node.js | Runs the backend JavaScript code |
| Express.js | Handles API routes and HTTP requests |
| PostgreSQL | Stores application data |
| pg | Connects the backend to PostgreSQL |
| bcrypt | Hashes user passwords |
| JSON Web Tokens (JWT) | Handles user authentication |
| dotenv | Loads environment variables |
| CORS | Controls permitted frontend origins |
| pgAdmin | Manages and tests the database |
| PowerShell | Used to test API endpoints |
| Git and GitHub | Version control and code storage |
| Render | Backend and database hosting |

## Feature Checklist

### 1. Accounts and Location Profiles

- [x] User registration
- [x] User login
- [x] Password hashing
- [x] JWT-based authentication
- [x] Store city and neighbourhood information
- [x] Store preferred backup power setup
- [x] Retrieve and update user profiles
- [x] Prevent duplicate email registration

### 2. Outage and Power Status Feed

- [x] Create electricity status reports
- [x] Store affected areas and neighbourhoods
- [x] Support Power On, Outage and Low Voltage statuses
- [x] Store estimated duration and additional notes
- [x] Automatically record report timestamps
- [x] Retrieve individual reports
- [x] Search and filter reports by area
- [x] Filter reports by status and recency
- [x] Edit and remove personal reports
- [x] Report sorting and pagination

### 3. Community Advisories, Tips and Verification

- [x] Allow users to confirm community reports
- [x] Prevent duplicate confirmations
- [x] Prevent users from confirming their own reports
- [x] Calculate community confirmation counts
- [x] Store and retrieve safety tips
- [x] Filter safety tips by category
- [x] Support safety tip bookmarks
- [x] Support recent-report summaries for chosen areas

### 4. Admin Moderation and Insights

- [x] Administrator role-based access control
- [x] Verify and unverify outage reports
- [x] Remove and restore reports
- [x] Create and edit official safety advisories
- [x] Manage registered users
- [x] Suspend and reactivate user accounts
- [x] Display total reports
- [x] Display registered users
- [x] Display the number of active outage areas
- [x] Maintain administrator activity logs

## System Architecture

The backend acts as the connection between the frontend and the PostgreSQL database.

When a user performs an action, such as submitting an outage report, the frontend sends an HTTP request to the backend. The backend checks the request, performs the necessary database operation and returns a response.

For actions that require authentication, the backend first checks the user's token and account status before allowing the request to continue.

```
Frontend Application
        |
        | HTTP Request
        v
Express API Routes
        |
        v
Authentication and Authorisation
(where required)
        |
        v
Application Logic
        |
        v
PostgreSQL Database
        |
        v
JSON Response to Frontend
```

## Backend Folder Structure

```
gridwatch-backend/
|
|-- middleware/
|   |-- auth.js
|   |-- admin.js
|
|-- routes/
|   |-- auth.js
|   |-- profile.js
|   |-- outages.js
|   |-- safety.js
|   |-- admin.js
|
|-- database.sql
|-- db.js
|-- server.js
|-- package.json
|-- package-lock.json
|-- .gitignore
|-- README.md
```

### Main Files and Folders

- `server.js`: Starts the Express server and connects the API routes.
- `db.js`: Manages the connection to the PostgreSQL database.
- `database.sql`: Contains the database structure and setup statements.
- `routes/`: Contains endpoints used by different parts of the application.
- `middleware/`: Contains authentication and administrator access checks.
- `.env`: Stores private configuration values locally and should not be committed to GitHub.

## Database Design

PostgreSQL was used because the application contains related information that needs to be stored and managed consistently.

For example, every outage report belongs to a user, and every confirmation is linked to both a user and an outage report.

### Database Tables

| Table | Description |

| users | Stores user accounts, profile information, roles and account status |
| outage_reports | Stores community electricity status reports |
| confirmations | Records user confirmations of outage reports |
| safety_tips | Stores electricity safety and energy-saving guides |
| bookmarks | Records safety tips saved by users |
| moderation_logs | Records administrator actions on outage reports |
| user_management_logs | Records administrator actions on user accounts |
| safety_tip_logs | Records changes made to safety advisories |

### Database Relationships

- One user can submit multiple outage reports.
- One outage report can receive multiple confirmations.
- One user can confirm multiple reports.
- One user can bookmark multiple safety tips.
- One safety tip can be bookmarked by multiple users.
- Administrators can perform multiple moderation actions.

Primary keys and foreign keys are used to maintain relationships between the tables. Unique constraints help prevent duplicate confirmations and bookmarks.

The database setup file contains the structure of all eight tables without existing user records or private information.

## API Documentation

The deployed backend API is available at:


https://gridwatch-backend-kqgu.onrender.com/api


### General Endpoints

| Method | Endpoint | Description |

| GET | / | Checks whether the server is running |
| GET | /test-db | Checks the database connection |

### Authentication Endpoints

| Method | Endpoint | Description |

| POST | /api/auth/register | Creates a new user account |
| POST | /api/auth/login | Authenticates a user |
| GET | /api/protected | Tests authenticated access |

### Profile Endpoints

| Method | Endpoint | Description |

| GET | /api/profile | Retrieves the authenticated user's profile |
| PUT | /api/profile | Updates the authenticated user's profile |
| GET | /api/profile/stats | Retrieves personal activity statistics |

### Outage Report Endpoints

| Method | Endpoint | Description |

| GET | /api/outages | Retrieves community outage reports |
| GET | /api/outages/:id | Retrieves an individual report |
| POST | /api/outages | Creates a new report |
| PUT | /api/outages/:id | Updates a personal report |
| DELETE | /api/outages/:id | Removes a personal report |
| GET | /api/outages/my-reports | Retrieves the authenticated user's reports |
| POST | /api/outages/:id/confirm | Confirms a community report |
| GET | /api/outages/:id/confirmation-status | Retrieves confirmation information |

### Safety and Administrator Routes

The safety routes are available under:


/api/safety-tips


These routes handle safety guide retrieval, filtering and bookmarks.

Administrator routes are available under:


/api/admin


They handle platform statistics, report verification, report removal and restoration, user management, safety advisory management and activity logs.

Administrator operations require authentication and the appropriate user role.

### Example API Requests

Retrieve community outage reports:

   http
GET /api/outages


Retrieve reports for a particular area:

   http
GET /api/outages?area=Weija


Retrieve reports with an outage status:

  http
GET /api/outages?status=Outage


### Authenticated Requests

Protected endpoints require a valid authentication token in the request header.

   http
Authorization: Bearer YOUR_TOKEN


The token is returned after a successful login.

## Local Installation

### Prerequisites

Before running the backend locally, install the following:

- Node.js 22.12 or later
- npm
- PostgreSQL
- pgAdmin
- Git
- Visual Studio Code or another code editor

### Step 1: Clone the Repository

   bash
git clone https://github.com/michael-decreator/gridwatch-backend.git


### Step 2: Open the Project Folder

   bash
cd gridwatch-backend


### Step 3: Install Dependencies

   bash
npm ci


### Step 4: Create the Database

Open pgAdmin and create a new PostgreSQL database named:


gridwatch_db


Open the Query Tool for the new database and execute the SQL statements provided in `database.sql`.

The SQL file contains the database tables, columns, constraints and relationships required by the application.

Only run the installation script against a new, empty database.

### Step 5: Configure Environment Variables

Create a `.env` file in the backend project folder.

Add the following configuration:

   env
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=gridwatch_db
DB_USER=postgres
DB_PASSWORD=your_local_database_password

JWT_SECRET=your_own_long_random_secret

FRONTEND_URL=http://localhost:5173


Replace the example values with your own local configuration.

The database connection also supports the `DATABASE_URL` environment variable for cloud deployment. When this variable is provided, the backend uses it instead of the individual database connection settings.

Do not upload the `.env` file to GitHub or share real database passwords and JWT secrets.

### Step 6: Start the Backend

bash
npm run dev


The backend should be available at:


http://localhost:5000


### Step 7: Test the Server

Open the following address in a browser:


http://localhost:5000


The expected response is:


GridWatch GH API is running


To check the database connection, open:


http://localhost:5000/test-db


A successful connection returns a message confirming that the database is connected.

### Step 8: Start the Frontend

Follow the installation instructions in the frontend repository:

https://github.com/michael-decreator/gridwatch-frontend

Configure the frontend to communicate with the local backend using:

   env
VITE_API_URL=http://localhost:5000/api


### Step 9: Create Local Test Accounts

Register accounts through the application.

To create a local administrator, register a separate account and update its role using the pgAdmin Query Tool connected to the local database.

   sql
UPDATE users
SET role = 'admin'
WHERE email = 'your_local_admin_email';


Replace the example email with the email used during registration.

The database installation file does not contain the deployed demonstration accounts.

## Authentication and Security

User authentication is handled using JSON Web Tokens.

When a user registers, their password is hashed using bcrypt before being stored in the database. This prevents passwords from being stored as plain text.

After a successful login, the backend generates a token that the frontend uses when accessing protected endpoints.

The backend also includes several access control measures:

- Authentication checks for protected routes.
- Administrator role verification.
- Account suspension checks.
- Ownership checks before editing or removing reports.
- Parameterised SQL queries.
- Prevention of duplicate report confirmations.
- Input validation.
- Restricted CORS configuration.
- Environment variables for private credentials.

These measures provide basic application security, although further security testing would be needed before using the platform on a larger scale.

## Report Moderation

Administrators can review reports submitted by community members and verify information that appears reliable.

Reports containing misleading information or spam can be removed without permanently deleting their database records.

This approach is known as soft deletion. It allows removed reports to be restored when necessary.

When a user edits a previously verified report, its verification status is reset and existing confirmations are cleared. This prevents earlier confirmations from being applied to information that has changed.

Administrator actions are recorded in activity logs to make it easier to track changes made to the system.

## Testing

The backend was tested manually during development using API requests, browser responses and database queries in pgAdmin.

Testing was carried out with different user accounts to check whether the system correctly handled permissions and ownership.

| Test | Result |
|---|---|
| Server startup | Passed |
| PostgreSQL connection | Passed |
| User registration | Passed |
| User login | Passed |
| Protected endpoint access | Passed |
| Profile retrieval and editing | Passed |
| Outage report creation | Passed |
| Report editing and removal | Passed |
| Community confirmations | Passed |
| Duplicate confirmation prevention | Passed |
| Report verification | Passed |
| Administrator access | Passed |
| User suspension and reactivation | Passed |
| Safety advisory management | Passed |
| Area-based report filtering and summaries | Passed |
| Active outage area statistics | Passed |
| Deployed backend connection | Passed |
| Frontend and backend communication | Passed |

These results are based on manual development and deployment testing rather than an automated test suite.

## Challenges Encountered

### Database Connection During Deployment

The backend initially had difficulty connecting to the PostgreSQL database on Render because of an SSL configuration error.

The connection settings were reviewed and adjusted. The database test endpoint was then used to confirm that the connection was working.

### Cross-Origin Requests

Another issue occurred when the deployed frontend attempted to retrieve information from the backend.

Although the backend was running, the browser blocked some requests because the frontend address had not been properly included in the CORS configuration.

The allowed frontend origins were updated, and the connection was tested again.

### Report Verification

An important design consideration was deciding what should happen when a user edits a report that has already been verified.

Keeping the original verification status could make changed information appear reliable even though it had not been reviewed.

The system was therefore designed to reset verification and remove existing confirmations when a report is edited.

### Database Installation File

During the final documentation stage, it was discovered that the original SQL file did not include all the tables and columns added during development.

The updated database structure was exported using pgAdmin, and the installation file was revised to include the additional tables and fields without exposing existing user information.

## AI Accountability and Attribution Log

ChatGPT was used throughout the development process to assist with planning, code generation, debugging, technical explanations and deployment.

The generated code was implemented locally and tested during the different development stages.

## AI Accountability and Attribution Log

AI was used as a development assistant throughout this project,
mainly for code guidance, troubleshooting, debugging and technical
explanations. I was responsible for implementing the application,
making design decisions, integrating its components, testing its
functionality and configuring its deployment.

| Area | AI Assistance | My Contribution |
|---|---|---|
| Page Development | Assisted with React code and component structure. | Implemented the Home, About, Login, Registration, Outages, Profile and Safety Centre pages, integrating the supplied code into the application. |
| User Interface | Provided suggestions and CSS guidance. | Selected and refined the page layouts, cards, navigation, typography and colour scheme. |
| Authentication | Assisted with authentication logic and protected routes. | Integrated the sign-in and registration pages and tested authentication using different accounts. |
| Backend Development | Assisted with Express routes and API logic. | Configured the backend, integrated the APIs and tested their functionality. |
| Database | Provided SQL guidance and helped debug queries. | Created and configured the PostgreSQL database, managed demonstration accounts and verified database records. |
| Testing and Debugging | Suggested solutions to errors encountered during development. | Identified issues through manual testing, applied corrections and verified the results. |
| Deployment | Provided deployment instructions and troubleshooting guidance. | Configured GitHub repositories, GitHub Pages, Render and the hosted PostgreSQL database. |
| Documentation | Assisted with organising and drafting documentation. | Reviewed the documentation to ensure it reflected the project and its implemented features. |

### Personal Reflection

One design decision I made was to change the original green colour
scheme to a blue-grey palette to give GridWatch-GH a more distinct
identity. I also encountered difficulties connecting the deployed
frontend to the backend, but through testing and troubleshooting,
I gained a better understanding of how the different parts of a
full-stack application communicate. This project helped me develop
practical experience in building, testing and deploying a complete
web application.

## Current Limitations

- The system depends on community members to provide accurate electricity information.
- Reports are not automatically connected to official electricity provider systems.
- The application does not currently include an automated electricity prediction system.
- The free Render backend may take longer to respond after a period of inactivity.
- Continued database availability depends on the hosting plan.
- Further automated testing and security improvements would be needed for large-scale production use.

## Future Improvements

The backend could be improved by introducing:

- Automatic electricity status notifications.
- Integration with official electricity provider services.
- Historical electricity outage analysis.
- More detailed location-based statistics.
- Automated API testing.
- Improved session and token management.
- Additional monitoring and database backup procedures.

## Conclusion

The GridWatch-GH backend provides the main services needed to operate the community power outage reporting platform.

It manages user accounts, outage reports, community confirmations, safety information and administrator activities while maintaining a connection to the PostgreSQL database.

Developing the backend also provided practical experience with REST APIs, database relationships, authentication, access control, debugging and cloud deployment.