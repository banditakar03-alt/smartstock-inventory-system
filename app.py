from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import mysql.connector
from datetime import datetime
from reports import reports
from alert import check_low_stock, send_employee_alert
from flask import make_response
import base64, json, hmac, hashlib, time
from functools import wraps
import os
print("RUNNING APP FROM:", os.path.abspath(__file__))
print("CURRENT WORKING DIR:", os.getcwd())

# ---------------- CONFIG ----------------
SECRET_KEY = "smartstock-secret-key"
employee_alerts = []
import os
from flask import Flask

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

print("FLASK BASE DIR:", BASE_DIR)

app = Flask(
    __name__,
    template_folder="templates",
    static_folder="static",
    static_url_path="/static"
)

CORS(
    app,
    supports_credentials=True,
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"]
)

app.register_blueprint(reports, url_prefix="/reports")

# ---------------- DB ----------------
def get_db():
    return mysql.connector.connect(
        host="127.0.0.1",
        user="root",
        password="system",
        database="testdb",
        autocommit=False
    )

# ---------------- JWT ----------------
def create_token(payload):
    header = {"alg": "HS256", "typ": "JWT"}
    payload["exp"] = int(time.time()) + 3600

    h = base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip("=")
    p = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")

    sig = hmac.new(
        SECRET_KEY.encode(),
        f"{h}.{p}".encode(),
        hashlib.sha256
    ).digest()

    s = base64.urlsafe_b64encode(sig).decode().rstrip("=")
    return f"{h}.{p}.{s}"

def verify_token(token):
    try:
        h, p, s = token.split(".")
        msg = f"{h}.{p}".encode()

        expected = base64.urlsafe_b64encode(
            hmac.new(SECRET_KEY.encode(), msg, hashlib.sha256).digest()
        ).decode().rstrip("=")

        if not hmac.compare_digest(s, expected):
            return None

        payload = json.loads(
            base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)).decode()
        )

        if payload["exp"] < time.time():
            return None

        return payload
    except Exception:
        return None
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None

        # 1️⃣ Try Authorization header
        auth = request.headers.get("Authorization")
        if auth and auth.startswith("Bearer "):
            token = auth.split(" ", 1)[1]

        # 2️⃣ Fallback to cookie
        if not token:
            token = request.cookies.get("token")

        if not token:
            return jsonify({"error": "Authorization token missing"}), 401

        user = verify_token(token)
        if not user:
            return jsonify({"error": "Invalid or expired token"}), 401

        request.user = user
        return f(*args, **kwargs)

    return decorated

def page_token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.cookies.get("token")

        if not token:
            return render_template("index.html")

        user = verify_token(token)
        if not user:
            return render_template("index.html")

        request.user = user
        return f(*args, **kwargs)
    return decorated

# ---------------- PAGES ----------------
@app.route("/")
def home():
    return render_template("welcome_page.html")
@app.route("/test-static")
def test_static():
    return app.send_static_file("js/login.js")

@app.route("/login-page")
def login_page():
    return render_template("index.html")

@app.route("/register")
def register_page():
    return render_template("register.html")

@app.route("/admin")
@page_token_required
def admin_page():
    return render_template("admin.html")
@app.route("/employee")
@page_token_required
def employee_page():
    return render_template("employee.html")

@app.route("/reports-page")
@page_token_required
def reports_page():
    return render_template("reports.html")
@app.route("/logout")
def logout():
    response = make_response(render_template("index.html"))
    response.set_cookie("token", "", expires=0)
    return response

# ---------------- AUTH ----------------
@app.route("/login", methods=["POST"])
def login():
    data = request.get_json()

    email = data.get("email", "").strip()
    password = data.get("password", "").strip()

    db = get_db()
    cur = db.cursor(dictionary=True)

    cur.execute(
        "SELECT id, name, role, password FROM users WHERE email = %s",
        (email,)
    )
    user = cur.fetchone()

    cur.close()
    db.close()

    if not user:
        return jsonify({"error": "User not found"}), 401

    if user["password"].strip() != password:
        return jsonify({"error": "Invalid credentials"}), 401

    token = create_token({
        "id": user["id"],
        "role": user["role"]
    })

    # ✅ THIS IS WHERE YOUR CODE GOES
    response = make_response(jsonify({
        "id": user["id"],
        "name": user["name"],
        "role": user["role"]
    }))

    response.set_cookie(
    "token",
    token,
    httponly=True,
    samesite="Lax",   # ✅ REQUIRED for localhost
    secure=False     # ✅ localhost only
)


    return response
