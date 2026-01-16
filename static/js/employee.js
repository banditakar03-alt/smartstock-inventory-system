console.log("✅ Employee Dashboard Loaded");

const empName = document.getElementById("empName");
empName.textContent = localStorage.getItem("userName") || "Employee";

let PRODUCTS = [];
let chart = null;

function authFetch(url, options = {}) {
  return fetch(url, {
    method: options.method || "GET",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: options.body || null
  }).then(res => {
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  });
}

/* ---------------- OVERVIEW ---------------- */
function loadOverview(){
  authFetch("/products").then(d=>{
    PRODUCTS = d;

    totalProducts.textContent = d.length;
    totalStock.textContent = d.reduce((s,p)=>s+Number(p.quantity),0);
    inventoryValue.textContent =
      d.reduce((s,p)=>s+(p.quantity*p.price),0).toFixed(2);

    const low = d.filter(p=>p.quantity<=p.low_stock_limit);
    if(low.length){
      systemLowStock.classList.remove("hidden");
      systemLowStock.innerHTML =
        "🚨 Low Stock:<br>" +
        low.map(p=>`${p.name} (${p.quantity})`).join("<br>");
    } else systemLowStock.classList.add("hidden");

    if(chart) chart.destroy();
    chart = new Chart(stockChart,{
      type:"bar",
      data:{
        labels:d.map(p=>p.name),
        datasets:[{data:d.map(p=>p.quantity),backgroundColor:"#2563eb"}]
      }
    });
  });
}
function showPage(id) {
  console.log("Switching page:", id);

  ["overview", "products", "sales", "transactions"].forEach(p => {
    const el = document.getElementById(p);
    if (el) el.classList.add("hidden");
  });

  const target = document.getElementById(id);
  if (target) target.classList.remove("hidden");

  // 🔥 LOAD DATA WHEN PAGE OPENS
  if (id === "products") loadEmployeeProducts();
  if (id === "sales") loadEmployeeSales();
  if (id === "transactions") loadEmployeeTransactions();
  if (id === "overview") loadOverview();
}

function logout() {
  window.location.href = "/logout";
}


/* ---------------- LOAD PRODUCTS ---------------- */
function loadEmployeeProducts() {
  authFetch("/products")
    .then(products => {
      const table = document.getElementById("employeeProductTable");
      table.innerHTML = "";

      if (products.length === 0) {
        table.innerHTML = `
          <tr>
            <td colspan="3" style="color:#999">No products found</td>
          </tr>`;
        return;
      }

      products.forEach(p => {
        table.innerHTML += `
          <tr>
            <td>${p.name}</td>
            <td>${p.quantity}</td>
            <td>
              <button
                onclick="notifyAdmin('${p.name}', ${p.quantity})"
                style="
                  background:#dc2626;
                  color:white;
                  border:none;
                  padding:6px 14px;
                  border-radius:14px;
                  cursor:pointer
                ">
                Notify
              </button>
            </td>
          </tr>
        `;
      });
    })
    .catch(err => {
      console.error("❌ Failed to load products", err);
    });
}

/* ---------------- NOTIFY ADMIN ---------------- */
function notifyAdmin(product, quantity) {
  authFetch("/employee/alert-admin", {
    method: "POST",
    body: JSON.stringify({
      product: product,
      quantity: quantity,
      employee: localStorage.getItem("userName") || "Employee"
    })
  })
  .then(() => {
    alert("Admin notified successfully ✅");
  })
  .catch(() => alert("Failed to notify admin"));
}


/* ---------------- SALES ---------------- */
function loadEmployeeSales() {
  authFetch("/products").then(products => {
    const table = document.getElementById("employeeSalesTable");
    table.innerHTML = "";

    products.forEach(p => {
      table.innerHTML += `
        <tr>
          <td>${p.name}</td>
          <td>${p.quantity}</td>
          <td>
            <input type="number" min="1" id="sell_${p.id}" style="width:70px">
          </td>
          <td>
            <button onclick="sellProduct(${p.id})">Sell</button>
          </td>
        </tr>
      `;
    });
  });
}

function sellProduct(id) {
  const qty = Number(document.getElementById("sell_" + id).value);
  if (!qty || qty <= 0) return alert("Enter valid quantity");

  authFetch("/admin/update-stock", {
    method: "PUT",
    body: JSON.stringify({
      product_id: id,
      change: -qty,
      type: "SALE"
    })
  })
  .then(() => {
    alert("Sale successful ✅");
    loadEmployeeSales();
    loadEmployeeTransactions();
  })
  .catch(() => alert("Sale failed"));
}
/* ---------------- TRANSACTIONS ---------------- */
function loadEmployeeTransactions() {
  authFetch("/transactions").then(data => {
    const table = document.getElementById("employeeTransactionTable");
    table.innerHTML = "";

    data.forEach(t => {
      table.innerHTML += `
        <tr>
          <td>${t.product}</td>
          <td>${t.quantity_change}</td>
          <td>${t.type}</td>
          <td>${new Date(t.date).toLocaleString()}</td>
        </tr>
      `;
    });
  });
}

/* INIT */
function init() {
  showPage("overview"); // default page
}
init();
