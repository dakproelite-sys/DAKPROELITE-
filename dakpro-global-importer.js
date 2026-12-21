// ============================================================
// DAKPRO ÉLITE
// GLOBAL IMPORTER — CATALOGUE, CATÉGORIES EXACTES, VARIANTES,
// SÉLECTION UNITAIRE / EN MASSE & ENVOI VERS PUBLISHER
// FICHIER : dakpro-global-importer.js
// ============================================================

const CONFIG = {
    API: "https://cj.dakproelite.com/api/cj",
    pageSize: 50,
    maxPageSize: 100,
    timeout: 30000
};

// Arbre structuré par domaine (fallback & filtre rapide aligné sur CJ Dropshipping)
const CJ_DOMAIN_TREE = {
    "Chaussures": [
        "Chaussures Femme", "Talons & Escarpins", "Sandales Femme", "Baskets Femme", "Bottes Femme",
        "Chaussures Homme", "Baskets & Sneakers Homme", "Mocassins & Chaussures Ville", "Bottes & Sécurité Homme", "Sandales & Claquettes Homme",
        "Chaussures Enfant", "Baskets Enfant", "Sandales Enfant",
        "Chaussures Bébé", "Chaussons Bébé"
    ],
    "Habits Femme": [
        "Robes", "Jupes", "Hauts & Blouses", "Chemises Femme", "T-Shirts Femme",
        "Jeans Femme", "Pantalons Femme", "Leggings", "Vestes & Manteaux Femme",
        "Blazers Femme", "Pulls & Cardigans Femme", "Combinaisons & Ensembles Femme",
        "Lingerie & Shapewear", "Maillots de Bain Femme"
    ],
    "Habits Homme": [
        "T-Shirts & Polos Homme", "Chemises Manches Longues", "Chemises Manches Courtes",
        "Costumes & Blazers Homme", "Vestes & Blousons Homme", "Manteaux Homme",
        "Pantalons & Jeans Homme", "Survêtements & Joggings", "Shorts Homme",
        "Pulls & Sweats Homme", "Sous-Vêtements & Chaussettes Homme"
    ],
    "Habits Enfant & Bébé": [
        "Vêtements Bébé", "Ensembles Bébé", "Grenouillères & Bodies",
        "Vêtements Fille", "Vêtements Garçon", "Ensembles Enfant", "Pyjamas Enfant"
    ],
    "Sacs & Bagagerie": [
        "Sacs à Main Femme", "Pochettes & Bandoulières", "Sacs à Dos",
        "Cartables Scolaires", "Valises & Bagages", "Sacs de Voyage", "Portefeuilles & Porte-Cartes"
    ],
    "Montres, Bijoux & Lunettes": [
        "Montres Connectées (Smartwatch)", "Montres Homme", "Montres Femme",
        "Colliers & Pendentifs", "Bracelets", "Bagues", "Boucles d'Oreilles",
        "Parures Bijoux", "Lunettes de Soleil", "Lunettes de Vue"
    ],
    "Beauté, Cheveux & Santé": [
        "Perruques & Mèches Naturelles", "Maquillage", "Rouge à Lèvres",
        "Soins Visage", "Soins Corps", "Onglerie & Faux Ongles",
        "Parfums & Déodorants", "Tondeuses & Rasoirs", "Sèche-Cheveux & Lisseurs",
        "Appareils Massage & Bien-être"
    ],
    "Téléphonie & High-Tech": [
        "Smartphones", "Coques & Protections", "Chargeurs Rapides & Câbles",
        "PowerBank", "Écouteurs Bluetooth", "Casques Audio", "Enceintes Bluetooth",
        "Ordinateurs Portables", "Tablettes", "Souris & Claviers", "SSD & Hubs USB",
        "Routeurs WiFi 4G/5G", "Caméras Surveillance", "Projecteurs & TV Box",
        "Consoles & Manettes", "Trépieds & Ring Light"
    ],
    "Auto & Moto": [
        "Motos Électriques", "Scooters & Trottinettes", "Casques & Équipements Moto",
        "Autoradio Android & GPS", "Caméras de Recul & Dashcam", "Compresseurs & Pneus",
        "Nettoyage & Entretien Auto", "Accessoires Intérieur/Extérieur Auto",
        "Pièces Détachées Auto & Moto"
    ],
    "Maison, Cuisine & Solaire": [
        "Ustensiles de Cuisine & Marmites", "Petit Électroménager", "Cafetières & Bouilloires",
        "Rangement & Organisation", "Meubles Maison", "Draps, Couettes & Rideaux",
        "Décoration Murale & Horloges", "Lampes & Veilleuses LED", "Aspirateurs & Nettoyage",
        "Salle de Bain", "Kits & Panneaux Solaires", "Projecteurs & Ampoules LED",
        "Perceuses & Outils Électriques", "Coffrets à Outils", "Serrures Connectées & Alarmes"
    ],
    "Sports, Jouets & Animaux": [
        "Football & Sports Collectifs", "Fitness, Musculation & Yoga", "Vélos & Cyclisme",
        "Camping & Randonnée", "Pêche & Chasse", "Drones & Voitures RC",
        "Jouets Éducatifs & Peluches", "Accessoires Chiens & Chats",
        "Fournitures Scolaires & Bureau", "Équipements Commerce & Emballage"
    ]
};

