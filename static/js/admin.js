console.log("✅ Admin JS Loaded");

// ---------------- PROFILE SETUP ----------------
const adminNameEl = document.getElementById("adminName");
const roleEl = document.getElementById("adminRole");
const avatarInitial = document.getElementById("avatarInitial");

const name = localStorage.getItem("userName") || "Admin";
const role = localStorage.getItem("role") || "admin";

if (adminNameEl) adminNameEl.textContent = name;
if (roleEl) roleEl.textContent = `(${role.charAt(0).toUpperCase() + role.slice(1)})`;
if (avatarInitial) avatarInitial.textContent = name.charAt(0).toUpperCase();
let USERS_CACHE = [];
let products = [];
let chart = null;
let ALL_TRANSACTIONS = [];

function getTokenFromCookie() {
  const m = document.cookie.match(/token=([^;]+)/);
  return m ? m[1] : null;
}
function authFetch(url, options = {}) {
  return fetch(url, {
    method: options.method || "GET",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    body: options.body || null
  }).then(res => {
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  });
}

function showPage(id){
  ["overview","products","sales","transactions","reports","users"]
    .forEach(p=>document.getElementById(p).classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
}
function toggleProfileMenu(){
  document.getElementById("profileDropdown")
    .classList.toggle("hidden");
}


function logout(){ window.location.href="/logout"; }

/* ---------------- OVERVIEW ---------------- */
function loadOverview(){
  authFetch("/products").then(d=>{
    products = d;

    totalProducts.textContent = d.length;
    totalStock.textContent = d.reduce((s,p)=>s+Number(p.quantity),0);
    inventoryValue.textContent =
      d.reduce((s,p)=>s+(p.quantity*p.price),0).toFixed(2);

    const low = d.filter(p => p.quantity <= p.low_stock_limit);
    const systemBox = document.getElementById("systemLowStock");

    if (low.length) {
      systemBox.classList.remove("hidden");
      systemBox.innerHTML =
        "🚨 System Low Stock:<br>" +
      low.map(p => `<b>${p.name}</b> (${p.quantity})`).join("<br>");
    } else {
      systemBox.classList.add("hidden");
    }


    if(chart) chart.destroy();
    chart = new Chart(stockChart,{
      type:"bar",
      data:{
        labels:d.map(p=>p.name),
        datasets:[{
          label:"Stock",
          data:d.map(p=>p.quantity),
          backgroundColor:"#6366f1"
        }]
      },
      options:{responsive:true,maintainAspectRatio:false}
    });
  });
}
function loadEmployeeAlerts() {
  authFetch("/admin/alerts").then(alerts => {
    const box = document.getElementById("employeeLowStock");

    if (!alerts.length) {
      box.classList.add("hidden");
      return;
    }

    box.classList.remove("hidden");
    box.innerHTML =
      "⚠️ Employee Low Stock Alerts:<br>" +
      alerts.map(a =>
        `<b>${a.product}</b> (${a.quantity}) – by ${a.employee}`
      ).join("<br>");
  });
}

/* ---------------- PRODUCTS ---------------- */
let PRODUCTS_CACHE = [];

function loadProducts() {
  authFetch("/products")
    .then(products => {
      PRODUCTS_CACHE = products;

      // ---------- PRODUCT MANAGEMENT TABLE ----------
      const productTable = document.getElementById("productTable");
      productTable.innerHTML = "";

      if (products.length === 0) {
        productTable.innerHTML = `
          <tr><td colspan="5" style="color:#999">No products</td></tr>`;
      }

      products.forEach(p => {
        productTable.innerHTML += `
          <tr>
            <td>${p.name}</td>
            <td>${p.quantity}</td>
            <td>${p.price}</td>
            <td>${p.low_stock_limit}</td>
            <td>
              <button class="danger" onclick="deleteProduct(${p.id})">
                Delete
              </button>
            </td>
          </tr>
        `;
      });

      // ---------- SALES / RESTOCK TABLE ----------
      renderSalesTable();
    })
    .catch(err => {
      console.error("Load products failed:", err);
      alert("Unable to load products");
    });
}
function renderSalesTable() {
  const salesTable = document.getElementById("salesTable");
  salesTable.innerHTML = "";

  if (PRODUCTS_CACHE.length === 0) {
    salesTable.innerHTML = `
      <tr>
        <td colspan="4" style="color:#999">No products available</td>
      </tr>`;
    return;
  }

  PRODUCTS_CACHE.forEach(p => {
    salesTable.innerHTML += `
      <tr>
        <td>${p.name}</td>
        <td>${p.quantity}</td>
        <td>
          <input type="number"
                 id="change_${p.id}"
                 min="1"
                 style="width:80px">
        </td>
        <td>
          <button onclick="sellProduct(${p.id})">Sell</button>
          <button onclick="restockProduct(${p.id})">Restock</button>
        </td>
      </tr>
    `;
  });
}
function filterProducts(query) {
  const q = query.toLowerCase();
  const table = document.getElementById("productTable");
  table.innerHTML = "";

  PRODUCTS_CACHE
    .filter(p => p.name.toLowerCase().includes(q))
    .forEach(p => {
      table.innerHTML += `
        <tr>
          <td>${p.name}</td>
          <td>${p.quantity}</td>
          <td>${p.price}</td>
          <td>${p.low_stock_limit}</td>
          <td>
            <button class="danger" onclick="deleteProduct(${p.id})">
              Delete
            </button>
          </td>
        </tr>
      `;
    });
}
function addProduct() {
  const name = document.getElementById("pName").value.trim();
  const qty = document.getElementById("pQty").value.trim();
  const price = document.getElementById("pPrice").value.trim();
  const low = document.getElementById("pLow").value.trim();

  if (!name || !qty || !price || !low) {
    alert("Please fill all product fields");
    return;
  }

  authFetch("/admin/add-product", {
    method: "POST",
    body: JSON.stringify({
      name: name,
      quantity: Number(qty),
      price: Number(price),
      low_stock_limit: Number(low)
    })
  })
  .then(() => {
    // ✅ SUCCESS MESSAGE
    showToast("Product added successfully ✅");

    // ✅ CLEAR INPUTS
    document.getElementById("pName").value = "";
    document.getElementById("pQty").value = "";
    document.getElementById("pPrice").value = "";
    document.getElementById("pLow").value = "";

    // ✅ REFRESH UI
    loadProducts();
    loadOverview();
  })
  .catch(() => {
    alert("Failed to add product");
  });
}
function showToast(msg, color="#16a34a") {
  let t = document.getElementById("toast");

  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.style.position = "fixed";
    t.style.bottom = "30px";
    t.style.right = "30px";
    t.style.padding = "14px 22px";
    t.style.borderRadius = "14px";
    t.style.fontWeight = "600";
    t.style.color = "white";
    t.style.boxShadow = "0 10px 25px rgba(0,0,0,.3)";
    document.body.appendChild(t);
  }

  t.style.background = color;
  t.textContent = msg;
  t.style.display = "block";

  setTimeout(() => {
    t.style.display = "none";
  }, 3000);
}

