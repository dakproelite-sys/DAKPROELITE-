/**
 * ============================================================
 * DAKPRO ÉLITE — ADMINISTRATION DES PAIEMENTS
 * Fichier : admin-paiements.js
 * Version : 3.0.0
 * Firebase Realtime Database
 * DESIGN : NOIR & OR
 * ============================================================
 */

import {
    db,
    auth,
    ref,
    get,
    set,
    push,
    update,
    onValue,
    runTransaction
} from "./firebase-config.js";

(function () {
    "use strict";

    // ========================================================
    // 1. CONFIGURATION
    // ========================================================

    const CONFIG = {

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
            black: "#080808",
            gold: "#D4AF37",
            goldLight: "#FFD700",
            white: "#FFFFFF",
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
                ? amount.toLocaleString("fr-FR") + " FCFA"
                : "0 FCFA";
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

            const box = document.createElement("div");

            box.className =
                "dakpro-notification dakpro-" + type;

            box.textContent = message;

            document.body.appendChild(box);

            setTimeout(() => box.remove(), 4500);
        },

        async confirm(message) {

            return window.confirm(message);
        },

        async read(path) {

            const snapshot = await get(ref(db, path));

            return snapshot.exists()
                ? snapshot.val()
                : {};
        },

        async write(path, data) {

            return set(ref(db, path), data);
        },

        async update(path, data) {

            return update(ref(db, path), data);
        },

        listen(path, callback) {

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

        async checkAdmin() {

            const user = auth.currentUser;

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
                    transaction.type === "vendor"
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
                    transaction.type === "courier"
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
    // 8. INTERFACE ADMINISTRATION
    // ========================================================

    const Interface = {

        container: null,

        async init() {

            this.container = document.getElementById(
                "admin-paiements"
            );

            if (!this.container) return;

            try {

                await Security.checkAdmin();

                this.render();

                await this.loadDashboard();

            } catch (error) {

                this.container.innerHTML = `
                    <div class="dakpro-error">
                        ${Utils.escapeHTML(error.message)}
                    </div>
                `;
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

                        <button data-tab="cj" class="active">
                            🛒 CJ DROPSHIPPING
                        </button>

                        <button data-tab="vendors">
                            🏪 FINANCES VENDEURS
                        </button>

                        <button data-tab="couriers">
                            🚚 FINANCES LIVREURS
                        </button>

                    </nav>

                    <section id="dakpro-panel">
                        <div class="dakpro-loading">
                            Chargement des données...
                        </div>
                    </section>

                    <footer class="dakpro-footer">
                        <span>DAKPRO ÉLITE</span>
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

            this.openTab("cj");
        },

        async loadDashboard() {

            await this.openTab("cj");
        },

        async openTab(tab) {

            const panel = document.getElementById(
                "dakpro-panel"
            );

            if (!panel) return;

            panel.innerHTML = `
                <div class="dakpro-loading">
                    <div class="dakpro-spinner"></div>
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

                    <div class="dakpro-counter">
                        ${orders.length} COMMANDES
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

            panel.innerHTML = `

                <div class="dakpro-section-header">

                    <div>
                        <h3>${Utils.escapeHTML(title)}</h3>
                        <p>Suivi des demandes financières.</p>
                    </div>

                    <div class="dakpro-counter">
                        ${transactions.length} TRANSACTIONS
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

                            ${transactions.length
                                ? transactions.map(transaction => `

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

        init: async () => {
            await Interface.init();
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

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            () => window.DakproAdminPaiements.init()
        );

    } else {

        window.DakproAdminPaiements.init();

    }

})();