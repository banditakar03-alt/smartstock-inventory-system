# alert.py
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

print("🔥 alert.py LOADED")

SENDER_EMAIL = "banditabandita54@gmail.com"
APP_PASSWORD = "uxnawswdfriewnuv"   # Gmail App Password
RECEIVER_EMAIL = "banditabandita54@gmail.com"

def send_email(subject, html_body):
    print("📧 SENDING EMAIL...")

    msg = MIMEMultipart("alternative")
    msg["From"] = f"SmartStock Alerts <{SENDER_EMAIL}>"
    msg["To"] = RECEIVER_EMAIL
    msg["Subject"] = subject

    msg.attach(MIMEText(html_body, "html"))

    try:
        server = smtplib.SMTP("smtp.gmail.com", 587)
        server.starttls()
        server.login(SENDER_EMAIL, APP_PASSWORD)
        server.send_message(msg)
        server.quit()
        print("✅ EMAIL SENT SUCCESSFULLY")
    except Exception as e:
        print("❌ EMAIL FAILED:", e)

def send_low_stock_email(product, qty, min_qty):
    html = f"""
    <h2>🚨 Low Stock Alert</h2>
    <p><b>Product:</b> {product}</p>
    <p><b>Current Stock:</b> {qty}</p>
    <p><b>Minimum Limit:</b> {min_qty}</p>
    """
    send_email("🚨 SmartStock Low Stock Alert", html)

def check_low_stock(product_name, qty, min_qty):
    print("🚨 check_low_stock CALLED", product_name, qty, min_qty)

    if qty <= min_qty:
        send_low_stock_email(product_name, qty, min_qty)
def send_employee_alert(product, quantity, employee):
    html = f"""
    <h2>⚠️ Employee Stock Alert</h2>
    <p><b>Employee:</b> {employee}</p>
    <p><b>Product:</b> {product}</p>
    <p><b>Quantity:</b> {quantity}</p>
    """
    send_email("⚠️ SmartStock Employee Alert", html)
