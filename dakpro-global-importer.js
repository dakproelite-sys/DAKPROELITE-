// ============================================================
// DAKPRO ÉLITE
// GLOBAL IMPORTER — PARTIE 1 : CATALOGUE & RECHERCHE CJ
// FICHIER : dakpro-global-importer.js (global importateur)
// ============================================================

import { initPublisher } from "./dakpro-cj-publisher.js";

const CONFIG = {
    API: "https://cj.dakproelite.com/api/cj",
    pageSize: 50,
    maxPageSize: 100,
    timeout: 30000,
    storageKey: "dakpro_cj_bulk_queue",
    publisherEvent: "dakpro:publisherBridge"
};

// Référentiel de secours des grandes familles CJ Dropshipping
// (fusionné avec les catégories dynamiques retournées par l'API CJ)
const CJ_FALLBACK_CATEGORIES = [
    { id: "chairs-seating", name: "Chaises, Fauteuils & Sièges (Bureau, Gaming, Salon, Salle à manger)" },
    { id: "furniture-home", name: "Mobilier, Tables, Canapés & Rangement" },
    { id: "shoes-women", name: "Chaussures Femme (Baskets, Talons, Bottes, Sandales, Mocassins)" },
    { id: "shoes-men", name: "Chaussures Homme (Baskets, Ville, Bottines, Sandales, Loafers)" },
    { id: "shoes-kids", name: "Chaussures Enfant & Bébé" },
    { id: "shoes-sport", name: "Chaussures Sport, Running & Randonnée" },
    { id: "apparel-women", name: "Vêtements Femme (Robes, Tops, Ensembles, Manteaux)" },
    { id: "apparel-men", name: "Vêtements Homme (T-Shirts, Chemises, Vestes, Pantalons)" },
    { id: "apparel-kids", name: "Vêtements Enfant & Bébé" },
    { id: "home-garden", name: "Maison, Décoration, Literie & Jardin" },
    { id: "kitchen-dining", name: "Cuisine, Ustensiles, Cuisson & Arts de la Table" },
    { id: "electronics-tech", name: "Électronique, Audio, Chargeurs & Gadgets High-Tech" },
    { id: "computer-phone", name: "Informatique, Téléphonie, Coques & Accessoires" },
    { id: "accessories-jewelry", name: "Accessoires, Bijoux, Montres, Lunettes & Ceintures" },
    { id: "bags-luggage", name: "Sacs à Main, Sacs à Dos, Bagagerie & Portefeuilles" },
    { id: "beauty-health", name: "Beauté, Soins, Maquillage & Bien-être" },
    { id: "sports-fitness", name: "Sport, Fitness, Musculation & Outdoor" },
    { id: "automotive-moto", name: "Auto, Moto, Éclairage & Équipement Véhicule" },
    { id: "mother-kids", name: "Puériculture, Jouets & Articles Bébé" },
    { id: "pet-supplies", name: "Animaux (Chiens, Chats, Accessoires, Couchages)" },
    { id: "office-school", name: "Bureau, Papeterie & Organisation" },
    { id: "tools-hardware", name: "Outillage, Bricolage & Équipement Industriel" }
];