@app.route("/register-user", methods=["POST"])
def register_user():
    data = request.get_json()

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    role = data.get("role")

    if not name or not email or not password:
        return jsonify({"error": "All fields required"}), 400

    db = get_db()
    cur = db.cursor()

    try:
        cur.execute("""
            INSERT INTO users (name, email, password, role, joined_at)
            VALUES (%s,%s,%s,%s,%s)
        """, (name, email, password, role, datetime.now()))
        db.commit()
        return jsonify({"success": True})
    except Exception as e:
        db.rollback()
        return jsonify({"error": "Email already exists"}), 400
    finally:
        cur.close()
        db.close()

@app.route("/employee/sell", methods=["PUT"])
@token_required
def employee_sell():
    if request.user["role"] != "employee":
        return jsonify({"error": "Employee only"}), 403

    data = request.get_json()
    product_id = data.get("product_id")
    qty = data.get("quantity")

    if not product_id or not qty or qty <= 0:
        return jsonify({"error": "Invalid data"}), 400

    db = get_db()
    cur = db.cursor()

    try:
        cur.execute(
            "UPDATE products SET quantity = quantity - %s WHERE id=%s",
            (qty, product_id)
        )

        cur.execute("""
            INSERT INTO transactions
            (product_id, quantity_change, transaction_type, date, user_id)
            VALUES (%s,%s,'SALE',%s,%s)
        """, (product_id, -qty, datetime.now(), request.user["id"]))

        cur.execute(
            "SELECT name, quantity, low_stock_limit FROM products WHERE id=%s",
            (product_id,)
        )
        p = cur.fetchone()
        check_low_stock(p[0], p[1], p[2])

        db.commit()
        return jsonify({"success": True})

    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        db.close()

# ---------------- PRODUCTS ----------------
@app.route("/products")
@token_required
def products():
    db = get_db()
    cur = db.cursor(dictionary=True)
    cur.execute("SELECT * FROM products")
    data = cur.fetchall()
    cur.close()
    db.close()
    return jsonify(data)

@app.route("/admin/add-product", methods=["POST"])
@token_required
def add_product():
    if request.user["role"] != "admin":
        return jsonify({"error": "Admin only"}), 403

    d = request.json
    db = get_db()
    cur = db.cursor()

    cur.execute("""
        INSERT INTO products (name,quantity,price,low_stock_limit)
        VALUES (%s,%s,%s,%s)
    """, (d["name"], d["quantity"], d["price"], d["low_stock_limit"]))

    db.commit()
    cur.close()
    db.close()
    return jsonify({"message": "Product added"})

@app.route("/admin/delete-product/<int:id>", methods=["DELETE"])
@token_required
def delete_product(id):

    if request.user["role"] != "admin":
        return jsonify({"error": "Admin only"}), 403

    db = get_db()
    cur = db.cursor()

    # ✅ CHECK PRODUCT EXISTS
    cur.execute("SELECT id FROM products WHERE id=%s", (id,))
    product = cur.fetchone()

    if not product:
        cur.close()
        db.close()
        return jsonify({"error": "Product not found"}), 404

    try:
        cur.execute("DELETE FROM products WHERE id=%s", (id,))
        db.commit()
        return jsonify({"success": True})

    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500

    finally:
        cur.close()
        db.close()

# ---------------- UPDATE STOCK ----------------
# ---------------- UPDATE STOCK ----------------
@app.route("/admin/update-stock", methods=["PUT"])
@token_required
def update_stock():
    data = request.get_json(force=True)
    print("📦 Incoming update-stock:", data)

    product_id = data.get("product_id")
    change = data.get("change")
    t_type = data.get("type") or "UPDATE"

    if not product_id or change is None:
        return jsonify({"error": "Invalid data"}), 400

    if request.user["role"] == "employee" and change > 0:
        return jsonify({"error": "Employees cannot restock"}), 403

    db = get_db()
    cur = db.cursor()

    try:
        # 🔒 Ensure product exists
        cur.execute("SELECT id FROM products WHERE id=%s", (product_id,))
        if not cur.fetchone():
            return jsonify({"error": "Product not found"}), 404

        # ✅ Update stock
        # after updating stock
        cur.execute(
            "UPDATE products SET quantity = quantity + %s WHERE id = %s",
            (change, product_id)
        )

        # 🔍 CHECK LOW STOCK AFTER UPDATE
        cur.execute(
            "SELECT name, quantity, low_stock_limit FROM products WHERE id=%s",
            (product_id,)
        )
        p = cur.fetchone()

        print("🔥 FORCING EMAIL TEST")
        check_low_stock(p[0], p[1], p[2])


        # ✅ Log transaction with user_id
        cur.execute("""
            INSERT INTO transactions
            (product_id, quantity_change, transaction_type, date, user_id)
            VALUES (%s, %s, %s, %s, %s)
        """, (product_id, change, t_type, datetime.now(), request.user["id"]))

        db.commit()
        return jsonify({"success": True})

    except Exception as e:
        db.rollback()
        print("🔥 UPDATE STOCK ERROR:", e)
        return jsonify({"error": "Stock update failed"}), 500

    finally:
        cur.close()
        db.close()
