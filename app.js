const STORAGE_KEY = "lumiyae_products_v1";
const $ = (id) => document.getElementById(id);
let products = loadProducts();
let toastTimer;

function loadProducts() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function saveProducts() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
  render();
}
function money(value) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
}
function validUrl(value) {
  if (!value) return "";
  try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; }
  catch { return ""; }
}
function notify(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2400);
}
function categories() {
  return [...new Set(products.map(p => p.category.trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b, "pt-BR"));
}
function updateCategoryControls() {
  const selected = $("categoryFilter").value;
  const list = categories();
  $("categoryFilter").innerHTML = '<option value="all">Todas as categorias</option>' + list.map(c => `<option value="${safeText(c)}">${safeText(c)}</option>`).join("");
  $("categoryFilter").value = list.includes(selected) ? selected : "all";
  $("categorySuggestions").innerHTML = list.map(c => `<option value="${safeText(c)}"></option>`).join("");
}
function render() {
  updateCategoryControls();
  const term = $("searchInput").value.trim().toLocaleLowerCase("pt-BR");
  const category = $("categoryFilter").value;
  const sort = $("sortSelect").value;
  let filtered = products.filter(p =>
    (category === "all" || p.category === category) &&
    (p.name.toLocaleLowerCase("pt-BR").includes(term) || p.category.toLocaleLowerCase("pt-BR").includes(term))
  );
  filtered.sort((a,b) => {
    if (sort === "newest") return (b.createdAt || 0) - (a.createdAt || 0);
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    return a.name.localeCompare(b.name, "pt-BR");
  });
  $("totalCount").textContent = products.length;
  $("categoryCount").textContent = categories().length;
  $("totalValue").textContent = money(products.reduce((sum,p) => sum + Number(p.price || 0), 0));
  $("resultCount").textContent = `${filtered.length} ${filtered.length === 1 ? "resultado" : "resultados"}`;
  $("productGrid").innerHTML = filtered.map(p => {
    const link = validUrl(p.link);
    return `<article class="product-card">
      <div class="product-top"><span class="category-tag" title="${safeText(p.category)}">${safeText(p.category)}</span>
      <div class="product-menu"><button class="mini-btn" type="button" data-edit="${p.id}" aria-label="Editar produto">✎</button><button class="mini-btn" type="button" data-delete="${p.id}" aria-label="Excluir produto">×</button></div></div>
      <h3>${safeText(p.name)}</h3><div class="product-price">${money(p.price)}</div>
      <div class="product-bottom"><span class="product-date">Adicionado ao catálogo</span>${link ? `<a class="product-link" href="${safeText(link)}" target="_blank" rel="noopener noreferrer">Abrir link ↗</a>` : '<span class="product-date">Sem link</span>'}</div>
    </article>`;
  }).join("");
  $("emptyState").classList.toggle("visible", filtered.length === 0);
}
function openForm(product) {
  $("productForm").reset();
  $("productId").value = product?.id || "";
  $("productName").value = product?.name || "";
  $("productPrice").value = product?.price ?? "";
  $("productCategory").value = product?.category || "";
  $("productLink").value = product?.link || "";
  $("formEyebrow").textContent = product ? "EDITAR REGISTRO" : "NOVO REGISTRO";
  $("formTitle").textContent = product ? "Editar produto" : "Adicionar produto";
  $("productDialog").showModal();
  $("productName").focus();
}
function closeForm() { $("productDialog").close(); }
$("addBtn").addEventListener("click", () => openForm());
$("emptyAddBtn").addEventListener("click", () => openForm());
$("closeDialogBtn").addEventListener("click", closeForm);
$("cancelBtn").addEventListener("click", closeForm);
$("productDialog").addEventListener("click", event => { if (event.target === $("productDialog")) closeForm(); });
$("productForm").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("productName").value.trim();
  const category = $("productCategory").value.trim();
  const price = Number($("productPrice").value);
  const rawLink = $("productLink").value.trim();
  if (!name || !category || !Number.isFinite(price) || price < 0) return;
  if (rawLink && !validUrl(rawLink)) { notify("Informe um link HTTP ou HTTPS válido."); return; }
  const id = $("productId").value;
  const existing = products.find(p => p.id === id);
  const item = { id: id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), name, category, price, link: rawLink, createdAt: existing?.createdAt || Date.now() };
  if (id) products = products.map(p => p.id === id ? item : p);
  else products.push(item);
  saveProducts();
  closeForm();
  notify(id ? "Produto atualizado." : "Produto cadastrado.");
});
$("productGrid").addEventListener("click", event => {
  const edit = event.target.closest("[data-edit]");
  const del = event.target.closest("[data-delete]");
  if (edit) { const item = products.find(p => p.id === edit.dataset.edit); if (item) openForm(item); }
  if (del) {
    const item = products.find(p => p.id === del.dataset.delete);
    if (item && confirm(`Excluir "${item.name}" do catálogo?`)) {
      products = products.filter(p => p.id !== item.id);
      saveProducts();
      notify("Produto excluído.");
    }
  }
});
$("searchInput").addEventListener("input", render);
$("categoryFilter").addEventListener("change", render);
$("sortSelect").addEventListener("change", render);
$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app: "Lumiyae", version: 1, exportedAt: new Date().toISOString(), products }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = "lumiyae-backup.json"; anchor.click();
  URL.revokeObjectURL(url);
  notify("Backup exportado.");
});
$("importBtn").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const incoming = Array.isArray(parsed) ? parsed : parsed.products;
    if (!Array.isArray(incoming)) throw new Error("Formato inválido");
    const clean = incoming.map(p => {
      if (!p || typeof p.name !== "string" || typeof p.category !== "string" || !Number.isFinite(Number(p.price)) || Number(p.price) < 0) throw new Error("Produto inválido");
      return { id: String(p.id || (crypto.randomUUID ? crypto.randomUUID() : Date.now() + Math.random())), name: p.name.trim(), category: p.category.trim(), price: Number(p.price), link: validUrl(p.link), createdAt: Number(p.createdAt) || Date.now() };
    });
    if (!confirm(`Importar ${clean.length} produtos? Isso substituirá os dados atuais.`)) return;
    products = clean;
    saveProducts();
    notify("Backup importado.");
  } catch { notify("Não foi possível importar. Verifique o arquivo JSON."); }
  finally { event.target.value = ""; }
});
render();
