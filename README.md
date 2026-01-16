# 📦 SmartStock – Inventory Management System

SmartStock is a web-based inventory management system built using **Flask**, **MySQL**, and **HTML/CSS/JavaScript**.  
It supports **role-based access** for Admin and Employee users and provides dashboards, reports, and stock alerts.

This project follows a **Flask MVC-style structure** using templates and static files.

---

## 🚀 Features

- 🔐 Login & Registration System
- 👩‍💼 Admin Dashboard
- 👨‍🔧 Employee Dashboard
- 📦 Product & Stock Management
- ⚠️ Low Stock Alerts
- 📊 Reports & Analytics
- 🧑‍💼 Role-Based Access Control
- 🌐 REST API using Flask

---

## 🛠 Tech Stack

### Backend
- Python (Flask)
- Flask-CORS
- JWT Authentication
- MySQL

### Frontend
- HTML5 (Jinja Templates)
- CSS3
- JavaScript
- Chart.js

---

## 📂 Project Structure

```
smartstock/
│
├── static/
│   └── js/
│       ├── admin.js
│       ├── common.js
│       ├── employee.js
│       ├── login.js
│       └── report.js
│
├── templates/
│   ├── admin.html
│   ├── employee.html
│   ├── index.html
│   ├── register.html
│   ├── reports.html
│   └── welcome_page.html
│
├── alert.py
├── app.py
├── reports.py
├── testdb.txt
├── README.md
└── .gitignore
```

---

## ⚙️ Setup Instructions

### 1️⃣ Clone the Repository
```bash
git clone https://github.com/your-username/smartstock.git
cd smartstock
```

---

### 2️⃣ Install Dependencies
```bash
pip install flask flask-cors mysql-connector-python pyjwt
```

---

### 3️⃣ Database Setup

1. Create MySQL database:
```sql
CREATE DATABASE smartstock;
```

2. Import your SQL file (if available)
3. Update database credentials in `app.py`

---

### 4️⃣ Run the Application
```bash
python app.py
```

Server will run at:
```
http://127.0.0.1:5000
```

---

## 🌐 Application Pages

| Page | URL |
|----|----|
| Login | `/` |
| Register | `/register` |
| Admin Dashboard | `/admin` |
| Employee Dashboard | `/employee` |
| Reports | `/reports` |

---

## 🔑 Sample Credentials

| Role | Email | Password |
|----|------|----------|
| Admin | admin@smartstock.com | admin123 |
| Employee | emp@smartstock.com | emp123 |

---

## 📌 Important Notes

- Always run using **Flask server**, not `file:///`
- Ensure MySQL service is running
- Check browser console for JS errors
- Use Postman for API testing

---

## 🧪 Testing

- Login flow
- CRUD operations
- Role-based page access
- Report generation
- Alert triggers

---

## 📝 Future Enhancements

- Refresh Tokens for JWT
- Password hashing improvements
- Mobile-responsive UI
- Deployment on cloud

---

## 👩‍💻 Author

**Bandita**  
SmartStock Inventory Management System

---

## 📄 License

This project is developed for **educational purposes only**.
