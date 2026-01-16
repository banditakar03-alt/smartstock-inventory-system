console.log("✅ Reports JS Loaded");

/* ---------------- AUTH FETCH ---------------- */
function authFetch(url) {
  return fetch(url, {
    credentials: "include"
  }).then(res => {
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  });
}

/* ---------------- GLOBAL DATA ---------------- */
let ALL_TRANSACTIONS = [];

/* ---------------- PRODUCTS ---------------- */
function loadProducts() {
  authFetch("/products")
    .then(data => {
      const table = document.querySelector("#productTable tbody");
      if (!table) return;

      table.innerHTML = "";

      data.forEach(p => {
        table.innerHTML += `
          <tr>
            <td>${p.name}</td>
            <td>${p.quantity}</td>
            <td>${p.price}</td>
            <td>${p.low_stock_limit}</td>
          </tr>
        `;
      });

      // optional stats
      const statProducts = document.getElementById("statProducts");
      if (statProducts) statProducts.textContent = data.length;
    })
    .catch(err => console.error("Products load failed", err));
}

/* ---------------- TRANSACTIONS ---------------- */
function loadTransactions() {
  authFetch("/transactions")
    .then(data => {
      ALL_TRANSACTIONS = data;
      renderTransactions(data);

      const statTransactions = document.getElementById("statTransactions");
      if (statTransactions) statTransactions.textContent = data.length;
    })
    .catch(err => console.error("Transactions load failed", err));
}

function renderTransactions(data) {
  const table = document.getElementById("transactionTable");
  if (!table) return;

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
}

/* ---------------- DATE FILTER ---------------- */
function applyDateFilter() {
  const fromInput = document.getElementById("fromDate");
  const toInput = document.getElementById("toDate");

  const from = fromInput?.value ? new Date(fromInput.value) : null;
  const to = toInput?.value ? new Date(toInput.value) : null;

  const filtered = ALL_TRANSACTIONS.filter(t => {
    const d = new Date(t.date);
    return (!from || d >= from) && (!to || d <= to);
  });

  renderTransactions(filtered);
}

/* ---------------- DOWNLOADS ---------------- */
function downloadUsersCSV() {
  window.location.href = "/reports/users/csv";
}

function downloadUsersPDF() {
  window.location.href = "/reports/users/pdf";
}

function downloadTransactionsCSV() {
  window.location.href = "/reports/transactions/csv";
}

function downloadTransactionsPDF() {
  window.location.href = "/reports/transactions/pdf";
}

/* ---------------- INIT ---------------- */
loadProducts();
loadTransactions();
