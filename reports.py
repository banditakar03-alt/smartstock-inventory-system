from flask import Blueprint, make_response, send_file
import mysql.connector
from reportlab.pdfgen import canvas
from io import BytesIO, StringIO
import csv

reports = Blueprint("reports", __name__)
print("🔥 REPORTS BLUEPRINT LOADED")

# ---------------- DB ----------------
def get_db():
    return mysql.connector.connect(
        host="127.0.0.1",
        user="root",
        password="system",
        database="testdb"
    )

# ================= USERS CSV =================
@reports.route("/users/csv")
def users_csv():
    db = get_db()
    cur = db.cursor(dictionary=True)

    cur.execute("""
        SELECT name, email, role, joined_at, left_at
        FROM users
        ORDER BY joined_at DESC
    """)
    users = cur.fetchall()
    cur.close()
    db.close()

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Name", "Email", "Role", "Joined At", "Left At"])

    for u in users:
        writer.writerow([
            u["name"],
            u["email"],
            u["role"],
            u["joined_at"],
            u["left_at"]
        ])

    response = make_response(output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=users.csv"
    response.headers["Content-Type"] = "text/csv"
    return response


# ================= USERS PDF =================
@reports.route("/users/pdf")
def users_pdf():
    db = get_db()
    cur = db.cursor(dictionary=True)

    cur.execute("""
        SELECT name, email, role, joined_at, left_at
        FROM users
        ORDER BY joined_at DESC
    """)
    users = cur.fetchall()
    cur.close()
    db.close()

    buffer = BytesIO()
    pdf = canvas.Canvas(buffer)
    pdf.setTitle("Users Report")

    y = 800
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(180, y, "Users Report")
    y -= 40

    pdf.setFont("Helvetica", 10)

    for u in users:
        pdf.drawString(
            40, y,
            f"{u['name']} | {u['email']} | {u['role']} | Joined: {u['joined_at']} | Left: {u['left_at']}"
        )
        y -= 18
        if y < 40:
            pdf.showPage()
            pdf.setFont("Helvetica", 10)
            y = 800

    pdf.save()
    buffer.seek(0)

    return send_file(
        buffer,
        as_attachment=True,
        download_name="users.pdf",
        mimetype="application/pdf"
    )


# ================= TRANSACTIONS CSV =================
@reports.route("/transactions/csv")
def transactions_csv():
    db = get_db()
    cur = db.cursor()

    cur.execute("""
        SELECT COALESCE(p.name,'Deleted'),
               t.quantity_change,
               t.transaction_type,
               t.date
        FROM transactions t
        LEFT JOIN products p ON p.id = t.product_id
        ORDER BY t.date DESC
    """)

    rows = cur.fetchall()
    cur.close()
    db.close()

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Product", "Quantity", "Type", "Date"])

    for r in rows:
        writer.writerow(r)

    response = make_response(output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=transactions.csv"
    response.headers["Content-Type"] = "text/csv"
    return response


# ================= TRANSACTIONS PDF =================
@reports.route("/transactions/pdf")
def transactions_pdf():
    db = get_db()
    cur = db.cursor()

    cur.execute("""
        SELECT COALESCE(p.name,'Deleted'),
               t.quantity_change,
               t.transaction_type,
               t.date
        FROM transactions t
        LEFT JOIN products p ON p.id = t.product_id
        ORDER BY t.date DESC
    """)

    rows = cur.fetchall()
    cur.close()
    db.close()

    buffer = BytesIO()
    pdf = canvas.Canvas(buffer)
    pdf.setTitle("Transaction Report")

    y = 800
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(160, y, "Transaction History")
    y -= 40

    pdf.setFont("Helvetica", 10)

    for r in rows:
        pdf.drawString(40, y, f"{r[0]} | {r[1]} | {r[2]} | {r[3]}")
        y -= 18
        if y < 40:
            pdf.showPage()
            pdf.setFont("Helvetica", 10)
            y = 800

    pdf.save()
    buffer.seek(0)

    return send_file(
        buffer,
        as_attachment=True,
        download_name="transactions.pdf",
        mimetype="application/pdf"
    )
