/**
 * ============================================================
 * DAKPRO ÉLITE — ADMINISTRATION DES PAIEMENTS
 * Fichier : admin-paiements.js
 * Version : 3.5.0
 * Firebase Realtime Database
 * DESIGN : DAKPRO ÉLITE (SOMBRE + BLANC + OR/JAUNE)
 * ============================================================
 */

let db = null;
let auth = null;
let ref = null;
let get = null;
let set = null;
let push = null;
let update = null;
let onValue = null;
let onAuthStateChanged = null;
let firebaseReady = false;

try {
    const fbModule = await import("./firebase-config.js");
    db = fbModule.db;
    auth = fbModule.auth;
    ref = fbModule.ref;
    get = fbModule.get;
    set = fbModule.set;
    push = fbModule.push;
    update = fbModule.update;
    onValue = fbModule.onValue;
    onAuthStateChanged = fbModule.onAuthStateChanged;
    firebaseReady = Boolean(db && auth && ref && get);
} catch (_err) {
    firebaseReady = false;
}

(function () {
    "use strict";

    // ========================================================
    // 1. CONFIGURATION
    // ========================================================

    const CONFIG = {

        containerId: "admin-paiements",
        panelId: "dakpro-panel",
        styleId: "dakpro-admin-paiements-styles",

        firebase: {
            ordersPath: "commandes",
            vendorsPath: "vendeurs",
            couriersPath: "livreurs",
            transactionsPath: "transactions",
            cjPaymentsPath: "paiements_cj"
        },

        api: {
            cjEndpoint: "/api/cj",
            financeEndpoint: "/api/admin-finances"
        },

        currency: "FCFA",

        theme: {
            bgDark: "#0B0E14",
            surfaceDark: "#121722",
            pillDark: "#171C26",
            cardWhite: "#FFFFFF",
            cardSoft: "#F8FAFC",
            gold: "#FACC15",
            goldBright: "#FDE047",
            goldAmber: "#EAB308",
            orangeBadge: "#F59E0B",
            inkDark: "#111827",
            inkMuted: "#6B7280",
            textLight: "#F9FAFB",
            textDim: "#9CA3AF",
            green: "#16A34A",
            red: "#DC2626"
        }

    };


    // ========================================================
    // 2. OUTILS
    // ========================================================

    const Utils = {

        formatMoney(value) {

            const amount = Number(value || 0);

            return Number.isFinite(amount)
                ? amount.toLocaleString("fr-FR") + " " + CONFIG.currency
                : "0 " + CONFIG.currency;
        },

        escapeHTML(value) {

            return String(value ?? "").replace(
                /[&<>"']/g,
                char => ({
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#039;"
                })[char]
            );
        },

        date(value) {

            if (!value) return "Date inconnue";

            return new Date(value).toLocaleString("fr-FR");
        },

        id() {

            return "DAK-" +
                Date.now() +
                "-" +
                Math.random().toString(36).slice(2, 8).toUpperCase();
        },

        notify(message, type = "info") {

            const existing = document.querySelectorAll(".dakpro-notification");
            if (existing.length >= 3) existing[0].remove();

            const box = document.createElement("div");

            box.className = "dakpro-notification dakpro-" + type;
            box.textContent = message;

            document.body.appendChild(box);

            setTimeout(() => box.remove(), 4500);
        },

        async confirm(message) {

            return window.confirm(message);
        },

        async read(path) {

            if (!firebaseReady || !db || !ref || !get) {
                return {};
            }

            const snapshot = await get(ref(db, path));

            return snapshot.exists()
                ? snapshot.val()
                : {};
        },

        async write(path, data) {

            if (!firebaseReady || !db || !ref || !set) {
                throw new Error("Firebase Realtime Database non connecté.");
            }

            return set(ref(db, path), data);
        },

        async update(path, data) {

            if (!firebaseReady || !db || !ref || !update) {
                throw new Error("Firebase Realtime Database non connecté.");
            }

            return update(ref(db, path), data);
        },

        listen(path, callback) {

            if (!firebaseReady || !db || !ref || !onValue) {
                callback({});
                return () => {};
            }

            return onValue(
                ref(db, path),
                snapshot => callback(
                    snapshot.exists() ? snapshot.val() : {}
                )
            );
        }

    };


    // ========================================================
    // 3. SÉCURITÉ ADMINISTRATEUR
    // ========================================================

    const Security = {

        waitForAuth(timeoutMs = 5000) {

            if (!firebaseReady || !auth || typeof onAuthStateChanged !== "function") {
                return Promise.resolve(null);
            }

            if (auth.currentUser) {
                return Promise.resolve(auth.currentUser);
            }

            return new Promise(resolve => {

                let settled = false;

                const timer = setTimeout(() => {
                    if (!settled) {
                        settled = true;
                        unsubscribe();
                        resolve(auth.currentUser || null);
                    }
                }, timeoutMs);

                const unsubscribe = onAuthStateChanged(auth, user => {
                    if (!settled) {
                        settled = true;
                        clearTimeout(timer);
                        unsubscribe();
                        resolve(user || null);
                    }
                });

            });
        },

        async checkAdmin() {

            if (!firebaseReady || !auth) {
                throw new Error(
                    "Configuration Firebase (firebase-config.js) introuvable ou session inactive."
                );
            }

            const user = auth.currentUser || await this.waitForAuth();

            if (!user) {
                throw new Error(
                    "Connexion administrateur obligatoire."
                );
            }

            const token = await user.getIdTokenResult(true);

            if (
                token.claims.admin !== true &&
                token.claims.superadmin !== true
            ) {
                throw new Error(
                    "Accès réservé aux administrateurs."
                );
            }

            return user;
        }

    };


    // ========================================================
    // 4. MODULE CJ DROPSHIPPING
    // ========================================================

    const CJ = {

        async getOrders() {

            const orders = await Utils.read(
                CONFIG.firebase.ordersPath
            );

            return Object.entries(orders).map(
                ([id, order]) => ({
                    ...order,
                    id
                })
            );
        },

        async getPendingOrders() {

            const orders = await this.getOrders();

            return orders.filter(order =>

                order &&
                order.paymentStatus === "paid" &&

                ![
                    "sent_to_cj",
                    "shipped",
                    "delivered"
                ].includes(order.cjStatus)

            );
        },

        async getOrderDetails(orderId) {

            const order = await Utils.read(
                CONFIG.firebase.ordersPath + "/" + orderId
            );

            if (!order || typeof order !== "object" ||
                Object.keys(order).length === 0) {

                throw new Error("Commande introuvable.");
            }

            return order;
        },

        calculateCost(order) {

            return (
                Number(order.cjProductCost || 0) +
                Number(order.cjShippingCost || 0) +
                Number(order.cjExtraFees || 0)
            );
        },

        async transmitOrder(orderId) {

            await Security.checkAdmin();

            const order = await this.getOrderDetails(orderId);

            if (order.paymentStatus !== "paid") {
                throw new Error("Commande non payée.");
            }

            if (order.cjStatus === "sent_to_cj") {
                throw new Error("Commande déjà transmise.");
            }

            const cost = this.calculateCost(order);

            if (cost <= 0) {
                throw new Error("Coût CJ invalide.");
            }

            if (!await Utils.confirm(
                "Transmettre la commande " +
                orderId +
                " à CJ ?\nCoût : " +
                Utils.formatMoney(cost)
            )) return;

            const user = auth.currentUser;

            const response = await fetch(
                CONFIG.api.cjEndpoint + "?action=create-order",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Authorization":
                            "Bearer " + await user.getIdToken()
                    },

                    body: JSON.stringify({ orderId })
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Transmission impossible."
                );
            }

            await this.recordEvent(orderId, {
                type: "transmission",
                amount: cost,
                status: "sent_to_cj",
                cjReference: result.orderId || null
            });

            Utils.notify(
                "Commande transmise à CJ.",
                "success"
            );
        },

        async recordEvent(orderId, event) {

            if (!firebaseReady || !db || !ref || !push || !set) {
                throw new Error("Firebase Realtime Database non connecté.");
            }

            const eventRef = push(
                ref(db, CONFIG.firebase.cjPaymentsPath)
            );

            await set(eventRef, {
                id: eventRef.key,
                orderId,
                ...event,
                createdAt: Date.now()
            });
        },

        async getHistory() {

            return Utils.read(
                CONFIG.firebase.cjPaymentsPath
            );
        }

    };


    // ========================================================
    // 5. MODULE FINANCES VENDEURS
    // ========================================================

    const Vendors = {

        async getAll() {

            return Utils.read(
                CONFIG.firebase.vendorsPath
            );
        },

        async getTransactions() {

            const transactions = await Utils.read(
                CONFIG.firebase.transactionsPath
            );

            return Object.entries(transactions)
                .filter(([, transaction]) =>
                    transaction && transaction.type === "vendor"
                )
                .map(([id, transaction]) => ({
                    id,
                    ...transaction
                }));
        },

        async approveWithdrawal(id) {

            await Security.checkAdmin();

            return Finance.approveWithdrawal(id, "vendor");
        },

        async rejectWithdrawal(id) {

            await Security.checkAdmin();

            return Finance.rejectWithdrawal(id, "vendor");
        }

    };


    // ========================================================
    // 6. MODULE FINANCES LIVREURS
    // ========================================================

    const Couriers = {

        async getAll() {

            return Utils.read(
                CONFIG.firebase.couriersPath
            );
        },

        async getTransactions() {

            const transactions = await Utils.read(
                CONFIG.firebase.transactionsPath
            );

            return Object.entries(transactions)
                .filter(([, transaction]) =>
                    transaction && transaction.type === "courier"
                )
                .map(([id, transaction]) => ({
                    id,
                    ...transaction
                }));
        },

        async approveWithdrawal(id) {

            await Security.checkAdmin();

            return Finance.approveWithdrawal(id, "courier");
        },

        async rejectWithdrawal(id) {

            await Security.checkAdmin();

            return Finance.rejectWithdrawal(id, "courier");
        }

    };


    // ========================================================
    // 7. FINANCES ET RETRAITS
    // ========================================================

    const Finance = {

        async approveWithdrawal(transactionId, expectedType) {

            await Security.checkAdmin();

            const transactionRef = ref(
                db,
                CONFIG.firebase.transactionsPath +
                "/" + transactionId
            );

            const snapshot = await get(transactionRef);

            const data = snapshot.val();

            if (!data) {
                throw new Error("Transaction introuvable.");
            }

            if (data.type !== expectedType) {
                throw new Error("Type incorrect.");
            }

            if (data.status !== "pending") {
                throw new Error("Transaction déjà traitée.");
            }

            const amount = Number(data.amount);

            if (!Number.isFinite(amount) || amount <= 0) {
                throw new Error("Montant invalide.");
            }

            if (!await Utils.confirm(
                "Valider le retrait de " +
                Utils.formatMoney(amount) +
                " ?"
            )) return;

            const result = await this.callBackend({
                action: "approve-withdrawal",
                transactionId,
                expectedType
            });

            if (!result.success) {
                throw new Error(
                    result.message || "Validation impossible."
                );
            }

            Utils.notify("Retrait validé.", "success");

            return result;
        },

        async rejectWithdrawal(transactionId, expectedType) {

            await Security.checkAdmin();

            if (!await Utils.confirm(
                "Confirmer le refus de cette demande ?"
            )) return;

            const result = await this.callBackend({
                action: "reject-withdrawal",
                transactionId,
                expectedType
            });

            if (!result.success) {
                throw new Error(
                    result.message || "Refus impossible."
                );
            }

            Utils.notify("Demande refusée.", "success");

            return result;
        },

        async callBackend(payload) {

            const user = auth.currentUser;

            if (!user) {
                throw new Error("Session expirée.");
            }

            const response = await fetch(
                CONFIG.api.financeEndpoint,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Authorization":
                            "Bearer " + await user.getIdToken()
                    },

                    body: JSON.stringify(payload)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Erreur serveur."
                );
            }

            return result;
        }

    };


    // ========================================================
    // 8. INTERFACE ADMINISTRATION (STYLE DAKPRO ÉLITE + JS)
    // ========================================================

    const Interface = {

        container: null,
        activeTab: "cj",
        statusFilter: "all",
        unsubscribeLive: null,
        shortcutsBound: false,

        injectStyles() {

            const existing = document.getElementById(CONFIG.styleId);
            if (existing) existing.remove();

            const style = document.createElement("style");
            style.id = CONFIG.styleId;
            style.textContent = `
                #${CONFIG.containerId} {
                    width: 100%;
                    box-sizing: border-box;
                }
                #${CONFIG.containerId} *,
                #${CONFIG.containerId} *::before,
                #${CONFIG.containerId} *::after {
                    box-sizing: border-box;
                }
                .dakpro-admin {
                    background: ${CONFIG.theme.bgDark};
                    color: ${CONFIG.theme.textLight};
                    border: 1.5px solid ${CONFIG.theme.goldAmber};
                    border-radius: 18px;
                    padding: 18px;
                    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55);
                }
                .dakpro-header {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    background: ${CONFIG.theme.surfaceDark};
                    border: 1px solid rgba(250, 204, 21, 0.35);
                    border-radius: 14px;
                    padding: 12px 16px;
                }
                .dakpro-brand {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                .dakpro-logo {
                    width: 44px;
                    height: 44px;
                    border-radius: 999px;
                    background: linear-gradient(135deg, ${CONFIG.theme.goldBright}, ${CONFIG.theme.goldAmber});
                    color: ${CONFIG.theme.inkDark};
                    border: 2px solid ${CONFIG.theme.gold};
                    font-weight: 900;
                    font-size: 0.95rem;
                    display: grid;
                    place-items: center;
                }
                .dakpro-brand h2 {
                    margin: 0;
                    font-size: 1.05rem;
                    font-weight: 800;
                    color: ${CONFIG.theme.goldBright};
                }
                .dakpro-brand p {
                    margin: 2px 0 0;
                    font-size: 0.72rem;
                    font-weight: 700;
                    letter-spacing: 0.06em;
                    color: ${CONFIG.theme.textDim};
                }
                .dakpro-status {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 0.75rem;
                    font-weight: 700;
                    color: ${CONFIG.theme.goldBright};
                    background: ${CONFIG.theme.pillDark};
                    border: 1px solid ${CONFIG.theme.gold};
                    padding: 6px 12px;
                    border-radius: 999px;
                }
                .dakpro-status-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: ${CONFIG.theme.goldBright};
                }
                .dakpro-welcome {
                    margin: 16px 0;
                    background: ${CONFIG.theme.cardWhite};
                    color: ${CONFIG.theme.inkDark};
                    border: 2px solid ${CONFIG.theme.gold};
                    border-radius: 16px;
                    padding: 16px 18px;
                }
                .dakpro-welcome h1 {
                    margin: 0 0 4px;
                    font-size: 1.3rem;
                    font-weight: 800;
                    color: ${CONFIG.theme.inkDark};
                }
                .dakpro-welcome p {
                    margin: 0;
                    color: ${CONFIG.theme.inkMuted};
                    font-size: 0.88rem;
                }
                .dakpro-tabs {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 10px;
                    margin-bottom: 16px;
                }
                .dakpro-tabs button {
                    background: ${CONFIG.theme.pillDark};
                    color: ${CONFIG.theme.textLight};
                    border: 1px solid rgba(250, 204, 21, 0.45);
                    border-radius: 999px;
                    padding: 9px 16px;
                    font-weight: 700;
                    font-size: 0.82rem;
                    cursor: pointer;
                }
                .dakpro-tabs button.active {
                    background: linear-gradient(135deg, ${CONFIG.theme.goldBright}, ${CONFIG.theme.goldAmber});
                    color: ${CONFIG.theme.inkDark};
                    border-color: ${CONFIG.theme.goldBright};
                    font-weight: 800;
                }
                .dakpro-panel-box {
                    background: ${CONFIG.theme.cardWhite};
                    color: ${CONFIG.theme.inkDark};
                    border: 2px solid ${CONFIG.theme.gold};
                    border-radius: 16px;
                    padding: 16px;
                }
                .dakpro-section-header {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                    margin-bottom: 14px;
                }
                .dakpro-section-header h3 {
                    margin: 0;
                    font-size: 1.05rem;
                    font-weight: 800;
                    color: ${CONFIG.theme.inkDark};
                }
                .dakpro-section-header p {
                    margin: 3px 0 0;
                    color: ${CONFIG.theme.inkMuted};
                    font-size: 0.84rem;
                }
                .dakpro-toolbar {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: center;
                    gap: 8px;
                }
                .dakpro-select {
                    background: ${CONFIG.theme.cardSoft};
                    color: ${CONFIG.theme.inkDark};
                    border: 1px solid ${CONFIG.theme.goldAmber};
                    border-radius: 999px;
                    padding: 6px 12px;
                    font-size: 0.78rem;
                    font-weight: 700;
                    cursor: pointer;
                }
                .dakpro-refresh {
                    background: ${CONFIG.theme.pillDark};
                    color: ${CONFIG.theme.goldBright};
                    border: 1px solid ${CONFIG.theme.gold};
                    border-radius: 999px;
                    padding: 6px 12px;
                    font-size: 0.76rem;
                    font-weight: 800;
                    cursor: pointer;
                }
                .dakpro-counter {
                    background: ${CONFIG.theme.pillDark};
                    border: 1px solid ${CONFIG.theme.gold};
                    color: ${CONFIG.theme.goldBright};
                    padding: 5px 12px;
                    border-radius: 999px;
                    font-size: 0.76rem;
                    font-weight: 800;
                }
                .dakpro-table-wrapper {
                    width: 100%;
                    overflow-x: auto;
                    background: ${CONFIG.theme.cardSoft};
                    border: 1px solid #E5E7EB;
                    border-radius: 12px;
                }
                .dakpro-table-wrapper table {
                    width: 100%;
                    border-collapse: collapse;
                    min-width: 560px;
                }
                .dakpro-table-wrapper th,
                .dakpro-table-wrapper td {
                    padding: 11px 13px;
                    text-align: left;
                    border-bottom: 1px solid #E5E7EB;
                    font-size: 0.86rem;
                    color: ${CONFIG.theme.inkDark};
                }
                .dakpro-table-wrapper th {
                    background: ${CONFIG.theme.surfaceDark};
                    color: ${CONFIG.theme.goldBright};
                    font-size: 0.74rem;
                    font-weight: 800;
                    text-transform: uppercase;
                }
                .dakpro-money {
                    font-weight: 800;
                    color: ${CONFIG.theme.inkDark};
                    white-space: nowrap;
                }
                .dakpro-badge {
                    display: inline-block;
                    padding: 3px 10px;
                    border-radius: 999px;
                    font-size: 0.74rem;
                    font-weight: 700;
                }
                .dakpro-badge.pending {
                    background: #FEF3C7;
                    color: #92400E;
                    border: 1px solid ${CONFIG.theme.goldAmber};
                }
                .dakpro-badge.success {
                    background: #DCFCE7;
                    color: #166534;
                }
                .dakpro-badge.danger {
                    background: #FEE2E2;
                    color: #991B1B;
                }
                .dakpro-badge.neutral {
                    background: #F3F4F6;
                    color: #374151;
                }
                .dakpro-actions {
                    display: flex;
                    gap: 8px;
                }
                .dakpro-action,
                .dakpro-approve {
                    background: linear-gradient(135deg, ${CONFIG.theme.goldBright}, ${CONFIG.theme.goldAmber});
                    color: ${CONFIG.theme.inkDark};
                    border: 1px solid ${CONFIG.theme.goldAmber};
                    border-radius: 999px;
                    padding: 6px 13px;
                    font-weight: 800;
                    font-size: 0.74rem;
                    cursor: pointer;
                }
                .dakpro-reject {
                    background: ${CONFIG.theme.red};
                    color: ${CONFIG.theme.cardWhite};
                    border: none;
                    border-radius: 999px;
                    padding: 6px 13px;
                    font-weight: 800;
                    font-size: 0.74rem;
                    cursor: pointer;
                }
                .dakpro-muted {
                    color: ${CONFIG.theme.inkMuted};
                    font-size: 0.8rem;
                }
                .dakpro-empty,
                .dakpro-loading {
                    text-align: center;
                    padding: 24px 14px;
                    color: ${CONFIG.theme.inkDark};
                    font-weight: 600;
                }
                .dakpro-error {
                    background: #FEF2F2;
                    border: 1.5px solid ${CONFIG.theme.red};
                    color: #991B1B;
                    padding: 14px;
                    border-radius: 12px;
                    font-size: 0.88rem;
                    font-weight: 700;
                }
                .dakpro-footer {
                    display: flex;
                    justify-content: space-between;
                    flex-wrap: wrap;
                    gap: 8px;
                    margin-top: 16px;
                    padding-top: 12px;
                    border-top: 1px solid rgba(250, 204, 21, 0.25);
                    font-size: 0.75rem;
                    color: ${CONFIG.theme.textDim};
                }
                .dakpro-notification {
                    position: fixed;
                    bottom: 20px;
                    right: 20px;
                    z-index: 9999;
                    padding: 12px 16px;
                    border-radius: 999px;
                    background: ${CONFIG.theme.pillDark};
                    color: ${CONFIG.theme.goldBright};
                    border: 1.5px solid ${CONFIG.theme.gold};
                    font-size: 0.84rem;
                    font-weight: 700;
                }
            `;
            document.head.appendChild(style);
        },

        ensureContainer(customContainerId = null) {

            const targetId = customContainerId || CONFIG.containerId;
            let el = document.getElementById(targetId);

            if (!el && document.body) {
                el = document.createElement("div");
                el.id = targetId;
                document.body.appendChild(el);
            }

            return el;
        },

        bindShortcuts() {

            if (this.shortcutsBound) return;
            this.shortcutsBound = true;

            document.addEventListener("keydown", event => {
                if (!event.altKey) return;
                if (event.key === "1") this.selectTab("cj");
                if (event.key === "2") this.selectTab("vendors");
                if (event.key === "3") this.selectTab("couriers");
            });
        },

        selectTab(tab) {

            if (!this.container) return;
            this.container
                .querySelectorAll("[data-tab]")
                .forEach(item =>
                    item.classList.toggle("active", item.dataset.tab === tab)
                );
            this.openTab(tab);
        },

        stopWatch() {

            if (typeof this.unsubscribeLive === "function") {
                this.unsubscribeLive();
                this.unsubscribeLive = null;
            }
        },

        watchTab(tab = this.activeTab) {

            this.stopWatch();
            const path = tab === "cj"
                ? CONFIG.firebase.ordersPath
                : CONFIG.firebase.transactionsPath;

            this.unsubscribeLive = Utils.listen(path, () => {
                if (this.activeTab === tab) {
                    this.openTab(tab);
                }
            });
        },

        filterTransactionsList(transactions) {

            if (!this.statusFilter || this.statusFilter === "all") {
                return transactions;
            }
            return transactions.filter(item => item.status === this.statusFilter);
        },

        async init(customContainerId = null) {

            this.injectStyles();
            this.bindShortcuts();

            this.container = this.ensureContainer(customContainerId);

            if (!this.container) return;

            this.container.innerHTML = `
                <div class="dakpro-admin">
                    <div class="dakpro-panel-box">
                        <div class="dakpro-loading">
                            Vérification de la session administrateur...
                        </div>
                    </div>
                </div>
            `;

            try {

                await Security.checkAdmin();

                this.render();

                await this.loadDashboard();

            } catch (error) {

                this.render();

                const panel = document.getElementById(CONFIG.panelId);
                if (panel) {
                    panel.innerHTML = `
                        <div class="dakpro-error">
                            ${Utils.escapeHTML(error.message)}
                        </div>
                    `;
                }
            }
        },

        render() {

            this.container.innerHTML = `

                <div class="dakpro-admin">

                    <header class="dakpro-header">

                        <div class="dakpro-brand">

                            <div class="dakpro-logo">DE</div>

                            <div>
                                <h2>DAKPRO ÉLITE</h2>
                                <p>ADMINISTRATION FINANCIÈRE</p>
                            </div>

                        </div>

                        <div class="dakpro-status">
                            <span class="dakpro-status-dot"></span>
                            SYSTÈME ADMINISTRATEUR
                        </div>

                    </header>

                    <div class="dakpro-welcome">

                        <h1>Gestion des paiements</h1>

                        <p>
                            Gérez les transactions, les retraits
                            et les opérations CJ Dropshipping.
                        </p>

                    </div>

                    <nav class="dakpro-tabs">

                        <button data-tab="cj" class="${this.activeTab === "cj" ? "active" : ""}">
                            🛒 CJ DROPSHIPPING
                        </button>

                        <button data-tab="vendors" class="${this.activeTab === "vendors" ? "active" : ""}">
                            🏪 FINANCES VENDEURS
                        </button>

                        <button data-tab="couriers" class="${this.activeTab === "couriers" ? "active" : ""}">
                            🚚 FINANCES LIVREURS
                        </button>

                    </nav>

                    <section id="${CONFIG.panelId}" class="dakpro-panel-box">
                        <div class="dakpro-loading">
                            Chargement des données...
                        </div>
                    </section>

                    <footer class="dakpro-footer">
                        <span>© 2026 DAKPROÉLITE. Tous droits réservés.</span>
                        <span>ADMINISTRATION SÉCURISÉE</span>
                    </footer>

                </div>
            `;

            this.container
                .querySelectorAll("[data-tab]")
                .forEach(button => {

                    button.addEventListener("click", () => {

                        this.container
                            .querySelectorAll("[data-tab]")
                            .forEach(item =>
                                item.classList.remove("active")
                            );

                        button.classList.add("active");

                        this.openTab(button.dataset.tab);
                    });

                });
        },

        async loadDashboard() {

            await this.openTab(this.activeTab || "cj");
        },

        async openTab(tab) {

            this.activeTab = tab;

            const panel = document.getElementById(
                CONFIG.panelId
            );

            if (!panel) return;

            panel.innerHTML = `
                <div class="dakpro-loading">
                    Chargement...
                </div>
            `;

            try {

                if (tab === "cj") {
                    await this.renderCJ(panel);
                }

                if (tab === "vendors") {
                    await this.renderVendors(panel);
                }

                if (tab === "couriers") {
                    await this.renderCouriers(panel);
                }

            } catch (error) {

                panel.innerHTML = `
                    <div class="dakpro-error">
                        ${Utils.escapeHTML(error.message)}
                    </div>
                `;
            }
        },

        // ====================================================
        // CJ DROPSHIPPING
        // ====================================================

        async renderCJ(panel) {

            const orders = await CJ.getPendingOrders();

            panel.innerHTML = `

                <div class="dakpro-section-header">

                    <div>
                        <h3>Commandes CJ Dropshipping</h3>
                        <p>
                            Commandes payées en attente
                            de transmission.
                        </p>
                    </div>

                    <div class="dakpro-toolbar">
                        <button class="dakpro-refresh" data-refresh="cj">↻ ACTUALISER</button>
                        <div class="dakpro-counter">
                            ${orders.length} COMMANDES
                        </div>
                    </div>

                </div>

                <div class="dakpro-table-wrapper">

                    <table>

                        <thead>
                            <tr>
                                <th>COMMANDE</th>
                                <th>CLIENT</th>
                                <th>MONTANT CJ</th>
                                <th>STATUT</th>
                                <th>ACTION</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${orders.length
                                ? orders.map(order => `

                                    <tr>

                                        <td>
                                            ${Utils.escapeHTML(order.id)}
                                        </td>

                                        <td>
                                            ${Utils.escapeHTML(
                                                order.customerName ||
                                                "Non renseigné"
                                            )}
                                        </td>

                                        <td class="dakpro-money">
                                            ${Utils.formatMoney(
                                                CJ.calculateCost(order)
                                            )}
                                        </td>

                                        <td>
                                            <span class="dakpro-badge pending">
                                                ${Utils.escapeHTML(
                                                    order.cjStatus ||
                                                    "En attente"
                                                )}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                class="dakpro-action"
                                                data-cj-order="${Utils.escapeHTML(order.id)}"
                                            >
                                                TRANSMETTRE
                                            </button>
                                        </td>

                                    </tr>

                                `).join("")
                                : `
                                    <tr>
                                        <td colspan="5" class="dakpro-empty">
                                            Aucune commande en attente.
                                        </td>
                                    </tr>
                                `
                            }

                        </tbody>

                    </table>

                </div>
            `;

            const refreshBtn = panel.querySelector('[data-refresh="cj"]');
            if (refreshBtn) {
                refreshBtn.addEventListener("click", () => this.renderCJ(panel));
            }

            panel.querySelectorAll("[data-cj-order]")
                .forEach(button => {

                    button.addEventListener("click", async () => {

                        try {

                            button.disabled = true;

                            await CJ.transmitOrder(
                                button.dataset.cjOrder
                            );

                            await this.renderCJ(panel);

                        } catch (error) {

                            button.disabled = false;

                            Utils.notify(error.message, "error");
                        }

                    });

                });
        },

        // ====================================================
        // VENDEURS
        // ====================================================

        async renderVendors(panel) {

            const transactions =
                await Vendors.getTransactions();

            this.renderTransactions(
                panel,
                "Finances vendeurs",
                transactions,
                "vendor"
            );
        },

        // ====================================================
        // LIVREURS
        // ====================================================

        async renderCouriers(panel) {

            const transactions =
                await Couriers.getTransactions();

            this.renderTransactions(
                panel,
                "Finances livreurs",
                transactions,
                "courier"
            );
        },

        // ====================================================
        // TABLEAU DES TRANSACTIONS
        // ====================================================

        renderTransactions(panel, title, transactions, type) {

            const filtered = this.filterTransactionsList(transactions);

            panel.innerHTML = `

                <div class="dakpro-section-header">

                    <div>
                        <h3>${Utils.escapeHTML(title)}</h3>
                        <p>Suivi des demandes financières.</p>
                    </div>

                    <div class="dakpro-toolbar">
                        <select class="dakpro-select" data-filter-status>
                            <option value="all" ${this.statusFilter === "all" ? "selected" : ""}>Tous statuts</option>
                            <option value="pending" ${this.statusFilter === "pending" ? "selected" : ""}>En attente</option>
                            <option value="approved" ${this.statusFilter === "approved" ? "selected" : ""}>Validés</option>
                            <option value="rejected" ${this.statusFilter === "rejected" ? "selected" : ""}>Refusés</option>
                        </select>
                        <button class="dakpro-refresh" data-refresh="${type}">↻ ACTUALISER</button>
                        <div class="dakpro-counter">
                            ${filtered.length} TRANSACTIONS
                        </div>
                    </div>

                </div>

                <div class="dakpro-table-wrapper">

                    <table>

                        <thead>
                            <tr>
                                <th>RÉFÉRENCE</th>
                                <th>UTILISATEUR</th>
                                <th>MONTANT</th>
                                <th>OPÉRATION</th>
                                <th>STATUT</th>
                                <th>ACTIONS</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${filtered.length
                                ? filtered.map(transaction => `

                                    <tr>

                                        <td>
                                            ${Utils.escapeHTML(transaction.id)}
                                        </td>

                                        <td>
                                            ${Utils.escapeHTML(
                                                transaction.userId || "Inconnu"
                                            )}
                                        </td>

                                        <td class="dakpro-money">
                                            ${Utils.formatMoney(transaction.amount)}
                                        </td>

                                        <td>
                                            ${Utils.escapeHTML(
                                                transaction.operation || "Retrait"
                                            )}
                                        </td>

                                        <td>
                                            <span class="dakpro-badge ${
                                                transaction.status === "pending"
                                                    ? "pending"
                                                    : transaction.status === "approved" ||
                                                      transaction.status === "paid"
                                                        ? "success"
                                                        : transaction.status === "rejected"
                                                            ? "danger"
                                                            : "neutral"
                                            }">
                                                ${Utils.escapeHTML(
                                                    transaction.status || "Inconnu"
                                                )}
                                            </span>
                                        </td>

                                        <td>

                                            ${
                                                transaction.status === "pending"
                                                    ? `
                                                        <div class="dakpro-actions">

                                                            <button
                                                                class="dakpro-approve"
                                                                data-approve="${Utils.escapeHTML(transaction.id)}"
                                                            >
                                                                VALIDER
                                                            </button>

                                                            <button
                                                                class="dakpro-reject"
                                                                data-reject="${Utils.escapeHTML(transaction.id)}"
                                                            >
                                                                REFUSER
                                                            </button>

                                                        </div>
                                                    `
                                                    : `<span class="dakpro-muted">Aucune action</span>`
                                            }

                                        </td>

                                    </tr>

                                `).join("")
                                : `
                                    <tr>
                                        <td colspan="6" class="dakpro-empty">
                                            Aucune transaction disponible.
                                        </td>
                                    </tr>
                                `
                            }

                        </tbody>

                    </table>

                </div>
            `;

            const filterSelect = panel.querySelector("[data-filter-status]");
            if (filterSelect) {
                filterSelect.addEventListener("change", () => {
                    this.statusFilter = filterSelect.value;
                    this.renderTransactions(panel, title, transactions, type);
                });
            }

            const refreshBtn = panel.querySelector(`[data-refresh="${type}"]`);
            if (refreshBtn) {
                refreshBtn.addEventListener("click", () => {
                    this.openTab(type === "vendor" ? "vendors" : "couriers");
                });
            }

            panel.querySelectorAll("[data-approve]")
                .forEach(button => {

                    button.addEventListener("click", async () => {

                        try {

                            button.disabled = true;

                            if (type === "vendor") {
                                await Vendors.approveWithdrawal(
                                    button.dataset.approve
                                );
                            } else {
                                await Couriers.approveWithdrawal(
                                    button.dataset.approve
                                );
                            }

                            await this.openTab(
                                type === "vendor"
                                    ? "vendors"
                                    : "couriers"
                            );

                        } catch (error) {

                            button.disabled = false;

                            Utils.notify(error.message, "error");
                        }

                    });

                });

            panel.querySelectorAll("[data-reject]")
                .forEach(button => {

                    button.addEventListener("click", async () => {

                        try {

                            button.disabled = true;

                            if (type === "vendor") {
                                await Vendors.rejectWithdrawal(
                                    button.dataset.reject
                                );
                            } else {
                                await Couriers.rejectWithdrawal(
                                    button.dataset.reject
                                );
                            }

                            await this.openTab(
                                type === "vendor"
                                    ? "vendors"
                                    : "couriers"
                            );

                        } catch (error) {

                            button.disabled = false;

                            Utils.notify(error.message, "error");
                        }

                    });

                });

        }

    };


    // ========================================================
    // 9. EXPORTATION
    // ========================================================

    window.DakproAdminPaiements = {

        init: async (customContainerId = null) => {
            await Interface.init(customContainerId);
        },

        openTab: async (tab = "cj") => {
            await Interface.openTab(tab);
        },

        watchTab: (tab = null) => {
            Interface.watchTab(tab || Interface.activeTab);
        },

        stopWatch: () => {
            Interface.stopWatch();
        },

        CJ,
        Vendors,
        Couriers,
        Finance,
        Utils,
        Security,
        CONFIG

    };


    // ========================================================
    // 10. DÉMARRAGE
    // ========================================================

    const startModule = () => {
        window.DakproAdminPaiements.init();
    };

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            startModule
        );

    } else {

        startModule();

    }

})();
