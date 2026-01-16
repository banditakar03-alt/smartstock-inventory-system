// static/js/login.js

function login() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPass").value.trim();
  const role = document.getElementById("loginRole").value;
  const msg = document.getElementById("loginMsg");

  msg.textContent = "";

  // Basic validation
  if (!email || !password) {
    msg.textContent = "Please enter email and password";
    return;
  }

  if (!role) {
    msg.textContent = "Please select a role";
    return;
  }

  // Disable button to prevent double submit
  const btn = document.querySelector("button");
  btn.disabled = true;
  btn.textContent = "Logging in...";

  fetch("/login", {
  method: "POST",
  credentials: "include",   // 🔥 THIS IS THE FIX
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    email: email,
    password: password,
    role: role
  })
})

    .then(res => {
      if (!res.ok) {
        throw new Error("Invalid login");
      }
      return res.json();
    })
    .then(data => {
      if (data.error) {
        msg.textContent = data.error;
        btn.disabled = false;
        btn.textContent = "Login";
        return;
      }

      // Store role for UI purposes only
      localStorage.setItem("role", data.role);
      localStorage.setItem("userName", data.name);

      // 🔥 IMPORTANT: use replace() to fix back button
      if (data.role === "admin") {
        window.location.replace("/admin");
      } else {
        window.location.replace("/employee");
      }
    })
    .catch(() => {
      msg.textContent = "Invalid email or password";
      btn.disabled = false;
      btn.textContent = "Login";
    });
}

// Optional: submit on Enter key
document.addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    login();
  }
});