function deleteProduct(id) {
  if (!confirm("Are you sure you want to delete this product?")) return;

  authFetch(`/admin/delete-product/${id}`, {
    method: "DELETE"
  })
  .then(() => {
    loadProducts();   // refresh table
    loadOverview();   // refresh stats
  })
  .catch(err => {
    console.error("Delete failed:", err);
    alert("Unable to delete product");
  });
}
/* ---------------- SALES ---------------- */
function sellProduct(id) {
  const input = document.getElementById("change_" + id);
  const qty = Number(input.value);

  if (!qty || qty <= 0) {
    alert("Enter valid sale quantity");
    return;
  }

  authFetch("/admin/update-stock", {
    method: "PUT",
    body: JSON.stringify({
      product_id: id,
      change: -qty,
      type: "SALE"
    })
  })
  .then(() => {
    showToast("Product sold successfully ✅");
    loadProducts();
    loadOverview();
    showPage("sales");
  })
  .catch(err => {
    console.error(err);
    alert("Sale failed");
  });
}

function restockProduct(id) {
  const input = document.getElementById("change_" + id);
  const qty = Number(input.value);

  if (!qty || qty <= 0) {
    alert("Enter valid restock quantity");
    return;
  }

  authFetch("/admin/update-stock", {
    method: "PUT",
    body: JSON.stringify({
      product_id: id,
      change: qty,
      type: "RESTOCK"
    })
  })
  .then(() => {
    showToast("Product restocked successfully ✅");
    loadProducts();
    loadOverview();
    showPage("sales");
  })
  .catch(() => alert("Restock failed"));
}
function filterSales(query) {
  const q = query.toLowerCase();
  const table = document.getElementById("salesTable");
  table.innerHTML = "";

  PRODUCTS_CACHE
    .filter(p => p.name.toLowerCase().includes(q))
    .forEach(p => {
      table.innerHTML += `
        <tr>
          <td>${p.name}</td>
          <td>${p.quantity}</td>
          <td>
            <input type="number"
                   id="change_${p.id}"
                   min="1"
                   style="width:80px">
          </td>
          <td>
            <button onclick="sellProduct(${p.id})">Sell</button>
            <button onclick="restockProduct(${p.id})">Restock</button>
          </td>
        </tr>
      `;
    });
}