async function openPublisherModule(payload, containerId = "module-container") {
    try {
        const mod = await import("./dakpro-cj-publisher.js");
        if (typeof mod.initPublisher === "function") {
            return mod.initPublisher(payload, containerId);
        }
        if (typeof mod.DakproCJPublisher === "function") {
            const instance = new mod.DakproCJPublisher(payload, containerId);
            window.dakproPublisherInstance = instance;
            return instance;
        }
        if (typeof mod.init === "function") {
            return mod.init(payload, containerId);
        }
        throw new Error("Aucun point d'entrée trouvé dans dakpro-cj-publisher.js");
    } catch (err) {
        console.error("Erreur ouverture Publisher :", err);
        alert("Impossible d'ouvrir le Publisher : " + (err?.message || err));
    }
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
        this.selectedDomain = "";
        this.categoryId = "";
        this.categoryLabel = "";
        this.categories = [];
        this.products = new Map();
        this.selectedPids = new Set();
        this.variantsCache = new Map();
        this.loading = false;

        this.render();
        this.populateDomainSelect();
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
        .dakcj-search { display:grid; grid-template-columns:1.5fr 1fr 1.2fr auto; gap:8px; padding:12px; background:#16161c; border:1px solid #80651f; border-radius:8px; margin-bottom:12px; }
        .dakcj input, .dakcj select { width:100%; padding:10px; border-radius:6px; background:#0b0b0e; color:white; border:1px solid #444; font-size:12px; }
        .dakcj button { cursor:pointer; font-weight:700; }
        .dakcj button:disabled { opacity:.45; cursor:not-allowed; }
        .dakcj-btn { background:linear-gradient(135deg,#D4AF37,#FFD700); color:#050505; border:0; border-radius:6px; padding:10px 15px; font-size:12px; }
        .dakcj-toolbar { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin:10px 0; }
        .dakcj-toolbar-actions { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
        .dakcj-info { color:#D4AF37; font-size:11px; margin:0; }
        .dakcj-mini-btn { background:#1c2331; color:#e2e8f0; border:1px solid #475569; border-radius:6px; padding:7px 10px; font-size:11px; }
        .dakcj-mini-btn:hover:not(:disabled) { border-color:#FFD700; color:#FFD700; }
        .dakcj-clean-btn { background:#3a0c12; color:#ff9aa2; border:1px solid #c92a2a; border-radius:6px; padding:7px 12px; font-size:11px; transition:.2s; }
        .dakcj-clean-btn:hover:not(:disabled) { background:#5c111b; color:#fff; }
        .dakcj-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
        .dakcj-card { background:#16161c; border:1px solid #443a18; border-radius:8px; overflow:hidden; display:flex; flex-direction:column; transition:.2s; position:relative; }
        .dakcj-card:hover { border-color:#FFD700; }
        .dakcj-card.is-selected { border-color:#22c55e; box-shadow:0 0 0 1px #22c55e inset; }
        .dakcj-check-wrap { position:absolute; top:8px; left:8px; z-index:2; background:rgba(11,11,14,0.85); border:1px solid #D4AF37; border-radius:6px; padding:4px 6px; display:flex; align-items:center; gap:4px; font-size:10px; color:#FFD700; }
        .dakcj-check-wrap input { width:auto; margin:0; cursor:pointer; }
        .dakcj-card img { width:100%; height:140px; object-fit:contain; background:#0b0b0e; }
        .dakcj-card-body { padding:10px; display:flex; flex-direction:column; flex:1; justify-content:space-between; }
        .dakcj-name { font-size:11px; font-weight:600; min-height:34px; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
        .dakcj-cat-tag { font-size:9px; color:#94a3b8; margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .dakcj-price { color:#FFD700; font-weight:700; font-size:13px; margin:6px 0; }
        .dakcj-var-box { background:#0b0b0e; border:1px solid #2e2e3a; border-radius:6px; padding:6px; font-size:10px; color:#cbd5e1; margin:4px 0 6px; max-height:70px; overflow-y:auto; }
        .dakcj-actions { display:flex; flex-direction:column; gap:5px; margin-top:6px; }
        .dakcj-view { width:100%; padding:8px; background:#0759bd; color:white; border:0; border-radius:6px; font-size:11px; }
        .dakcj-view:hover { background:#096ce6; }
        .dakcj-var-btn { width:100%; padding:7px; background:#1f2937; color:#fbbf24; border:1px solid #80651f; border-radius:6px; font-size:10px; }
        .dakcj-del { width:100%; padding:7px; background:#2b0d12; color:#ff8787; border:1px solid #8b1e2b; border-radius:6px; font-size:10px; }
        .dakcj-del:hover { background:#4a121a; color:#fff; }
        .dakcj-bulk-wrap { margin-top:16px; display:grid; grid-template-columns:1fr 1fr; gap:8px; }
        .dakcj-bulk-btn { width:100%; padding:13px 16px; background:linear-gradient(135deg,#15803d,#16a34a); color:#ffffff; border:1px solid #4ade80; border-radius:8px; font-size:12px; letter-spacing:.3px; box-shadow:0 4px 14px rgba(22,163,74,0.25); transition:.2s; }
        .dakcj-bulk-btn.alt { background:linear-gradient(135deg,#0f4c81,#0759bd); border-color:#60a5fa; }
        .dakcj-bulk-btn:hover:not(:disabled) { filter:brightness(1.08); }
        .dakcj-pages { display:flex; justify-content:center; align-items:center; gap:12px; margin:20px 0; }
        .dakcj-pages button { background:#16161c; color:#FFD700; border:1px solid #D4AF37; padding:8px 12px; border-radius:6px; font-size:11px; }
        .dakcj-message { grid-column:1/-1; text-align:center; padding:25px; color:#ffb3b3; border:1px dashed #ff4d4d; border-radius:8px; background:#2a0808; font-size:12px; }
        @media(min-width:700px) { .dakcj-grid { grid-template-columns:repeat(3,minmax(0,1fr)); } }
        @media(min-width:1100px) { .dakcj-grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
        @media(max-width:760px) { .dakcj-search { grid-template-columns:1fr; } .dakcj-bulk-wrap { grid-template-columns:1fr; } }
        </style>

        <section class="dakcj" id="dakcj-main-wrapper">
            <header class="dakcj-header">
                <div>
                    <h2 class="dakcj-title">DAKPRO ÉLITE <span style="color:#087bff">GLOBAL IMPORTER</span></h2>
                    <div class="dakcj-subtitle">Catalogue international CJ Dropshipping — Filtrage exact, Variantes & Envoi en masse</div>
                </div>
                <span class="dakcj-status" id="dakcj-status">● OPÉRATIONNEL</span>
            </header>

            <div class="dakcj-search">
                <input id="dakcj-keyword" type="search" placeholder="Mot-clé (ex: sneakers, chemise manches longues, veste)...">
                <select id="dakcj-domain">
                    <option value="">Tous les domaines</option>
                </select>
                <input id="dakcj-category" list="dakcj-categories" placeholder="Catégorie exacte CJ">
                <datalist id="dakcj-categories"></datalist>
                <button class="dakcj-btn" id="dakcj-search-btn">RECHERCHER</button>
            </div>

            <div class="dakcj-toolbar">
                <div class="dakcj-info" id="dakcj-info">Choisissez un domaine/catégorie ou saisissez un mot-clé.</div>
                <div class="dakcj-toolbar-actions">
                    <button type="button" class="dakcj-mini-btn" id="dakcj-select-all">☑ Tout sélectionner</button>
                    <button type="button" class="dakcj-mini-btn" id="dakcj-unselect-all">☐ Tout désélectionner</button>
                    <button type="button" class="dakcj-clean-btn" id="dakcj-delete-no-price">🗑 Supprimer sans prix</button>
                </div>
            </div>

            <div class="dakcj-grid" id="dakcj-grid">
                <div class="dakcj-message" style="color:#aaa;border-color:#D4AF37;background:#16161c">
                    DAKPRO ÉLITE — GLOBAL IMPORTER<br><br>Module prêt. Filtrez par domaine/catégorie CJ ou recherchez un produit.
                </div>
            </div>

            <div class="dakcj-bulk-wrap">
                <button type="button" class="dakcj-bulk-btn alt" id="dakcj-send-selected-publisher">
                    ✅ ENVOYER LA SÉLECTION (<span id="dakcj-selected-count">0</span>) VERS PUBLISHER
                </button>
                <button type="button" class="dakcj-bulk-btn" id="dakcj-view-all-publisher">
                    🚀 TOUT ENVOYER VERS PUBLISHER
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

    populateDomainSelect() {
        const domainSel = this.container.querySelector("#dakcj-domain");
        if (!domainSel) return;
        const options = ['<option value="">Tous les domaines</option>'];
        Object.keys(CJ_DOMAIN_TREE).forEach(domain => {
            options.push(`<option value="${domain}">${domain}</option>`);
        });
        domainSel.innerHTML = options.join("");
        this.refreshCategoryDatalist();
    }

    refreshCategoryDatalist() {
        const el = this.container.querySelector("#dakcj-categories");
        if (!el) return;

        const domain = this.selectedDomain;
        const apiCats = this.categories || [];
        const fallbackList = domain
            ? (CJ_DOMAIN_TREE[domain] || [])
            : Object.values(CJ_DOMAIN_TREE).flat();

        const merged = [];
        const seen = new Set();

        const pushUnique = (name, id = "") => {
            const clean = String(name || "").trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (seen.has(key)) return;
            seen.add(key);
            merged.push({ name: clean, id: String(id || "") });
        };

        if (domain) {
            const domainNorm = domain.toLowerCase();
            apiCats.forEach(c => {
                const n = c.name.toLowerCase();
                if (n.includes(domainNorm) || (c.parentName && c.parentName.toLowerCase().includes(domainNorm))) {
                    pushUnique(c.name, c.id);
                }
            });
            fallbackList.forEach(name => pushUnique(name, ""));
        } else {
            apiCats.forEach(c => pushUnique(c.name, c.id));
            fallbackList.forEach(name => pushUnique(name, ""));
        }

        el.innerHTML = merged
            .map(i => `<option value="${i.name}" data-id="${i.id}"></option>`)
            .join("");
    }

    async api(action, params = {}) {
        const url = new URL(CONFIG.API);
        url.searchParams.set("action", action);
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== "") {
                url.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
            }
        });
        const res = await fetch(url.toString(), { headers: { "Accept": "application/json" } });
        const json = await res.json();
        if (!res.ok || json.success === false) throw new Error(json.message || "Erreur serveur CJ");
        return json;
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

    events() {
        const $ = s => this.container.querySelector(s);

        const execSearch = () => {
            const rawKeyword = $("#dakcj-keyword").value.trim();
            const rawCat = $("#dakcj-category").value.trim();
            this.selectedDomain = $("#dakcj-domain").value;
            this.categoryLabel = rawCat;

            const matchedId = this.getCategoryId(rawCat);
            if (matchedId && matchedId !== rawCat) {
                this.categoryId = matchedId;
                this.keyword = rawKeyword;
            } else {
                this.categoryId = "";
                const fallbackTerm = rawCat || this.selectedDomain;
                this.keyword = [rawKeyword, fallbackTerm].filter(Boolean).join(" ").trim();
            }

            this.page = 1;
            this.search();
        };

        $("#dakcj-domain").addEventListener("change", (e) => {
            this.selectedDomain = e.target.value;
            $("#dakcj-category").value = "";
            this.refreshCategoryDatalist();
        });

        $("#dakcj-search-btn").addEventListener("click", execSearch);
        $("#dakcj-keyword").addEventListener("keydown", e => { if (e.key === "Enter") execSearch(); });
        $("#dakcj-category").addEventListener("keydown", e => { if (e.key === "Enter") execSearch(); });

        $("#dakcj-select-all").addEventListener("click", () => {
            for (const [pid, prod] of this.products.entries()) {
                if (Number(prod.price) > 0) this.selectedPids.add(pid);
            }
            this.renderProductsGrid();
        });

        $("#dakcj-unselect-all").addEventListener("click", () => {
            this.selectedPids.clear();
            this.renderProductsGrid();
        });

        $("#dakcj-delete-no-price").addEventListener("click", () => this.deleteProductsWithoutPrice());
        $("#dakcj-send-selected-publisher").addEventListener("click", () => this.openSelectedInPublisher());
        $("#dakcj-view-all-publisher").addEventListener("click", () => this.openAllInPublisher());
        $("#dakcj-prev").addEventListener("click", () => { if (this.page > 1 && !this.loading) { this.page--; this.search(); } });
        $("#dakcj-next").addEventListener("click", () => { if (this.page < this.totalPages && !this.loading) { this.page++; this.search(); } });
    }

    updateSelectedCount() {
        const el = this.container.querySelector("#dakcj-selected-count");
        if (el) el.textContent = String(this.selectedPids.size);
    }

    async fetchProductVariants(pid) {
        if (this.variantsCache.has(pid)) return this.variantsCache.get(pid);
        const res = await this.api("variants", { pid });
        const data = this.getData(res);
        const raw = data?.variants || data?.list || (Array.isArray(data) ? data : []);
        const variants = raw.map((v, i) => ({
            id: v.variantId || `var_${i}`,
            name: v.variantNameEn || v.variantName || `Variante ${i + 1}`,
            price: Number(v.variantPrice || v.price || 0),
            stock: Number(v.variantStock || 0),
            image: v.variantImage || v.image || ""
        }));
        this.variantsCache.set(pid, variants);
        const prod = this.products.get(pid);
        if (prod) prod.variants = variants;
        return variants;
    }

    renderProductsGrid() {
        const grid = this.container.querySelector("#dakcj-grid");
        const info = this.container.querySelector("#dakcj-info");
        const products = Array.from(this.products.values());

        if (!products.length) {
            grid.innerHTML = `<div class="dakcj-message">Aucun produit disponible dans la liste.</div>`;
            info.textContent = `0 produit affiché — Page ${this.page} / ${this.totalPages}`;
            this.updateSelectedCount();
            return;
        }

        grid.innerHTML = products.map(p => {
            const checked = this.selectedPids.has(p.pid);
            const cachedVars = this.variantsCache.get(p.pid);
            const varHtml = cachedVars
                ? `<div class="dakcj-var-box">${cachedVars.length} variante(s) : ${cachedVars.slice(0, 6).map(v => `${v.name}${v.price ? ` ($${v.price})` : ""}`).join(" • ")}</div>`
                : "";
            return `
            <article class="dakcj-card ${checked ? "is-selected" : ""}" data-card-pid="${p.pid}">
                <label class="dakcj-check-wrap">
                    <input type="checkbox" class="dakcj-select-cb" data-check-pid="${p.pid}" ${checked ? "checked" : ""}>
                    <span>Sélectionner</span>
                </label>
                <img src="${p.image || ''}" alt="${p.name}" loading="lazy" referrerpolicy="no-referrer">
                <div class="dakcj-card-body">
                    <div>
                        <div class="dakcj-name">${p.name}</div>
                        ${p.categoryName ? `<div class="dakcj-cat-tag">📁 ${p.categoryName}</div>` : ""}
                        <div class="dakcj-price">${p.price ? "$" + p.price.toFixed(2) : "Prix indisponible"}</div>
                        ${varHtml}
                    </div>
                    <div class="dakcj-actions">
                        <button type="button" class="dakcj-var-btn" data-var-pid="${p.pid}">🎨 VOIR LES VARIANTES</button>
                        <button type="button" class="dakcj-view" data-pid="${p.pid}">PUBLIER CET ARTICLE + VARIANTES</button>
                        <button type="button" class="dakcj-del" data-del-pid="${p.pid}">🗑 SUPPRIMER</button>
                    </div>
                </div>
            </article>`;
        }).join("");

        grid.querySelectorAll("[data-check-pid]").forEach(cb => {
            cb.addEventListener("change", () => {
                const pid = cb.dataset.checkPid;
                if (cb.checked) this.selectedPids.add(pid);
                else this.selectedPids.delete(pid);
                cb.closest(".dakcj-card")?.classList.toggle("is-selected", cb.checked);
                this.updateSelectedCount();
            });
        });

        grid.querySelectorAll("[data-var-pid]").forEach(btn => {
            btn.addEventListener("click", async () => {
                const pid = btn.dataset.varPid;
                btn.disabled = true;
                btn.textContent = "Chargement variantes...";
                try {
                    await this.fetchProductVariants(pid);
                    this.renderProductsGrid();
                } catch (e) {
                    btn.textContent = "Erreur variantes";
                }
            });
        });

        grid.querySelectorAll("[data-pid]").forEach(btn => {
            btn.addEventListener("click", async () => {
                const pid = btn.dataset.pid;
                const prod = this.products.get(pid);
                if (!prod) return;
                try {
                    const variants = await this.fetchProductVariants(pid);
                    prod.variants = variants;
                } catch (_) { /* continue sans bloquer */ }
                window.dpeBulkQueue = [prod];
                localStorage.setItem("dakpro_cj_bulk_queue", JSON.stringify([prod]));
                await openPublisherModule(prod, this.containerId);
            });
        });

        grid.querySelectorAll("[data-del-pid]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.deleteProduct(btn.dataset.delPid);
            });
        });

        const sansPrix = products.filter(item => !(Number(item.price) > 0)).length;
        info.textContent = `${products.length} affiché(s) (${sansPrix} sans prix) sur ${this.totalRecords.toLocaleString("fr-FR")} — Page ${this.page} / ${this.totalPages}`;
        this.updateSelectedCount();
    }

    deleteProduct(pid) {
        if (!pid || !this.products.has(pid)) return;
        this.products.delete(pid);
        this.selectedPids.delete(pid);
        this.renderProductsGrid();
        this.status("● PRODUIT SUPPRIMÉ");
    }

    deleteProductsWithoutPrice() {
        const avant = this.products.size;
        for (const [pid, prod] of this.products.entries()) {
            if (!(Number(prod.price) > 0)) {
                this.products.delete(pid);
                this.selectedPids.delete(pid);
            }
        }
        const retires = avant - this.products.size;
        this.renderProductsGrid();
        this.status(`● ${retires} SANS PRIX SUPPRIMÉ(S)`);
    }

    async openSelectedInPublisher() {
        const queue = Array.from(this.selectedPids)
            .map(pid => this.products.get(pid))
            .filter(Boolean);

        if (!queue.length) {
            alert("Cochez au moins un produit avant d'envoyer la sélection.");
            return;
        }

        window.dpeBulkQueue = queue;
        localStorage.setItem("dakpro_cj_bulk_queue", JSON.stringify(queue));
        await openPublisherModule(queue, this.containerId);
    }

    async openAllInPublisher() {
        const allProducts = Array.from(this.products.values());
        const validProducts = allProducts.filter(item => Number(item.price) > 0);
        const queue = validProducts.length ? validProducts : allProducts;

        if (!queue.length) {
            alert("Aucun produit disponible à envoyer vers le Publisher.");
            return;
        }

        window.dpeBulkQueue = queue;
        window.dpeAllCatalogProducts = allProducts;
        localStorage.setItem("dakpro_cj_bulk_queue", JSON.stringify(queue));

        document.dispatchEvent(new CustomEvent("dakpro:importAllToPublisher", {
            detail: { products: queue, allProducts, containerId: this.containerId }
        }));

        await openPublisherModule(queue, this.containerId);
    }

    async loadCategories() {
        try {
            const res = await this.api("categories");
            const categories = this.getList(res);
            const flattened = [];
            const visit = (list, parentName = "") => {
                if (!Array.isArray(list)) return;
                list.forEach(i => {
                    const id = i.categoryId || i.categoryFirstId || i.id;
                    const name = i.categoryName || i.categoryFirstName || i.name;
                    if (id && name) {
                        flattened.push({ id: String(id), name: String(name), parentName });
                    }
                    const children = i.categoryFirstList || i.categorySecondList || i.children || i.list;
                    if (children) visit(children, String(name || parentName));
                });
            };
            visit(categories);
            this.categories = flattened;
            this.refreshCategoryDatalist();
            this.status("● CONNECTEUR CJ PRÊT");
        } catch (e) {
            console.warn("Catégories CJ (fallback actif):", e);
            this.refreshCategoryDatalist();
        }
    }

    getCategoryId(val) {
        if (!val) return "";
        const norm = val.toLowerCase();
        const cat = this.categories.find(i => i.name.toLowerCase() === norm || i.id === val);
        return cat ? cat.id : val;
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
            this.totalRecords = Number(data?.totalRecords || data?.total || 0);
            this.totalPages = Math.min(Number(data?.totalPages || Math.ceil(this.totalRecords / CONFIG.pageSize) || 1), 1000);

            if (!list.length) {
                grid.innerHTML = `<div class="dakcj-message">Aucun produit trouvé pour ce filtre.</div>`;
                info.textContent = "Aucun résultat.";
                return;
            }

            this.products.clear();
            this.selectedPids.clear();
            list.forEach(item => {
                const pid = String(item.id || item.pid || item.productId || "");
                const name = item.nameEn || item.productNameEn || item.productName || item.name || "";
                if (!pid || !name) return;
                const p = {
                    pid,
                    name,
                    image: item.bigImage || item.productImage || "",
                    price: Number(item.sellPrice || item.price || item.nowPrice || 0),
                    sku: item.sku || item.productSku || "",
                    stock: Number(item.warehouseInventoryNum || item.totalInventory || 0),
                    categoryName: item.categoryName || this.categoryLabel || this.selectedDomain || "",
                    description: item.description || ""
                };
                this.products.set(pid, p);
            });

            this.renderProductsGrid();
            this.status("● CATALOGUE CJ CONNECTÉ");
        } catch (e) {
            grid.innerHTML = `<div class="dakcj-message">Erreur API CJ : ${e.message}</div>`;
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
        window.dakproCatalogInstance.populateDomainSelect();
        window.dakproCatalogInstance.events();
    }
    return window.dakproCatalogInstance;
}

window.initDakproGlobalImporter = init;
window.initGlobalImporter = init;
window.loadDakproImporter = init;

try { init(); } catch (e) { console.warn("Init Global Importer:", e); }
