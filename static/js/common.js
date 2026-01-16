document.addEventListener("DOMContentLoaded", () => {
  

  console.log("APP.JS LOADED");

  // ========= SAFE DOM HELPERS =========
  const $ = id => document.getElementById(id);

  const loginEmail = $("loginEmail");
  const loginPass  = $("loginPass");
  const loginRole  = $("loginRole");
  const loginMsg   = $("loginMsg");
  const loginBox   = $("loginBox");
  const dashboard  = $("dashboard");
  const userInfo   = $("userInfo");

  // ========= GLOBAL STATE =========
  let currentUser = null;
  let products = [];
  let chart = null;

  // ========= AUTH =========
  window.login = function () {
    console.log("LOGIN CLICKED");

    loginMsg.textContent = "";

    if (!loginRole.value) {
      loginMsg.textContent = "Please select role";
      return;
    }

    fetch("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: loginEmail.value.trim(),
        password: loginPass.value.trim()
      })
    })
    .then(res => res.json())
    .then(d => {
      console.log("LOGIN RESPONSE:", d);

      if (d.error) {
        loginMsg.textContent = d.error;
        return;
      }

      // ✅ SAVE SESSION
      localStorage.setItem("token", d.token);
      currentUser = d;

      // ✅ SWITCH UI
      loginBox.style.display = "none";
      dashboard.classList.remove("hidden");

      userInfo.textContent = `${d.name} (${d.role})`;

      if (d.role !== "admin" && $("userBtn")) {
        $("userBtn").style.display = "none";
      }

      showPage("overview");
      loadAll();
    })
    .catch(err => {
      console.error(err);
      loginMsg.textContent = "Login failed ❌";
    });
  };

  window.logout = function () {
    localStorage.removeItem("token");
    currentUser = null;
    products = [];
    chart = null;

    dashboard.classList.add("hidden");
    loginBox.style.display = "flex";

    loginEmail.value = "";
    loginPass.value = "";
    loginMsg.textContent = "";

    history.replaceState(null, "", "/login-page");
  };

  // ========= NAV =========
  window.showPage = function (page) {
    ["overview","products","sales","transactions","addTransaction","reports","users"]
      .forEach(id => $(id)?.classList.add("hidden"));
    $(page)?.classList.remove("hidden");
  };

  function loadAll() {
  Promise.all([
    loadProducts(),
    loadTransactions()
  ]).then(() => {
    loadOverview();
    if (currentUser?.role === "admin") loadUsers();
  });
}

  // ========= OVERVIEW =========
  function loadOverview() {
  authFetch("/products")
    .then(r => r.json())
    .then(d => {

      // 🔹 TOTALS
      $("totalProducts").textContent = d.length;
      $("totalStock").textContent =
        d.reduce((s, p) => s + Number(p.quantity), 0);

      // 🔹 BAR GRAPH DATA
      const labels = d.map(p => p.name);
      const quantities = d.map(p => Number(p.quantity));

      const ctx = document.getElementById("stockChart");
      if (!ctx) return;

      // 🔄 Destroy old chart
      if (chart) chart.destroy();

      chart = new Chart(ctx, {
        type: "bar",
        data: {
          labels,
          datasets: [{
            label: "Stock Quantity",
            data: quantities
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true,
              ticks: { precision: 0 }
            }
          }
        }
      });
    });
}

  // ========= PRODUCTS =========
  function loadProducts() {
  return authFetch("/products")
    .then(r => r.json())
    .then(d => {
      products = d;
      renderProducts();
    });
}

  function renderProducts() {
    const table = $("productTable");
    if (!table) return;

    table.innerHTML = "";
    products.forEach(p => {
      table.innerHTML += `
        <tr>
          <td>${p.id}</td>
          <td>${p.name}</td>
          <td>${p.quantity}</td>
          <td>${p.price}</td>
          <td>${p.quantity <= p.low_stock_limit ? "Low" : "OK"}</td>
          <td>
            ${
              currentUser.role === "admin"
              ? `<button onclick="deleteProduct(${p.id})">Delete</button>`
              : ""
            }
          </td>
        </tr>
      `;
    });
  }

  window.deleteProduct = function (id) {
    if (!confirm("Delete product?")) return;

    authFetch(`/admin/delete-product/${id}`, { method: "DELETE" })
      .then(() => {
        loadProducts();
        loadOverview();
      });
  };

  // ========= TRANSACTIONS =========
  function loadTransactions() {
  const table = $("transTable");
  if (!table) return Promise.resolve();

  return authFetch("/transactions")
    .then(r => r.json())
    .then(d => {
      table.innerHTML = "";
      d.forEach(t => {
        table.innerHTML += `
          <tr>
            <td>${t.product}</td>
            <td>${t.quantity_change}</td>
            <td>${t.type}</td>
            <td>${t.date}</td>
          </tr>`;
      });
    });
}

  // ========= USERS =========
  function loadUsers() {
    const table = $("userTable");
    if (!table) return;

    authFetch("/users").then(r=>r.json()).then(d=>{
      table.innerHTML="";
      d.forEach(u=>{
        table.innerHTML+=`
          <tr>
            <td>${u.name}</td>
            <td>${u.email}</td>
            <td>${u.role}</td>
          </tr>`;
      });
    });
  }

  // ========= FETCH WITH JWT =========
  function authFetch(url, options={}) {
  const token = localStorage.getItem("token");

  return fetch(url,{
    method: options.method || "GET",
    headers:{
      ...(options.body ? {"Content-Type":"application/json"} : {}),
      ...(token ? {Authorization:"Bearer "+token} : {})
    },
    body: options.body || null
  });
}