function escapeHtml(value = "") {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

class DakproCJCatalog {
    constructor(containerId = "module-container") {
        this.containerId = containerId;
        this.container = document.getElementById(containerId);

        if (!this.container) {
            this.container = document.createElement("div");
            this.container.id = containerId;
            document.body.appendChild(this.container);
        }

        this.initModule();
    }

    initModule() {
        this.page = 1;
        this.totalPages = 1;
        this.totalRecords = 0;
        this.keyword = "";
        this.categoryId = "";
        this.categoryLabel = "";
        this.categories = [...CJ_FALLBACK_CATEGORIES];
        this.products = new Map();
        this.loading = false;

        this.render();
        this.renderCategoriesOptions();
        this.events();
        this.loadCategories();
    }

    render() {
        this.container.innerHTML = `
        <style>
        .dakcj { background:#0f0f13; color:white; padding:15px; border-radius:12px; border:1px solid #333; font-family:inherit; }
        .dakcj * { box-sizing:border-box; }
        .dakcj-header { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-bottom:12px; border-bottom:2px solid #D4AF37; margin-bottom:15px; }
        .dakcj-title { color:#FFD700; font-size:18px; font-weight:700; margin:0; }
        .dakcj-subtitle { color:#aaa; font-size:11px; }
        .dakcj-status { color:#FFD700; border:1px solid #D4AF37; padding:6px 10px; border-radius:6px; font-size:9px; font-weight:700; background:#1a1a1f; }
        .dakcj-search { display:grid; grid-template-columns:1.6fr 1.2fr 1.1fr auto; gap:8px; padding:12px; background:#16161c; border:1px solid #80651f; border-radius:8px; margin-bottom:12px; }
        .dakcj input, .dakcj select { width:100%; padding:10px; border-radius:6px; background:#0b0b0e; color:white; border:1px solid #444; font-size:12px; }
        .dakcj button { cursor:pointer; font-weight:700; }
        .dakcj button:disabled { opacity:.45; cursor:not-allowed; }
        .dakcj-btn { background:linear-gradient(135deg,#D4AF37,#FFD700); color:#050505; border:0; border-radius:6px; padding:10px 15px; font-size:12px; }
        .dakcj-toolbar { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin:10px 0; }
        .dakcj-info { color:#D4AF37; font-size:11px; margin:0; }
        .dakcj-clean-btn { background:#3a0c12; color:#ff9aa2; border:1px solid #c92a2a; border-radius:6px; padding:7px 12px; font-size:11px; transition:.2s; }
        .dakcj-clean-btn:hover:not(:disabled) { background:#5c111b; color:#fff; }
        .dakcj-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
        .dakcj-card { background:#16161c; border:1px solid #443a18; border-radius:8px; overflow:hidden; display:flex; flex-direction:column; transition:.2s; }
        .dakcj-card:hover { border-color:#FFD700; }
        .dakcj-card img { width:100%; height:140px; object-fit:contain; background:#0b0b0e; }
        .dakcj-card-body { padding:10px; display:flex; flex-direction:column; flex:1; justify-content:space-between; }
        .dakcj-name { font-size:11px; font-weight:600; min-height:34px; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
        .dakcj-meta { color:#9ca3af; font-size:10px; margin-top:4px; }
        .dakcj-price { color:#FFD700; font-weight:700; font-size:13px; margin:6px 0; }
        .dakcj-actions { display:flex; flex-direction:column; gap:5px; margin-top:6px; }
        .dakcj-view { width:100%; padding:8px; background:#0759bd; color:white; border:0; border-radius:6px; font-size:11px; }
        .dakcj-view:hover { background:#096ce6; }
        .dakcj-del { width:100%; padding:7px; background:#2b0d12; color:#ff8787; border:1px solid #8b1e2b; border-radius:6px; font-size:10px; }
        .dakcj-del:hover { background:#4a121a; color:#fff; }
        .dakcj-bulk-wrap { margin-top:16px; }
        .dakcj-bulk-btn { width:100%; padding:13px 16px; background:linear-gradient(135deg,#15803d,#16a34a); color:#ffffff; border:1px solid #4ade80; border-radius:8px; font-size:12px; letter-spacing:.3px; box-shadow:0 4px 14px rgba(22,163,74,0.25); transition:.2s; }
        .dakcj-bulk-btn:hover:not(:disabled) { background:linear-gradient(135deg,#16a34a,#22c55e); }
        .dakcj-pages { display:flex; justify-content:center; align-items:center; gap:12px; margin:20px 0; }
        .dakcj-pages button { background:#16161c; color:#FFD700; border:1px solid #D4AF37; padding:8px 12px; border-radius:6px; font-size:11px; }
        .dakcj-message { grid-column:1/-1; text-align:center; padding:25px; color:#ffb3b3; border:1px dashed #ff4d4d; border-radius:8px; background:#2a0808; font-size:12px; }
        @media(min-width:700px) { .dakcj-grid { grid-template-columns:repeat(3,minmax(0,1fr)); } }
        @media(min-width:1100px) { .dakcj-grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
        @media(max-width:900px) { .dakcj-search { grid-template-columns:1fr 1fr; } }
        @media(max-width:650px) { .dakcj-search { grid-template-columns:1fr; } }
        </style>

        <section class="dakcj" id="dakcj-main-wrapper">
            <header class="dakcj-header">
                <div>
                    <h2 class="dakcj-title">DAKPRO ÉLITE <span style="color:#087bff">GLOBAL IMPORTER</span></h2>
                    <div class="dakcj-subtitle">Catalogue international CJ Dropshipping — Lien unique Publisher</div>
                </div>
                <span class="dakcj-status" id="dakcj-status">● OPÉRATIONNEL</span>
            </header>

            <div class="dakcj-search">
                <input id="dakcj-keyword" type="search" placeholder="Rechercher un produit CJ (ex: chair, shoes, watch)...">
                <select id="dakcj-category-select" aria-label="Choisir une catégorie CJ">
                    <option value="">Toutes les catégories CJ</option>
                </select>
                <input id="dakcj-category" list="dakcj-categories" placeholder="Ou filtrer / saisir catégorie CJ">
                <datalist id="dakcj-categories"></datalist>
                <button class="dakcj-btn" id="dakcj-search-btn">RECHERCHER</button>
            </div>

            <div class="dakcj-toolbar">
                <div class="dakcj-info" id="dakcj-info">Choisissez une catégorie CJ ou saisissez un mot-clé pour lancer la recherche.</div>
                <button type="button" class="dakcj-clean-btn" id="dakcj-delete-no-price">🗑 SUPPRIMER SANS PRIX</button>
            </div>

            <div class="dakcj-grid" id="dakcj-grid">
                <div class="dakcj-message" style="color:#aaa;border-color:#D4AF37;background:#16161c">
                    DAKPRO ÉLITE — GLOBAL IMPORTER<br><br>Module prêt. Sélectionnez une catégorie CJ ou recherchez un produit.
                </div>
            </div>

            <div class="dakcj-bulk-wrap">
                <button type="button" class="dakcj-bulk-btn" id="dakcj-view-all-publisher">
                    🚀 VOIR TOUS LES PRODUITS — IMPORTER VERS PUBLISHER
                </button>
            </div>

            <div class="dakcj-pages">
                <button id="dakcj-prev" disabled>← Précédent</button>
                <span id="dakcj-page" style="font-size:11px;">Page 1 / 1</span>
                <button id="dakcj-next" disabled>Suivant →</button>
            </div>
        </section>
        `;
    }

    async api(action, params = {}) {
        const url = new URL(CONFIG.API);
        url.searchParams.set("action", action);
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== "") {
                url.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
            }
        });

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), CONFIG.timeout);

        try {
            const res = await fetch(url.toString(), {
                headers: { "Accept": "application/json" },
                signal: controller.signal
            });
            const json = await res.json();
            if (!res.ok || json.success === false) {
                throw new Error(json.message || "Erreur serveur CJ");
            }
            return json;
        } finally {
            clearTimeout(timer);
        }
    }

    getData(res) { return res?.data ?? res?.resultData ?? res?.result ?? res; }

    getProductList(response) {
        const data = this.getData(response);
        if (!data) return [];
        if (Array.isArray(data.productList)) return data.productList;
        if (Array.isArray(data.content)) {
            const products = data.content.flatMap(item => Array.isArray(item?.productList) ? item.productList : []);
            if (products.length) return products;
        }
        if (Array.isArray(data.list)) return data.list;
        if (Array.isArray(data.items)) return data.items;
        return [];
    }

    getList(response) {
        const data = this.getData(response);
        if (Array.isArray(data)) return data;
        return [data?.list, data?.variants, data?.items, data?.content, data?.tree].find(Array.isArray) || [];
    }

    normalizeProduct(item = {}) {
        const pid = String(item.id || item.pid || item.productId || "");
        const name = item.nameEn || item.productNameEn || item.productName || item.name || "";
        if (!pid || !name) return null;

        const rawImages = [
            item.bigImage,
            item.productImage,
            ...(Array.isArray(item.productImageSet) ? item.productImageSet : []),
            ...(Array.isArray(item.images) ? item.images : [])
        ].filter(Boolean);

        const images = [...new Set(rawImages.map(String))];
        const variants = Array.isArray(item.variants)
            ? item.variants
            : Array.isArray(item.variantList)
                ? item.variantList
                : Array.isArray(item.skuList)
                    ? item.skuList
                    : [];

        const stock = Number(
            item.warehouseInventoryNum ??
            item.totalInventory ??
            item.stock ??
            variants.reduce((sum, v) => sum + Number(v?.inventory || v?.stock || v?.warehouseInventoryNum || 0), 0) ??
            0
        );

        return {
            pid,
            name,
            image: images[0] || "",
            images,
            variants,
            price: Number(item.sellPrice || item.price || item.nowPrice || 0),
            sku: item.sku || item.productSku || "",
            stock,
            categoryId: String(item.categoryId || this.categoryId || ""),
            categoryName: item.categoryName || this.categoryLabel || "",
            description: item.description || item.productDesc || "",
            source: "cj-dropshipping",
            importedAt: new Date().toISOString()
        };
    }

    async enrichProductDetails(product) {
        if (!product?.pid) return product;
        try {
            const detailRes = await this.api("detail", { pid: product.pid });
            const detail = this.getData(detailRes) || {};
            const extraVariants = Array.isArray(detail.variants)
                ? detail.variants
                : Array.isArray(detail.variantList)
                    ? detail.variantList
                    : product.variants;

            const extraImages = [
                ...product.images,
                detail.bigImage,
                detail.productImage,
                ...(Array.isArray(detail.productImageSet) ? detail.productImageSet : []),
                ...(Array.isArray(detail.images) ? detail.images : [])
            ].filter(Boolean);

            const uniqueImages = [...new Set(extraImages.map(String))];
            const totalStock = Number(
                detail.warehouseInventoryNum ??
                detail.totalInventory ??
                extraVariants.reduce((sum, v) => sum + Number(v?.inventory || v?.stock || v?.warehouseInventoryNum || 0), 0) ??
                product.stock
            );

            return {
                ...product,
                image: uniqueImages[0] || product.image,
                images: uniqueImages,
                variants: extraVariants,
                stock: totalStock || product.stock,
                sku: detail.sku || detail.productSku || product.sku,
                categoryName: detail.categoryName || product.categoryName,
                description: detail.description || detail.productDesc || product.description,
                rawDetail: detail
            };
        } catch (err) {
            console.warn("Enrichissement détail CJ ignoré:", err);
            return product;
        }
    }

    // Lien unique vers dakpro-cj-publisher.js (produit unique ou lot complet)
    async publishToPublisher(productsInput, { bulk = false } = {}) {
        const list = Array.isArray(productsInput) ? productsInput : [productsInput].filter(Boolean);
        if (!list.length) {
            alert("Aucun produit disponible à envoyer vers le Publisher.");
            return;
        }

        this.status("● PRÉPARATION PUBLISHER...");

        const enriched = bulk
            ? list
            : await Promise.all(list.map(item => this.enrichProductDetails(item)));

        const allProducts = Array.from(this.products.values());
        const validQueue = allProducts.filter(item => Number(item.price) > 0);
        const queue = bulk ? enriched : (validQueue.length ? validQueue : enriched);

        window.dpeBulkQueue = queue;
        window.dpeAllCatalogProducts = allProducts;
        window.dpeActivePublisherPayload = {
            mode: bulk ? "bulk" : "single",
            product: enriched[0],
            products: enriched,
            queue,
            containerId: this.containerId,
            categoryId: this.categoryId,
            categoryName: this.categoryLabel
        };

        try {
            localStorage.setItem(CONFIG.storageKey, JSON.stringify(queue.slice(0, 200)));
        } catch (e) {
            console.warn("Quota localStorage dépassé pour la file Publisher:", e);
        }

        document.dispatchEvent(new CustomEvent("dakpro:importAllToPublisher", {
            detail: { products: queue, allProducts, containerId: this.containerId }
        }));

        document.dispatchEvent(new CustomEvent(CONFIG.publisherEvent, {
            detail: window.dpeActivePublisherPayload
        }));

        const target = bulk ? queue : enriched[0];
        const result = initPublisher(target, this.containerId);
        if (result && typeof result.catch === "function") {
            result.catch(err => console.error("Erreur Publisher:", err));
        }

        this.status("● ENVOYÉ AU PUBLISHER");
    }

    events() {
        const $ = s => this.container.querySelector(s);
        const selectEl = $("#dakcj-category-select");
        const inputEl = $("#dakcj-category");

        const execSearch = () => {
            this.keyword = $("#dakcj-keyword").value.trim();
            const rawCat = inputEl.value.trim() || selectEl.value.trim();
            this.categoryId = this.getCategoryId(rawCat);
            this.categoryLabel = this.getCategoryName(rawCat);
            this.page = 1;
            this.search();
        };

        selectEl.addEventListener("change", () => {
            const val = selectEl.value;
            this.categoryId = val;
            this.categoryLabel = this.getCategoryName(val);
            inputEl.value = this.categoryLabel;
            this.page = 1;
            this.search();
        });

        $("#dakcj-search-btn").addEventListener("click", execSearch);
        $("#dakcj-keyword").addEventListener("keydown", e => { if (e.key === "Enter") execSearch(); });
        $("#dakcj-delete-no-price").addEventListener("click", () => this.deleteProductsWithoutPrice());
        $("#dakcj-view-all-publisher").addEventListener("click", () => this.openAllInPublisher());
        $("#dakcj-prev").addEventListener("click", () => { if (this.page > 1 && !this.loading) { this.page--; this.search(); } });
        $("#dakcj-next").addEventListener("click", () => { if (this.page < this.totalPages && !this.loading) { this.page++; this.search(); } });
    }

    renderProductsGrid() {
        const grid = this.container.querySelector("#dakcj-grid");
        const info = this.container.querySelector("#dakcj-info");
        const products = Array.from(this.products.values());

        if (!products.length) {
            grid.innerHTML = `<div class="dakcj-message">Aucun produit disponible dans la liste.</div>`;
            info.textContent = `0 produit affiché — Page ${this.page} / ${this.totalPages}`;
            return;
        }

        grid.innerHTML = products.map(p => `
            <article class="dakcj-card" data-card-pid="${escapeHtml(p.pid)}">
                <img src="${escapeHtml(p.image || '')}" alt="${escapeHtml(p.name)}" loading="lazy" referrerpolicy="no-referrer">
                <div class="dakcj-card-body">
                    <div class="dakcj-name">${escapeHtml(p.name)}</div>
                    <div class="dakcj-meta">Stock: ${Number(p.stock || 0)} • Var: ${Array.isArray(p.variants) ? p.variants.length : 0}</div>
                    <div class="dakcj-price">${p.price ? "$" + Number(p.price).toFixed(2) : "Prix indisponible"}</div>
                    <div class="dakcj-actions">
                        <button type="button" class="dakcj-view" data-pid="${escapeHtml(p.pid)}">VOIR LE PRODUIT</button>
                        <button type="button" class="dakcj-del" data-del-pid="${escapeHtml(p.pid)}">🗑 SUPPRIMER</button>
                    </div>
                </div>
            </article>
        `).join("");

        grid.querySelectorAll("[data-pid]").forEach(btn => {
            btn.addEventListener("click", async () => {
                const prod = this.products.get(btn.dataset.pid);
                if (prod) {
                    await this.publishToPublisher(prod, { bulk: false });
                }
            });
        });

        grid.querySelectorAll("[data-del-pid]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.deleteProduct(btn.dataset.delPid);
            });
        });

        const sansPrix = products.filter(item => !(Number(item.price) > 0)).length;
        info.textContent = `${products.length} affiché(s) (${sansPrix} sans prix) sur ${this.totalRecords.toLocaleString("fr-FR")} — Page ${this.page} / ${this.totalPages}`;
    }

    deleteProduct(pid) {
        if (!pid || !this.products.has(pid)) return;
        this.products.delete(pid);
        this.renderProductsGrid();
        this.status("● PRODUIT SUPPRIMÉ");
    }

    deleteProductsWithoutPrice() {
        const avant = this.products.size;
        for (const [pid, prod] of this.products.entries()) {
            if (!(Number(prod.price) > 0)) {
                this.products.delete(pid);
            }
        }
        const retires = avant - this.products.size;
        this.renderProductsGrid();
        this.status(`● ${retires} SANS PRIX SUPPRIMÉ(S)`);
    }

    async openAllInPublisher() {
        const allProducts = Array.from(this.products.values());
        const validProducts = allProducts.filter(item => Number(item.price) > 0);
        const queue = validProducts.length ? validProducts : allProducts;

        if (!queue.length) {
            alert("Aucun produit disponible à envoyer vers le Publisher.");
            return;
        }

        await this.publishToPublisher(queue, { bulk: true });
    }

    renderCategoriesOptions() {
        const unique = [...new Map(this.categories.map(i => [String(i.id), i])).values()];
        const datalist = this.container.querySelector("#dakcj-categories");
        const select = this.container.querySelector("#dakcj-category-select");

        if (datalist) {
            datalist.innerHTML = unique
                .map(i => `<option value="${escapeHtml(i.name)}" data-id="${escapeHtml(i.id)}"></option>`)
                .join("");
        }

        if (select) {
            const current = this.categoryId;
            select.innerHTML = `<option value="">Toutes les catégories CJ (${unique.length})</option>` +
                unique
                    .map(i => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.name)}</option>`)
                    .join("");
            select.value = current || "";
        }
    }

    async loadCategories() {
        try {
            const res = await this.api("categories");
            const categories = this.getList(res);
            const flattened = [];
            const visit = (list, trail = []) => {
                if (!Array.isArray(list)) return;
                list.forEach(i => {
                    const id = i.categoryId || i.categoryFirstId || i.id;
                    const name = i.categoryName || i.categoryFirstName || i.name;
                    const nextTrail = name ? [...trail, String(name)] : trail;
                    if (id && name) {
                        flattened.push({
                            id: String(id),
                            name: nextTrail.length > 1 ? `${nextTrail.slice(-2).join(" / ")}` : String(name)
                        });
                    }
                    const children = i.categoryFirstList || i.categorySecondList || i.categoryThirdList || i.children || i.list;
                    if (children) visit(children, nextTrail);
                });
            };
            visit(categories);

            this.categories = [...flattened, ...CJ_FALLBACK_CATEGORIES];
            this.renderCategoriesOptions();
            this.status("● CONNECTEUR CJ PRÊT");
        } catch (e) {
            console.warn("Catégories API indisponibles, repli complet CJ actif:", e);
            this.categories = [...CJ_FALLBACK_CATEGORIES];
            this.renderCategoriesOptions();
            this.status("● CATÉGORIES CJ LOCALES");
        }
    }

    getCategoryId(val) {
        if (!val) return "";
        const lower = val.toLowerCase();
        const cat = this.categories.find(i => i.name.toLowerCase() === lower || String(i.id).toLowerCase() === lower);
        return cat ? String(cat.id) : val;
    }

    getCategoryName(val) {
        if (!val) return "";
        const lower = val.toLowerCase();
        const cat = this.categories.find(i => String(i.id).toLowerCase() === lower || i.name.toLowerCase() === lower);
        return cat ? cat.name : val;
    }

    async search() {
        if (this.loading) return;
        this.loading = true;
        const grid = this.container.querySelector("#dakcj-grid");
        const info = this.container.querySelector("#dakcj-info");
        grid.innerHTML = `<div class="dakcj-message" style="color:#FFD700;border-color:#D4AF37;background:#16161c">Recherche en cours...</div>`;

        try {
            const res = await this.api("products", {
                keyWord: this.keyword,
                categoryId: this.categoryId,
                page: this.page,
                size: CONFIG.pageSize
            });
            const data = this.getData(res);
            const list = this.getProductList(res);
            this.totalRecords = Number(data?.totalRecords || data?.total || list.length || 0);
            this.totalPages = Math.min(Number(data?.totalPages || Math.ceil(this.totalRecords / CONFIG.pageSize) || 1), 1000);

            if (!list.length) {
                grid.innerHTML = `<div class="dakcj-message">Aucun produit trouvé.</div>`;
                info.textContent = "Aucun résultat.";
                return;
            }

            this.products.clear();
            list.forEach(item => {
                const normalized = this.normalizeProduct(item);
                if (normalized) {
                    this.products.set(normalized.pid, normalized);
                }
            });

            this.renderProductsGrid();
            this.status("● CATALOGUE CJ CONNECTÉ");
        } catch (e) {
            grid.innerHTML = `<div class="dakcj-message">Erreur API CJ : ${escapeHtml(e.message)}</div>`;
        } finally {
            this.loading = false;
            const prev = this.container.querySelector("#dakcj-prev");
            const next = this.container.querySelector("#dakcj-next");
            const page = this.container.querySelector("#dakcj-page");
            if (page) page.textContent = `Page ${this.page} / ${this.totalPages}`;
            if (prev) prev.disabled = (this.page <= 1);
            if (next) next.disabled = (this.page >= this.totalPages);
        }
    }

    status(msg) {
        const el = this.container?.querySelector("#dakcj-status");
        if (el) el.textContent = msg;
    }
}

export function init() {
    let container = document.getElementById("module-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "module-container";
        document.body.appendChild(container);
    }
    if (!window.dakproCatalogInstance) {
        window.dakproCatalogInstance = new DakproCJCatalog("module-container");
    } else {
        window.dakproCatalogInstance.container = container;
        window.dakproCatalogInstance.render();
        window.dakproCatalogInstance.renderCategoriesOptions();
        window.dakproCatalogInstance.events();
    }
    return window.dakproCatalogInstance;
}

window.initDakproGlobalImporter = init;
window.initGlobalImporter = init;
window.loadDakproImporter = init;

try { init(); } catch (e) {
    console.error("Erreur initialisation DakproCJCatalog:", e);
}