/* ---------------- TRANSACTIONS ---------------- */
function loadTransactions(){
  authFetch("/transactions").then(d=>{
    transTable.innerHTML="";
    d.forEach(t=>{
      transTable.innerHTML+=`
      <tr>
        <td>${t.product}</td>
        <td>${t.quantity_change}</td>
        <td>${t.type}</td>
        <td>${t.date}</td>
      </tr>`;
    });
  });
}

/* ---------------- REPORTS ---------------- */
function downloadTransactionsCSV(){ window.location="/reports/transactions/csv"; }
function downloadTransactionsPDF(){ window.location="/reports/transactions/pdf"; }
function downloadUsersCSV(){ window.location="/reports/users/csv"; }
function downloadUsersPDF(){ window.location="/reports/users/pdf"; }

/* ---------------- USERS ---------------- */
function loadUsers() {
  authFetch("/users").then(users => {
    USERS_CACHE = users;

    // ✅ Active first, inactive last
    USERS_CACHE.sort((a, b) => {
      if (a.left_at === null && b.left_at !== null) return -1;
      if (a.left_at !== null && b.left_at === null) return 1;
      return 0;
    });

    renderUsers(USERS_CACHE);
  });
}

function formatDate(dateStr) {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}
function filterUsers(query) {
  const q = query.toLowerCase();

  const filtered = USERS_CACHE.filter(u =>
    u.name.toLowerCase().includes(q) ||
    u.email.toLowerCase().includes(q) ||
    u.role.toLowerCase().includes(q)
  );

  renderUsers(filtered);
}
function renderUsers(users) {
  const table = document.getElementById("userTable");
  table.innerHTML = "";

  users.forEach(u => {
    const inactive = u.left_at !== null;

    table.innerHTML += `
      <tr style="${inactive ? "opacity:0.5" : ""}">
        <td>${u.name}</td>
        <td>${u.email}</td>
        <td>${u.role}</td>
        <td>
          <span style="
            padding:4px 10px;
            border-radius:12px;
            font-weight:600;
            color:white;
            background:${inactive ? "#6b7280" : "#16a34a"};
          ">
            ${inactive ? "Inactive" : "Active"}
          </span>
        </td>
        <td>${formatDate(u.joined_at)}</td>
        <td>${u.left_at ? formatDate(u.left_at) : "-"}</td>
        <td>
          ${
            inactive
              ? `<span style="color:#999">No actions</span>`
              : `
                <button class="success" onclick="changeRole(${u.id},'admin')">Promote</button>
                <button class="warn" onclick="changeRole(${u.id},'employee')">Demote</button>
                <button class="danger" onclick="deleteUser(${u.id})">Deactivate</button>
              `
          }
        </td>
      </tr>
    `;
  });
}

function changeRole(id,role){
  authFetch(`/admin/change-role/${id}`,{
    method:"PUT",
    body:JSON.stringify({role})
  }).then(loadUsers);
}
function addUser() {
  if (!uName.value || !uEmail.value || !uPass.value) {
    alert("Please fill all fields");
    return;
  }

  authFetch("/admin/add-user", {
    method: "POST",
    body: JSON.stringify({
      name: uName.value.trim(),
      email: uEmail.value.trim(),
      password: uPass.value,
      role: uRole.value
    })
  })
  .then(() => {
    showToast("User added successfully 👤");

    // ✅ CLEAR INPUTS (layout stays same)
    uName.value = "";
    uEmail.value = "";
    uPass.value = "";
    uRole.value = "employee";

    // ✅ REFRESH USER TABLE
    loadUsers();
  })
  .catch(() => {
    showToast("Failed to add user ❌", "#dc2626");
  });
}
function deleteUser(id) {
  if (!confirm("Deactivate this user? They can no longer log in.")) return;

  authFetch(`/admin/delete-user/${id}`, { method: "DELETE" })
    .then(() => {
      showToast("User deactivated ❌", "#dc2626");
      loadUsers();
    });
}

/* ---------------- INIT ---------------- */
function loadAll(){
  loadOverview();
  loadProducts();
  loadTransactions();
  loadUsers();
  loadEmployeeAlerts();
}

loadAll();