# ---------------- USERS ----------------
@app.route("/users")
@token_required
def users():
    if request.user["role"] != "admin":
        return jsonify({"error": "Admin only"}), 403

    db = get_db()
    cur = db.cursor(dictionary=True)
    cur.execute("SELECT id,name,email,role,joined_at,left_at FROM users")
    data = cur.fetchall()
    cur.close()
    db.close()
    return jsonify(data)
# ---------------- ADD USER (ADMIN) ----------------
@app.route("/admin/add-user", methods=["POST"])
@token_required
def admin_add_user():

    if request.user["role"] != "admin":
        return jsonify({"error": "Admin only"}), 403

    data = request.get_json()

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    role = data.get("role", "employee")

    if not name or not email or not password:
        return jsonify({"error": "Missing fields"}), 400

    db = get_db()
    cur = db.cursor()

    try:
        cur.execute("""
            INSERT INTO users (name, email, password, role, joined_at)
            VALUES (%s, %s, %s, %s, %s)
        """, (name, email, password, role, datetime.now()))

        db.commit()
        return jsonify({"success": True})

    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500

    finally:
        cur.close()
        db.close()


# ---------------- ALERTS ----------------
@app.route("/admin/alerts")
@token_required
def admin_alerts():
    if request.user["role"] != "admin":
        return jsonify({"error": "Admin only"}), 403
    return jsonify(employee_alerts)

@app.route("/employee/alert-admin", methods=["POST"])
@token_required
def employee_alert():
    d = request.json

    employee_alerts.append({
        "product": d["product"],
        "quantity": d["quantity"],
        "employee": d["employee"],
        "time": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    })

    try:
        send_employee_alert(d["product"], d["quantity"], d["employee"])
    except Exception:
        pass

    return jsonify({"message": "Alert sent"})
@app.route("/admin/delete-user/<int:id>", methods=["DELETE"])
@token_required
def delete_user(id):

    if request.user["role"] != "admin":
        return jsonify({"error": "Admin only"}), 403

    if request.user["id"] == id:
        return jsonify({"error": "You cannot remove yourself"}), 400

    db = get_db()
    cur = db.cursor()

    cur.execute(
        "UPDATE users SET left_at=%s WHERE id=%s",
        (datetime.now(), id)
    )

    db.commit()
    cur.close()
    db.close()

    return jsonify({"success": True})
# ---------------- CHANGE USER ROLE ----------------
@app.route("/admin/change-role/<int:id>", methods=["PUT"])
@token_required
def change_role(id):
    print("🔥 ROLE ROUTE HIT FOR ID:", id)

    data = request.get_json(force=True)
    print("📦 DATA:", data)

    new_role = data["role"]

    db = get_db()
    cur = db.cursor()

    cur.execute(
        "UPDATE users SET role=%s WHERE id=%s",
        (new_role, id)
    )

    print("🧮 ROWS UPDATED:", cur.rowcount)

    db.commit()
    cur.close()
    db.close()

    return jsonify({
        "success": True,
        "rows": cur.rowcount
    })
print("✅ /admin/update-stock ROUTE LOADED")
# ---------------- TRANSACTIONS ----------------
@app.route("/transactions")
@token_required
def get_transactions():
    db = get_db()
    cur = db.cursor(dictionary=True)

    if request.user["role"] == "employee":
        cur.execute("""
            SELECT 
                p.name AS product,
                t.quantity_change,
                t.transaction_type AS type,
                t.date
            FROM transactions t
            JOIN products p ON p.id = t.product_id
            WHERE t.user_id = %s
            ORDER BY t.date DESC
        """, (request.user["id"],))
    else:
        cur.execute("""
            SELECT 
                p.name AS product,
                t.quantity_change,
                t.transaction_type AS type,
                t.date
            FROM transactions t
            JOIN products p ON p.id = t.product_id
            ORDER BY t.date DESC
        """)

    data = cur.fetchall()
    cur.close()
    db.close()
    return jsonify(data)

if __name__ == "__main__":
    app.run(debug=True, use_reloader=False)
