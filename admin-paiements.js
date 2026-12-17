/* ============================================================
   FICHIER : admin-paiements.js
   APPLICATION : DAKPROELITE
   DESCRIPTION : Console Finance, Commandes & Traçabilité CJ
                 (API v2.0) — Acteurs : Fournisseur/CJ, Vendeur,
                 Livreur (sans travailleur). Retraits vendeurs/livreurs
                 (Confirmer / Approuver / Rejeter), toutes les
                 commandes avec coordonnées complètes & état CJ,
                 paiement manuel vers solde CJ & passerelles.
============================================================ */

import {
    getDatabase,
    ref,
    onValue,
    update,
    push,
    set
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const CJ_API_ENDPOINTS = {
    createOrderV2: '/api2.0/v1/shopping/order/createOrderV2',
    confirmOrder: '/api2.0/v1/shopping/order/confirmOrder',
    getOrderDetail: '/api2.0/v1/shopping/order/getOrderDetail',
    payBalanceV2: '/api2.0/v1/shopping/pay/payBalanceV2',
    trackInfo: '/api2.0/v1/logistic/trackInfo'
};

const GATEWAY_DEFINITIONS = [
    {
        key: 'moov',
        title: '📱 Moov Money',
        activeDefault: true,
        fields: [
            { id: 'nom_marchand', label: 'Nom Marchand', type: 'text', placeholder: 'Ex: DAKPROELITE MOOV', required: true },
            { id: 'numero_marchand', label: 'Code / ID Marchand', type: 'text', placeholder: 'Ex: 342612', required: true },
            { id: 'code_ussd', label: 'Syntaxe USSD', type: 'text', defaultValue: '*855*4*1*{NUMERO}*{MONTANT}#', required: true }
        ]
    },
    {
        key: 'mtn',
        title: '📱 MTN Mobile Money',
        activeDefault: true,
        fields: [
            { id: 'nom_marchand', label: 'Nom Marchand', type: 'text', placeholder: 'Ex: DAKPROELITE MTN', required: true },
            { id: 'numero_marchand', label: 'Numéro Marchand / Téléphone', type: 'text', placeholder: 'Ex: 0100000000', required: true },
            { id: 'code_ussd', label: 'Syntaxe USSD', type: 'text', defaultValue: '*139*8*{NUMERO}*{MONTANT}#', required: true }
        ]
    },
    {
        key: 'celtiis',
        title: '🔵 Celtiis Cash',
        activeDefault: true,
        fields: [
            { id: 'nom_marchand', label: 'Nom Marchand', type: 'text', placeholder: 'Ex: DAKPROELITE CELTIIS', required: true },
            { id: 'numero_marchand', label: 'Numéro Marchand / Téléphone', type: 'text', placeholder: 'Ex: 0140000000', required: true },
            { id: 'code_ussd', label: 'Syntaxe USSD', type: 'text', defaultValue: '*880*3*{NUMERO}*{MONTANT}#', required: true }
        ]
    },
    {
        key: 'orange',
        title: '🍊 Orange Money',
        activeDefault: true,
        fields: [
            { id: 'nom_marchand', label: 'Nom Marchand', type: 'text', placeholder: 'Ex: DAKPROELITE ORANGE', required: true },
            { id: 'numero_marchand', label: 'Numéro Marchand / Téléphone', type: 'text', placeholder: 'Ex: 00000000', required: true },
            { id: 'code_ussd', label: 'Syntaxe USSD', type: 'text', defaultValue: '#144*4*1*{NUMERO}*{MONTANT}#', required: true }
        ]
    },
    {
        key: 'wave',
        title: '🌊 Wave Money',
        activeDefault: true,
        fields: [
            { id: 'nom_marchand', label: 'Nom Marchand', type: 'text', placeholder: 'Ex: DAKPROELITE WAVE', required: true },
            { id: 'numero_marchand', label: 'Numéro Marchand', type: 'text', placeholder: 'Ex: +2290100000000', required: true },
            { id: 'lien_paiement', label: 'Lien QR / Pay Wave', type: 'text', placeholder: 'https://pay.wave.com/m/...', required: false }
        ]
    },
    {
        key: 'carte_bancaire',
        title: '💳 Carte / Aggrégateur API',
        activeDefault: false,
        fields: [
            { id: 'fournisseur', label: 'Fournisseur (FedaPay / KkiaPay / Stripe)', type: 'text', placeholder: 'Ex: FedaPay', required: false },
            { id: 'cle_publique', label: 'Clé Publique API', type: 'text', placeholder: 'pk_live_xxxxxxxxx', required: false }
        ]
    },
    {
        key: 'virement_bancaire',
        title: '🏛️ Virement / IBAN / RIB',
        activeDefault: false,
        fields: [
            { id: 'nom_banque', label: 'Nom de la Banque', type: 'text', placeholder: 'Ex: Ecobank / BOA', required: false },
            { id: 'titulaire', label: 'Titulaire du Compte', type: 'text', placeholder: 'Ex: DAKPROELITE SARL', required: false },
            { id: 'iban', label: 'IBAN / RIB', type: 'text', placeholder: 'BJ660 01001 0000000000 00', required: false }
        ]
    },
    {
        key: 'cash',
        title: '💵 Cash à la livraison',
        activeDefault: true,
        fields: [
            { id: 'instructions', label: 'Instructions au Client', type: 'text', defaultValue: 'Paiement en espèces directement au livreur à la réception.', required: true }
        ]
    }
];

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* Rôles autorisés uniquement : fournisseur | vendeur | livreur */
function normalizeRole(item) {
    const raw = String(
        item.role || item.type || item.categorie || item.profil || item.acteur || ''
    ).toLowerCase();

    if (raw.includes('cj') || raw.includes('fournisseur') || raw.includes('supplier') || raw.includes('dropship')) {
        return 'fournisseur';
    }
    if (raw.includes('livreur') || raw.includes('driver') || raw.includes('coursier') || raw.includes('delivery')) {
        return 'livreur';
    }
    return 'vendeur';
}

function getRoleMeta(roleKey) {
    if (roleKey === 'fournisseur') {
        return { label: '🏭 Fournisseur / CJdropshipping', badgeClass: 'role-supplier' };
    }
    if (roleKey === 'livreur') {
        return { label: '🛵 Livreur', badgeClass: 'role-driver' };
    }
    return { label: '🏪 Vendeur', badgeClass: 'role-seller' };
}

function extractCustomerCoords(ord) {
    const fullName =
        `${ord.nom || ord.prenomClient || ''} ${ord.prenom || ord.nomFamille || ''}`.trim() ||
        ord.clientNom ||
        ord.nomClient ||
        ord.customerName ||
        ord.nomUtilisateur ||
        'Client Sans Nom';

    const phone =
        ord.telephone ||
        ord.phone ||
        ord.contact ||
        ord.clientTelephone ||
        ord.shippingPhone ||
        'N/A';

    const email = ord.email || ord.clientEmail || ord.customerEmail || '';

    const address =
        ord.adresse ||
        ord.adresseLivraison ||
        ord.rue ||
        ord.quartier ||
        ord.shippingAddress ||
        'Adresse non renseignée';

    const city =
        ord.ville ||
        ord.city ||
        ord.shippingCity ||
        'Ville N/A';

    const country =
        ord.pays ||
        ord.country ||
        ord.shippingCountry ||
        'Bénin';

    return { fullName, phone, email, address, city, country };
}

function buildCjOrderPayload(orderId, ord, cfg) {
    const coords = extractCustomerCoords(ord);
    const payType = cfg.autoPayOrder ? 2 : 3;
    return {
        orderNumber: String(ord.orderNumber || orderId),
        shippingCustomerName: coords.fullName.slice(0, 50),
        shippingPhone: coords.phone.slice(0, 20),
        shippingCountryCode: String(ord.countryCode || ord.shippingCountryCode || 'BJ').slice(0, 20),
        shippingCountry: coords.country.slice(0, 50),
        shippingProvince: String(ord.region || ord.departement || ord.shippingProvince || coords.city).slice(0, 50),
        shippingCity: coords.city.slice(0, 50),
        shippingAddress: coords.address.slice(0, 500),
        logisticName: String(ord.logisticName || cfg.defaultLogistic || 'CJPacket').slice(0, 50),
        fromCountryCode: String(ord.fromCountryCode || cfg.fromCountryCode || 'CN').slice(0, 20),
        storeName: String(cfg.storeTag || '').trim() || undefined,
        payType,
        autoPreoccupyStock: !!cfg.autoPreoccupyStock,
        products: Array.isArray(ord.produits) ? ord.produits : (Array.isArray(ord.items) ? ord.items : [])
    };
}

function renderGatewaysHtml() {
    return GATEWAY_DEFINITIONS.map((gw) => {
        const inputsHtml = gw.fields.map((field) => {
            const inputId = `gw-${gw.key}-${field.id}`;
            const valAttr = field.defaultValue ? `value="${escapeHtml(field.defaultValue)}"` : '';
            const phAttr = field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '';
            const reqAttr = field.required ? 'required' : '';
            return `
                <div class="form-group">
                    <label for="${inputId}">${escapeHtml(field.label)}</label>
                    <input type="${field.type}" id="${inputId}" data-gw-key="${gw.key}" data-field-id="${field.id}" ${valAttr} ${phAttr} ${reqAttr}>
                </div>
            `;
        }).join('');

        return `
            <form id="form-gw-${gw.key}" data-gw-key="${gw.key}" class="cfg-card">
                <div>
                    <div class="cfg-card-title">
                        <span>${escapeHtml(gw.title)}</span>
                        <label class="switch">
                            <input type="checkbox" id="gw-${gw.key}-active" ${gw.activeDefault ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </div>
                    ${inputsHtml}
                </div>
                <button type="submit" class="btn-pub-section">🚀 Publier ${escapeHtml(gw.key.toUpperCase())}</button>
            </form>
        `;
    }).join('');
}

export async function init() {
    const container = document.getElementById('module-container');
    if (!container) return;

    const db = getDatabase();

    container.innerHTML = `
        <style>
            .pay-container { color: #f5f5f7; font-family: system-ui, -apple-system, sans-serif; padding: 16px; background: #0d0d11; border-radius: 12px; }
            .pay-title { color: #ffcc00; font-size: 17px; font-weight: 800; text-transform: uppercase; margin-bottom: 18px; border-left: 4px solid #ffcc00; padding-left: 10px; letter-spacing: 0.5px; }

            /* CARTES STATISTIQUES */
            .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 22px; }
            .stat-card { background: #13131a; border: 1px solid #282836; border-radius: 10px; padding: 14px; text-align: center; box-shadow: 0 4px 15px rgba(0,0,0,0.35); }
            .stat-card .num { font-size: 19px; font-weight: 900; margin-top: 6px; }
            .stat-card .lbl { font-size: 10px; color: #a1a1aa; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
            .col-gold { color: #ffcc00; }
            .col-green { color: #10b981; }
            .col-red { color: #ef4444; }
            .col-blue { color: #38bdf8; }
            .col-purple { color: #c084fc; }

            /* BLOCS OPÉRATIONS */
            .ops-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 15px; margin-bottom: 24px; }
            .ops-card { background: #13131a; border: 1px solid #282836; border-radius: 10px; padding: 15px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px; box-shadow: 0 4px 18px rgba(0,0,0,0.4); }
            .ops-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #282836; padding-bottom: 8px; }
            .ops-title { font-size: 12px; font-weight: 800; color: #ffcc00; text-transform: uppercase; }
            .ops-desc { font-size: 11px; color: #a1a1aa; line-height: 1.45; margin-top: 8px; }

            .pill { font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; background: rgba(16, 185, 129, 0.14); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.4); }
            .pill.off { background: rgba(239, 68, 68, 0.14); color: #ef4444; border-color: rgba(239, 68, 68, 0.4); }

            .toggle-stack { display: flex; flex-direction: column; gap: 7px; margin: 8px 0; }
            .toggle-row { display: flex; justify-content: space-between; align-items: center; font-size: 12px; background: #0d0d11; padding: 8px 10px; border-radius: 6px; border: 1px solid #1e1e2a; }

            .btn-gold { background: #ffcc00; color: #000; font-weight: 900; border: none; padding: 10px 12px; border-radius: 6px; cursor: pointer; font-size: 11px; text-transform: uppercase; width: 100%; transition: background 0.2s, transform 0.15s; }
            .btn-gold:hover { background: #ffe57f; transform: translateY(-1px); }
            .btn-green { background: #10b981; color: #04110b; font-weight: 900; border: none; padding: 10px 12px; border-radius: 6px; cursor: pointer; font-size: 11px; text-transform: uppercase; width: 100%; transition: filter 0.2s, transform 0.15s; }
            .btn-green:hover { filter: brightness(1.08); transform: translateY(-1px); }
            .btn-outline { background: transparent; color: #ffcc00; font-weight: 800; border: 1px solid #ffcc00; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 11px; text-transform: uppercase; width: 100%; transition: background 0.2s; }
            .btn-outline:hover { background: rgba(255, 204, 0, 0.12); }

            .log-box { background: #0d0d11; border: 1px solid #282836; border-radius: 8px; padding: 9px; font-family: monospace; font-size: 11px; color: #cbd5e1; max-height: 105px; overflow-y: auto; }
            .log-row { margin-bottom: 4px; border-bottom: 1px dashed #1c1c26; padding-bottom: 3px; }

            /* EN-TÊTE ET FILTRES */
            .pay-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 10px; background: #13131a; padding: 12px 15px; border-radius: 10px; border: 1px solid #282836; }
            .pay-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
            .pay-filter { background: #0d0d11; border: 1px solid #282836; color: #fff; padding: 8px 11px; border-radius: 6px; font-size: 12px; outline: none; }
            .pay-filter:focus { border-color: #ffcc00; }

            /* TABLEAUX */
            .pay-table-card { background: #13131a; border: 1px solid #282836; border-radius: 10px; padding: 14px; overflow-x: auto; margin-bottom: 26px; box-shadow: 0 4px 20px rgba(0,0,0,0.45); }
            table.pay-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 12px; }
            table.pay-table th { background: #0d0d11; color: #ffcc00; padding: 11px 9px; font-weight: 800; border-bottom: 2px solid #282836; text-transform: uppercase; font-size: 10px; white-space: nowrap; }
            table.pay-table td { padding: 11px 9px; border-bottom: 1px solid #1c1c26; vertical-align: middle; color: #f5f5f7; }
            table.pay-table tr:hover { background: rgba(255, 204, 0, 0.03); }

            /* BADGES RÔLE & STATUT */
            .role-badge { padding: 3px 7px; border-radius: 4px; font-size: 10px; font-weight: 800; display: inline-block; white-space: nowrap; }
            .role-supplier { background: rgba(56, 189, 248, 0.14); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
            .role-seller { background: rgba(192, 132, 252, 0.14); color: #c084fc; border: 1px solid rgba(192, 132, 252, 0.4); }
            .role-driver { background: rgba(251, 146, 60, 0.14); color: #fb923c; border: 1px solid rgba(251, 146, 60, 0.4); }

            .status-badge { padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: 800; text-transform: uppercase; display: inline-block; white-space: nowrap; }
            .status-attente { background: rgba(255, 204, 0, 0.15); color: #ffcc00; border: 1px solid #ffcc00; }
            .status-confirme { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid #38bdf8; }
            .status-paye { background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid #10b981; }
            .status-rejete { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid #ef4444; }

            /* BOUTONS D'ACTION */
            .action-group { display: flex; flex-wrap: wrap; gap: 5px; }
            .btn-act { padding: 5px 8px; border-radius: 4px; font-size: 10px; font-weight: 800; border: none; cursor: pointer; text-transform: uppercase; transition: transform 0.15s; white-space: nowrap; }
            .btn-act:hover { transform: translateY(-1px); }
            .btn-confirm { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border: 1px solid #38bdf8; }
            .btn-validate { background: #ffcc00; color: #000; }
            .btn-cj-send { background: #10b981; color: #04110b; }
            .btn-reject { background: rgba(239, 68, 68, 0.18); color: #ef4444; border: 1px solid #ef4444; }
            .btn-sync-sm { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border: 1px solid #38bdf8; padding: 5px 8px; border-radius: 4px; font-size: 10px; font-weight: 800; cursor: pointer; text-transform: uppercase; }

            .info-user { font-weight: 700; color: #fff; font-size: 12px; }
            .info-sub { color: #a1a1aa; font-size: 11px; margin-top: 2px; }
            .info-highlight { color: #ffcc00; font-weight: 700; }

            /* FORMULAIRES PASSERELLES */
            .cfg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(275px, 1fr)); gap: 14px; margin-top: 14px; }
            .cfg-card { background: #13131a; border: 1px solid #282836; border-radius: 10px; padding: 15px; display: flex; flex-direction: column; justify-content: space-between; }
            .cfg-card-title { font-size: 12px; font-weight: 800; color: #ffcc00; text-transform: uppercase; margin-bottom: 10px; border-bottom: 1px solid #282836; padding-bottom: 6px; display: flex; justify-content: space-between; align-items: center; }

            .form-group { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
            .form-group label { font-size: 10px; color: #a1a1aa; font-weight: 700; text-transform: uppercase; }
            .form-group input, .form-group select { background: #0d0d11; border: 1px solid #282836; color: #ffcc00; padding: 8px; border-radius: 6px; font-size: 12px; font-weight: 600; outline: none; }
            .form-group input:focus, .form-group select:focus { border-color: #ffcc00; }

            .switch { position: relative; display: inline-block; width: 34px; height: 18px; flex-shrink: 0; }
            .switch input { opacity: 0; width: 0; height: 0; }
            .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #282836; transition: .3s; border-radius: 18px; }
            .slider:before { position: absolute; content: ""; height: 12px; width: 12px; left: 3px; bottom: 3px; background-color: #fff; transition: .3s; border-radius: 50%; }
            input:checked + .slider { background-color: #ffcc00; }
            input:checked + .slider:before { transform: translateX(16px); background-color: #000; }

            .btn-pub-section { background: #ffcc00; color: #000; font-weight: 900; border: none; padding: 9px; border-radius: 6px; cursor: pointer; font-size: 11px; text-transform: uppercase; margin-top: 10px; width: 100%; transition: background 0.2s; }
            .btn-pub-section:hover { background: #ffe57f; }
            .section-separator { width: 100%; height: 1px; background: #282836; margin: 28px 0; }
        </style>

        <div class="pay-container">
            <div class="pay-title">💼 Centre Finance, Commandes &amp; Suivi CJ — DAKPRO ÉLITE</div>

            <!-- 1. INDICATEURS FINANCIERS & LOGISTIQUES -->
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="lbl">Retraits En Attente / Confirmés</div>
                    <div class="num col-gold" id="sum-attente">0 FCFA</div>
                </div>
                <div class="stat-card">
                    <div class="lbl">Total Approuvé / Payé</div>
                    <div class="num col-green" id="sum-valide">0 FCFA</div>
                </div>
                <div class="stat-card">
                    <div class="lbl">Total Rejeté</div>
                    <div class="num col-red" id="sum-rejete">0 FCFA</div>
                </div>
                <div class="stat-card">
                    <div class="lbl">Commandes En Marche / CJ</div>
                    <div class="num col-blue" id="sum-cj-active">0</div>
                </div>
                <div class="stat-card">
                    <div class="lbl">Colis Expédiés / Livrés</div>
                    <div class="num col-purple" id="sum-cj-shipped">0</div>
                </div>
            </div>

            <!-- 2. AUTOMATISATION CJDROPSHIPPING & RÈGLEMENT GROUPÉ VENDEURS / LIVREURS -->
            <div class="ops-grid">
                <div class="ops-card">
                    <div>
                        <div class="ops-header">
                            <span class="ops-title">🤖 CJdropshipping — Validation, Paiement Solde CJ &amp; Sync</span>
                            <span id="cj-badge-status" class="pill off">CONTRÔLE MANUEL</span>
                        </div>
                        <p class="ops-desc">
                            Validez et payez manuellement les commandes vers votre solde CJ (<strong>payType=2</strong> / <strong>payBalanceV2</strong>) et suivez lorsque CJ prépare ou met une commande en marche (<strong>My CJ &gt; Install App &gt; API &gt; Order Sync Setting</strong>).
                        </p>

                        <div class="toggle-stack">
                            <div class="toggle-row">
                                <span>Synchronisation Auto Commandes Payées</span>
                                <label class="switch"><input type="checkbox" id="cj-auto-sync"><span class="slider"></span></label>
                            </div>
                            <div class="toggle-row">
                                <span>Auto Pre-occupy Stock (Réservation)</span>
                                <label class="switch"><input type="checkbox" id="cj-auto-preoccupy" checked><span class="slider"></span></label>
                            </div>
                            <div class="toggle-row">
                                <span>Débit Direct Solde CJ (Paiement Manuel/Auto)</span>
                                <label class="switch"><input type="checkbox" id="cj-auto-pay" checked><span class="slider"></span></label>
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="cj-store-tag">Identifiant Boutique CJ / Store Name</label>
                            <input type="text" id="cj-store-tag" placeholder="Ex: DAKPROELITE_CJ_MAIN">
                        </div>
                        <div class="form-group">
                            <label for="cj-default-logistic">Transporteur Par Défaut (logisticName)</label>
                            <input type="text" id="cj-default-logistic" value="CJPacket" placeholder="Ex: CJPacket">
                        </div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 7px;">
                        <button type="button" id="btn-save-cj-config" class="btn-outline">💾 Enregistrer Paramètres CJ</button>
                        <button type="button" id="btn-run-cj-auto" class="btn-gold">⚡ Valider &amp; Payer Commandes CJ Prêtes</button>
                    </div>
                </div>

                <div class="ops-card">
                    <div>
                        <div class="ops-header">
                            <span class="ops-title">🏪🛵 Règlement Groupé Vendeurs, Livreurs &amp; Fournisseurs CJ</span>
                            <span id="batch-pending-pill" class="pill off">0 EN ATTENTE</span>
                        </div>
                        <p class="ops-desc">
                            Confirmez, approuvez ou rejetez les retraits des vendeurs et livreurs, ou approuvez en lot les demandes en attente selon la catégorie choisie.
                        </p>

                        <div class="form-group" style="margin-top: 8px;">
                            <label for="batch-scope">Catégorie à Approuver en Lot</label>
                            <select id="batch-scope">
                                <option value="sellers_drivers">Vendeurs &amp; Livreurs</option>
                                <option value="vendeur">Vendeurs uniquement</option>
                                <option value="livreur">Livreurs uniquement</option>
                                <option value="fournisseur">Fournisseurs / CJdropshipping uniquement</option>
                                <option value="all_pending">Tous les retraits en attente / confirmés</option>
                            </select>
                        </div>

                        <div class="form-group">
                            <label for="batch-ref">Référence du Lot (Optionnel)</label>
                            <input type="text" id="batch-ref" placeholder="Ex: LOT-RETRAIT-DAKPRO-01">
                        </div>

                        <div class="log-box" id="activity-log">
                            <div class="log-row">[Système] Console prête : Fournisseur/CJ, Vendeur &amp; Livreur.</div>
                        </div>
                    </div>

                    <button type="button" id="btn-pay-batch" class="btn-green">💸 Approuver le Lot Sélectionné</button>
                </div>
            </div>

            <!-- 3. TOUTES LES COMMANDES : COORDONNÉES COMPLÈTES ACHETEUR, ÉTAT CJ & CONFIRMATION -->
            <div class="pay-header">
                <div class="pay-title" style="font-size: 13px; margin: 0; border: none; padding: 0;">
                    📦 Toutes les Commandes — Coordonnées Acheteur, État CJ &amp; Confirmation
                </div>
                <div class="pay-filters">
                    <select id="cj-track-filter" class="pay-filter">
                        <option value="all">Toutes les commandes</option>
                        <option value="queued">À valider / En file</option>
                        <option value="prepared">Préparée par CJ</option>
                        <option value="in_progress">En marche / Payée CJ</option>
                        <option value="shipped">Expédiée / En transit</option>
                        <option value="delivered">Livrée</option>
                        <option value="confirmed_admin">Confirmée sur tableau de bord</option>
                    </select>
                    <button type="button" id="btn-sync-all-tracking" class="btn-sync-sm">🔄 Actualiser Tous les Colis CJ</button>
                </div>
            </div>

            <div class="pay-table-card">
                <table class="pay-table">
                    <thead>
                        <tr>
                            <th>Commande &amp; Produits</th>
                            <th>Coordonnées Complètes Acheteur</th>
                            <th>État CJ (Préparée / En Marche / Colis)</th>
                            <th>Confirmation Tableau de Bord</th>
                            <th>Actions (Confirmer / Payer CJ / Suivi)</th>
                        </tr>
                    </thead>
                    <tbody id="cj-tracking-body">
                        <tr>
                            <td colspan="5" style="text-align: center; color: #a1a1aa; padding: 18px;">Chargement de toutes les commandes...</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- 4. REGISTRE RETRAITS & RÈGLEMENTS : FOURNISSEUR / CJ, VENDEUR, LIVREUR -->
            <div class="pay-header">
                <div class="pay-title" style="font-size: 13px; margin: 0; border: none; padding: 0;">
                    💳 Retraits &amp; Règlements — Fournisseurs (CJ), Vendeurs &amp; Livreurs
                </div>
                <div class="pay-filters">
                    <select id="role-filter" class="pay-filter">
                        <option value="all">Tous les acteurs (CJ, Vendeur, Livreur)</option>
                        <option value="fournisseur">Fournisseur / CJdropshipping</option>
                        <option value="vendeur">Vendeur</option>
                        <option value="livreur">Livreur</option>
                    </select>
                    <select id="status-filter" class="pay-filter">
                        <option value="all">Tous les statuts</option>
                        <option value="en_attente">En attente</option>
                        <option value="confirme">Confirmé</option>
                        <option value="paye">Approuvé / Payé</option>
                        <option value="rejete">Rejeté</option>
                    </select>
                </div>
            </div>

            <div class="pay-table-card">
                <table class="pay-table">
                    <thead>
                        <tr>
                            <th>Acteur &amp; Rôle</th>
                            <th>Coordonnées &amp; Adresse</th>
                            <th>Moyen / Réf Paiement</th>
                            <th>Montant</th>
                            <th>Statut</th>
                            <th>Actions (Confirmer / Approuver / Rejeter)</th>
                        </tr>
                    </thead>
                    <tbody id="pay-list-body">
                        <tr>
                            <td colspan="6" style="text-align: center; color: #ffcc00; padding: 20px;">Chargement des demandes de retrait...</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="section-separator"></div>

            <!-- 5. CONFIGURATION UNIFIÉE DES PASSERELLES MARCHAND -->
            <div class="pay-title">⚙️ Configuration des Passerelles Marchand (DAKPRO ÉLITE)</div>
            <div class="cfg-grid">
                ${renderGatewaysHtml()}
            </div>
        </div>
    `;

    // -------------------------------------------------------------
    // JOURNAL D'ACTIVITÉ
    // -------------------------------------------------------------
    const logEl = document.getElementById('activity-log');
    function logEvent(msg) {
        if (!logEl) return;
        const time = new Date().toLocaleTimeString('fr-FR', { hour12: false });
        const row = document.createElement('div');
        row.className = 'log-row';
        row.textContent = `[${time}] ${msg}`;
        logEl.prepend(row);
    }

    // -------------------------------------------------------------
    // ÉLÉMENTS DU DOM & ÉTAT LOCAL
    // -------------------------------------------------------------
    const listBody = document.getElementById('pay-list-body');
    const trackingBody = document.getElementById('cj-tracking-body');
    const roleFilterEl = document.getElementById('role-filter');
    const statusFilterEl = document.getElementById('status-filter');
    const cjTrackFilterEl = document.getElementById('cj-track-filter');
    const sumAttenteEl = document.getElementById('sum-attente');
    const sumValideEl = document.getElementById('sum-valide');
    const sumRejeteEl = document.getElementById('sum-rejete');
    const sumCjActiveEl = document.getElementById('sum-cj-active');
    const sumCjShippedEl = document.getElementById('sum-cj-shipped');
    const batchPendingPillEl = document.getElementById('batch-pending-pill');

    const cjAutoSyncEl = document.getElementById('cj-auto-sync');
    const cjAutoPreoccupyEl = document.getElementById('cj-auto-preoccupy');
    const cjAutoPayEl = document.getElementById('cj-auto-pay');
    const cjStoreTagEl = document.getElementById('cj-store-tag');
    const cjDefaultLogisticEl = document.getElementById('cj-default-logistic');
    const cjBadgeStatusEl = document.getElementById('cj-badge-status');

    let payoutsData = {};
    let ordersData = {};
    let trackingData = {};
    let actionableEntries = [];
    let currentCjConfig = {
        autoSyncOrders: false,
        autoPreoccupyStock: true,
        autoPayOrder: true,
        storeTag: '',
        defaultLogistic: 'CJPacket'
    };

    // -------------------------------------------------------------
    // COMMANDES, COORDONNÉES ACHETEUR & ÉTAT CJ (PRÉPARÉE / EN MARCHE / COLIS)
    // -------------------------------------------------------------
    function getOrderCjCategory(orderId, ord) {
        const trk = trackingData[orderId] || {};
        const raw = String(
            trk.cjStatus || ord.cjStatus || ord.trackingStatus || ''
        ).toLowerCase();

        if (raw.includes('deliver') || raw.includes('livre')) return 'delivered';
        if (raw.includes('ship') || raw.includes('transit') || raw.includes('exped')) return 'shipped';
        if (raw.includes('marche') || raw.includes('progress') || raw.includes('process') || raw.includes('paid') || raw.includes('paye')) {
            return 'in_progress';
        }
        if (raw.includes('prepar') || raw.includes('preoccup') || raw.includes('create') || raw.includes('cree')) {
            return 'prepared';
        }
        if (ord.adminConfirmed === true || ord.confirmeAdmin === true) return 'confirmed_admin';
        return 'queued';
    }

    function renderCjTracking() {
        const filterVal = cjTrackFilterEl.value;
        const orderIds = Object.keys(ordersData);
        let activeCjCount = 0;
        let shippedOrDeliveredCount = 0;
        const rows = [];

        orderIds.forEach((orderId) => {
            const ord = ordersData[orderId];
            if (!ord || typeof ord !== 'object') return;

            const trk = trackingData[orderId] || {};
            const cat = getOrderCjCategory(orderId, ord);
            const isConfirmedDashboard = ord.adminConfirmed === true || ord.confirmeAdmin === true;

            if (cat === 'prepared' || cat === 'in_progress' || !!trk.cjOrderId || !!ord.cjOrderId) {
                activeCjCount += 1;
            }
            if (cat === 'shipped' || cat === 'delivered') {
                shippedOrDeliveredCount += 1;
            }

            if (filterVal === 'confirmed_admin' && !isConfirmedDashboard) return;
            if (filterVal !== 'all' && filterVal !== 'confirmed_admin' && cat !== filterVal) return;

            const coords = extractCustomerCoords(ord);
            const cjOrderId = trk.cjOrderId || ord.cjOrderId || 'Non envoyé à CJ';
            const logisticName = trk.logisticName || ord.logisticName || currentCjConfig.defaultLogistic || 'CJPacket';
            const trackingNumber = trk.trackingNumber || ord.trackingNumber || '—';
            const amountStr = `${Number.parseFloat(ord.montant || ord.total || ord.amount || 0).toLocaleString()} ${ord.devise || 'FCFA'}`;
            const itemsSummary = Array.isArray(ord.produits)
                ? `${ord.produits.length} article(s)`
                : (Array.isArray(ord.items) ? `${ord.items.length} article(s)` : (ord.produit || ord.article || 'Commande'));

            let cjBadgeClass = 'status-attente';
            let cjBadgeText = '⏳ En File / À Valider';
            if (cat === 'prepared') {
                cjBadgeClass = 'status-confirme';
                cjBadgeText = '🛠️ Préparée par CJ';
            } else if (cat === 'in_progress') {
                cjBadgeClass = 'status-confirme';
                cjBadgeText = '⚙️ En Marche / Payée CJ';
            } else if (cat === 'shipped') {
                cjBadgeClass = 'status-paye';
                cjBadgeText = '🚚 Colis Expédié';
            } else if (cat === 'delivered') {
                cjBadgeClass = 'status-paye';
                cjBadgeText = '📦 Livré';
            }

            const dashBadge = isConfirmedDashboard
                ? `<span class="status-badge status-paye">✅ Confirmée Tableau</span>`
                : `<span class="status-badge status-attente">⏳ À Confirmer</span>`;

            rows.push(`
                <tr>
                    <td>
                        <div class="info-user" style="font-family:monospace;">#${escapeHtml(orderId)}</div>
                        <div class="info-sub">${escapeHtml(itemsSummary)} · <span class="info-highlight">${escapeHtml(amountStr)}</span></div>
                    </td>
                    <td>
                        <div class="info-user">${escapeHtml(coords.fullName)}</div>
                        <div class="info-sub">📞 ${escapeHtml(coords.phone)}${coords.email ? ` · ✉️ ${escapeHtml(coords.email)}` : ''}</div>
                        <div class="info-sub">📍 ${escapeHtml(coords.address)} — <span class="info-highlight">${escapeHtml(coords.city)}</span> (${escapeHtml(coords.country)})</div>
                    </td>
                    <td>
                        <div style="margin-bottom:4px;"><span class="status-badge ${cjBadgeClass}">${cjBadgeText}</span></div>
                        <div class="info-sub" style="font-family:monospace;">CJ ID : ${escapeHtml(cjOrderId)}</div>
                        <div class="info-sub" style="font-family:monospace;">${escapeHtml(logisticName)} · Suivi : ${escapeHtml(trackingNumber)}</div>
                    </td>
                    <td>
                        ${dashBadge}
                        <div class="info-sub" style="font-family:monospace;">${escapeHtml(String(ord.adminConfirmedAt || trk.updatedAt || ord.createdAt || '—'))}</div>
                    </td>
                    <td>
                        <div class="action-group">
                            <button type="button" class="btn-act btn-confirm" data-cj-act="confirm_dashboard" data-order-id="${escapeHtml(orderId)}">Confirmer</button>
                            <button type="button" class="btn-act btn-cj-send" data-cj-act="pay_send" data-order-id="${escapeHtml(orderId)}">Payer &amp; Envoyer CJ</button>
                            <button type="button" class="btn-act btn-validate" data-cj-act="track_refresh" data-order-id="${escapeHtml(orderId)}">Suivi Colis</button>
                        </div>
                    </td>
                </tr>
            `);
        });

        sumCjActiveEl.innerText = String(activeCjCount);
        sumCjShippedEl.innerText = String(shippedOrDeliveredCount);

        if (rows.length === 0) {
            trackingBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#a1a1aa;padding:18px;">Aucune commande trouvée pour ce filtre.</td></tr>`;
        } else {
            trackingBody.innerHTML = rows.join('');
        }
    }

    cjTrackFilterEl.addEventListener('change', renderCjTracking);

    // -------------------------------------------------------------
    // REGISTRE RETRAITS : FOURNISSEUR / CJ, VENDEUR, LIVREUR
    // -------------------------------------------------------------
    function renderRegistry() {
        const selectedRole = roleFilterEl.value;
        const selectedStatus = statusFilterEl.value;

        let pendingTotal = 0;
        let paidTotal = 0;
        let rejectedTotal = 0;
        let actionablePendingCount = 0;
        let actionablePendingSum = 0;
        actionableEntries = [];

        const rows = [];
        const ids = Object.keys(payoutsData);

        ids.forEach((id) => {
            const item = payoutsData[id];
            if (!item || typeof item !== 'object') return;

            const roleKey = normalizeRole(item);
            const roleMeta = getRoleMeta(roleKey);
            const rawStatus = String(item.statut || item.status || 'en_attente').toLowerCase();
            const statusKey = rawStatus === 'valide' || rawStatus === 'approuve' ? 'paye' : rawStatus;
            const amount = Number.parseFloat(item.montant || item.total || item.amount || 0) || 0;
            const currency = item.devise || 'FCFA';

            if (statusKey === 'en_attente' || statusKey === 'pending' || statusKey === 'confirme') {
                pendingTotal += amount;
                actionablePendingCount += 1;
                actionablePendingSum += amount;
                actionableEntries.push({ id, roleKey, amount, currency, item });
            } else if (statusKey === 'paye') {
                paidTotal += amount;
            } else if (statusKey === 'rejete' || statusKey === 'refuse') {
                rejectedTotal += amount;
            }

            if (selectedRole !== 'all' && roleKey !== selectedRole) return;
            if (selectedStatus !== 'all' && statusKey !== selectedStatus) return;

            const fullName =
                `${item.nom || ''} ${item.prenom || ''}`.trim() ||
                item.nomFournisseur ||
                item.nomVendeur ||
                item.nomLivreur ||
                item.nomUtilisateur ||
                item.email ||
                'Acteur Sans Nom';

            const phone = item.telephone || item.phone || item.contact || 'N/A';
            const address = item.adresse || item.adresseLivraison || item.zone || 'Non renseignée';
            const city = item.ville || item.quartier || item.pays || 'N/A';
            const method = item.moyenPaiement || item.methodePaiement || item.gateway || 'Mobile Money';
            const refCode = item.numeroPaiement || item.iban || item.reference || item.cjOrderId || 'N/A';

            let badgeClass = 'status-attente';
            let badgeText = '⏳ En Attente';
            if (statusKey === 'confirme') {
                badgeClass = 'status-confirme';
                badgeText = '🔵 Confirmé';
            } else if (statusKey === 'paye') {
                badgeClass = 'status-paye';
                badgeText = '✅ Approuvé / Payé';
            } else if (statusKey === 'rejete' || statusKey === 'refuse') {
                badgeClass = 'status-rejete';
                badgeText = '❌ Rejeté';
            }

            const isActionable = statusKey !== 'paye' && statusKey !== 'rejete' && statusKey !== 'refuse';
            const cjBtnHtml = roleKey === 'fournisseur' && isActionable
                ? `<button type="button" class="btn-act btn-cj-send" data-act="cj_dispatch" data-id="${escapeHtml(id)}">Payer &amp; Envoyer CJ</button>`
                : '';

            const actionsHtml = isActionable
                ? `
                    <div class="action-group">
                        ${statusKey !== 'confirme' ? `<button type="button" class="btn-act btn-confirm" data-act="confirme" data-id="${escapeHtml(id)}">Confirmer</button>` : ''}
                        <button type="button" class="btn-act btn-validate" data-act="paye" data-id="${escapeHtml(id)}">Approuver</button>
                        ${cjBtnHtml}
                        <button type="button" class="btn-act btn-reject" data-act="rejete" data-id="${escapeHtml(id)}">Rejeter</button>
                    </div>
                `
                : `<span style="color:#a1a1aa;font-size:11px;">Clôturé</span>`;

            rows.push(`
                <tr>
                    <td>
                        <div class="info-user">${escapeHtml(fullName)}</div>
                        <div style="margin-top:4px;"><span class="role-badge ${roleMeta.badgeClass}">${escapeHtml(roleMeta.label)}</span></div>
                    </td>
                    <td>
                        <div class="info-user" style="font-size:11px;font-weight:500;">📞 ${escapeHtml(phone)}</div>
                        <div class="info-sub">📍 ${escapeHtml(address)} · <span class="info-highlight">${escapeHtml(city)}</span></div>
                    </td>
                    <td>
                        <div style="color:#ffcc00;font-weight:800;text-transform:uppercase;font-size:11px;">${escapeHtml(method)}</div>
                        <div class="info-sub" style="font-family:monospace;">${escapeHtml(refCode)}</div>
                    </td>
                    <td><strong style="color:#10b981;font-size:13px;">${amount.toLocaleString()} ${escapeHtml(currency)}</strong></td>
                    <td><span class="status-badge ${badgeClass}">${badgeText}</span></td>
                    <td>${actionsHtml}</td>
                </tr>
            `);
        });

        sumAttenteEl.innerText = `${pendingTotal.toLocaleString()} FCFA`;
        sumValideEl.innerText = `${paidTotal.toLocaleString()} FCFA`;
        sumRejeteEl.innerText = `${rejectedTotal.toLocaleString()} FCFA`;

        batchPendingPillEl.textContent = `${actionablePendingCount} EN ATTENTE (${actionablePendingSum.toLocaleString()} FCFA)`;
        batchPendingPillEl.classList.toggle('off', actionablePendingCount === 0);

        if (rows.length === 0) {
            listBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#a1a1aa;padding:20px;">Aucune demande ne correspond aux filtres sélectionnés.</td></tr>`;
        } else {
            listBody.innerHTML = rows.join('');
        }
    }

    roleFilterEl.addEventListener('change', renderRegistry);
    statusFilterEl.addEventListener('change', renderRegistry);

    onValue(ref(db, 'retraits'), (snapshot) => {
        payoutsData = snapshot.exists() ? snapshot.val() : {};
        renderRegistry();
    });

    onValue(ref(db, 'commandes'), (snapshot) => {
        ordersData = snapshot.exists() ? snapshot.val() : {};
        renderCjTracking();
    });

    onValue(ref(db, 'cj_tracking'), (snapshot) => {
        trackingData = snapshot.exists() ? snapshot.val() : {};
        renderCjTracking();
    });

    // Actions tableau commandes : Confirmer sur tableau de bord / Payer & Envoyer CJ / Suivi Colis
    trackingBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-cj-act]');
        if (!btn) return;

        const orderId = btn.getAttribute('data-order-id');
        const action = btn.getAttribute('data-cj-act');
        const ord = ordersData[orderId] || {};
        const nowIso = new Date().toISOString();

        if (action === 'confirm_dashboard') {
            if (!confirm(`Confirmer la commande #${orderId} sur le tableau de bord ?`)) return;
            try {
                await update(ref(db, `commandes/${orderId}`), {
                    adminConfirmed: true,
                    confirmeAdmin: true,
                    adminConfirmedAt: nowIso
                });
                logEvent(`Commande #${orderId} confirmée sur le tableau de bord.`);
                alert(`✅ Commande #${orderId} confirmée sur le tableau de bord.`);
            } catch (err) {
                alert(`❌ Erreur confirmation : ${err.message}`);
            }
            return;
        }

        if (action === 'pay_send') {
            if (!confirm(`Valider et payer la commande #${orderId} sur votre compte CJdropshipping ?`)) return;
            try {
                const payload = buildCjOrderPayload(orderId, ord, {
                    autoPayOrder: !!cjAutoPayEl.checked,
                    autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                    storeTag: cjStoreTagEl.value.trim(),
                    defaultLogistic: cjDefaultLogisticEl.value.trim() || 'CJPacket'
                });
                const qRef = push(ref(db, 'cj_automation_queue'));
                const updates = {};
                updates[`cj_automation_queue/${qRef.key}`] = {
                    orderId,
                    endpoint: CJ_API_ENDPOINTS.createOrderV2,
                    payBalanceEndpoint: CJ_API_ENDPOINTS.payBalanceV2,
                    payload,
                    manualApproval: true,
                    status: 'queued_for_dispatch',
                    createdAt: nowIso
                };
                updates[`commandes/${orderId}/cjStatus`] = 'queued';
                updates[`commandes/${orderId}/cjQueuedAt`] = nowIso;
                await update(ref(db), updates);
                logEvent(`Commande #${orderId} envoyée pour création & paiement solde CJ.`);
                alert(`⚡ Commande #${orderId} envoyée vers CJdropshipping.`);
            } catch (err) {
                alert(`❌ Erreur envoi CJ : ${err.message}`);
            }
            return;
        }

        if (action === 'track_refresh') {
            try {
                const trk = trackingData[orderId] || {};
                const syncRef = push(ref(db, 'cj_tracking_sync_queue'));
                await set(syncRef, {
                    orderId,
                    cjOrderId: trk.cjOrderId || ord.cjOrderId || null,
                    trackingNumber: trk.trackingNumber || ord.trackingNumber || null,
                    endpoint: CJ_API_ENDPOINTS.trackInfo,
                    requestedAt: nowIso
                });
                logEvent(`Demande de suivi colis CJ envoyée pour #${orderId}.`);
                alert(`🔄 Demande de suivi colis envoyée pour #${orderId}.`);
            } catch (err) {
                alert(`❌ Erreur suivi colis : ${err.message}`);
            }
        }
    });

    document.getElementById('btn-sync-all-tracking').addEventListener('click', async () => {
        const ids = Object.keys(ordersData);
        if (ids.length === 0) {
            alert('ℹ️ Aucune commande à synchroniser.');
            return;
        }
        try {
            const nowIso = new Date().toISOString();
            const syncRef = push(ref(db, 'cj_tracking_sync_queue'));
            await set(syncRef, {
                mode: 'all_orders',
                orderIds: ids,
                endpoint: CJ_API_ENDPOINTS.trackInfo,
                requestedAt: nowIso
            });
            logEvent(`Synchronisation globale du suivi colis lancée (${ids.length} commande(s)).`);
            alert(`🔄 Synchronisation du suivi colis lancée pour ${ids.length} commande(s).`);
        } catch (err) {
            alert(`❌ Erreur synchro globale : ${err.message}`);
        }
    });

    // Actions tableau retraits : Confirmer / Approuver / Payer & Envoyer CJ / Rejeter
    listBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;

        const id = btn.getAttribute('data-id');
        const act = btn.getAttribute('data-act');
        if (!id || !act) return;

        const nowIso = new Date().toISOString();

        if (act === 'cj_dispatch') {
            if (!confirm(`Valider et payer la ligne fournisseur/CJ "${id}" vers votre compte CJ ?`)) return;
            try {
                const item = payoutsData[id] || {};
                const queueRef = push(ref(db, 'cj_automation_queue'));
                const updates = {};
                updates[`cj_automation_queue/${queueRef.key}`] = {
                    sourcePayoutId: id,
                    orderId: item.orderId || item.commandeId || null,
                    endpoint: CJ_API_ENDPOINTS.createOrderV2,
                    payBalanceEndpoint: CJ_API_ENDPOINTS.payBalanceV2,
                    autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                    autoPayOrder: !!cjAutoPayEl.checked,
                    paymentMethod: 'CJ_BALANCE',
                    manualApproval: true,
                    status: 'queued_for_dispatch',
                    createdAt: nowIso
                };
                updates[`retraits/${id}/statut`] = 'confirme';
                updates[`retraits/${id}/cjAutoQueuedAt`] = nowIso;
                await update(ref(db), updates);
                logEvent(`Ligne CJ ${id} envoyée en file de paiement CJ.`);
                alert(`⚡ Ligne "${id}" envoyée vers CJdropshipping.`);
            } catch (err) {
                alert(`❌ Erreur envoi CJ : ${err.message}`);
            }
            return;
        }

        const labels = {
            confirme: 'CONFIRMER',
            paye: 'APPROUVER et MARQUER PAYÉ',
            rejete: 'REJETER'
        };

        if (!confirm(`Voulez-vous vraiment ${labels[act] || act} la demande "${id}" ?`)) return;

        try {
            const patch = {
                statut: act,
                updatedAt: nowIso
            };
            if (act === 'confirme') patch.confirmedAt = nowIso;
            if (act === 'paye') {
                patch.approvedAt = nowIso;
                patch.processedAt = nowIso;
            }
            if (act === 'rejete') {
                patch.rejectedAt = nowIso;
                patch.processedAt = nowIso;
            }

            await update(ref(db, `retraits/${id}`), patch);
            logEvent(`Demande ${id} → statut "${act}".`);
            alert(`✅ Demande mise à jour : ${act.toUpperCase()}`);
        } catch (err) {
            alert(`❌ Erreur mise à jour : ${err.message}`);
        }
    });

    // -------------------------------------------------------------
    // APPROBATION GROUPÉE VENDEURS / LIVREURS / FOURNISSEURS
    // -------------------------------------------------------------
    const btnPayBatch = document.getElementById('btn-pay-batch');
    const batchScopeEl = document.getElementById('batch-scope');
    const batchRefEl = document.getElementById('batch-ref');

    btnPayBatch.addEventListener('click', async () => {
        const scope = batchScopeEl.value;
        const batchRef = (batchRefEl.value || '').trim() || `LOT-${Date.now()}`;

        const targets = actionableEntries.filter(({ roleKey }) => {
            if (scope === 'fournisseur') return roleKey === 'fournisseur';
            if (scope === 'vendeur') return roleKey === 'vendeur';
            if (scope === 'livreur') return roleKey === 'livreur';
            if (scope === 'sellers_drivers') return roleKey === 'vendeur' || roleKey === 'livreur';
            return true;
        });

        if (targets.length === 0) {
            alert('ℹ️ Aucune demande en attente pour cette catégorie.');
            return;
        }

        const totalAmount = targets.reduce((sum, entry) => sum + entry.amount, 0);
        const ok = confirm(
            `Approuver en lot ${targets.length} demande(s) pour ${totalAmount.toLocaleString()} FCFA ?\nRéférence lot : ${batchRef}`
        );
        if (!ok) return;

        try {
            const nowIso = new Date().toISOString();
            const updates = {};
            const batchLogRef = push(ref(db, 'paiements_groupes'));

            targets.forEach(({ id }) => {
                updates[`retraits/${id}/statut`] = 'paye';
                updates[`retraits/${id}/approvedAt`] = nowIso;
                updates[`retraits/${id}/processedAt`] = nowIso;
                updates[`retraits/${id}/batchReference`] = batchRef;
                updates[`retraits/${id}/paidViaBatch`] = true;
            });

            updates[`paiements_groupes/${batchLogRef.key}`] = {
                batchReference: batchRef,
                scope,
                count: targets.length,
                totalAmount,
                currency: 'FCFA',
                createdAt: nowIso
            };

            await update(ref(db), updates);
            logEvent(`Lot ${batchRef} approuvé : ${targets.length} règlement(s) (${totalAmount.toLocaleString()} FCFA).`);
            alert(`✅ Lot approuvé : ${targets.length} règlement(s) validé(s).`);
        } catch (err) {
            alert(`❌ Erreur approbation groupée : ${err.message}`);
        }
    });

    // -------------------------------------------------------------
    // CONFIGURATION & ENVOI COMMANDES CJDROPSHIPPING
    // -------------------------------------------------------------
    function syncCjBadge() {
        const active = !!cjAutoSyncEl.checked;
        cjBadgeStatusEl.textContent = active ? 'AUTO SYNC ACTIF' : 'CONTRÔLE MANUEL';
        cjBadgeStatusEl.classList.toggle('off', !active);
    }

    cjAutoSyncEl.addEventListener('change', syncCjBadge);

    onValue(ref(db, 'configuration/cj_automation'), (snapshot) => {
        if (!snapshot.exists()) return;
        const cfg = snapshot.val();
        currentCjConfig = { ...currentCjConfig, ...cfg };
        cjAutoSyncEl.checked = !!cfg.autoSyncOrders;
        cjAutoPreoccupyEl.checked = cfg.autoPreoccupyStock !== false;
        cjAutoPayEl.checked = cfg.autoPayOrder !== false;
        if (cfg.storeTag) cjStoreTagEl.value = cfg.storeTag;
        if (cfg.defaultLogistic) cjDefaultLogisticEl.value = cfg.defaultLogistic;
        syncCjBadge();
    });

    document.getElementById('btn-save-cj-config').addEventListener('click', async () => {
        try {
            const payload = {
                autoSyncOrders: !!cjAutoSyncEl.checked,
                autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                autoPayOrder: !!cjAutoPayEl.checked,
                paymentSource: 'CJ_ACCOUNT_BALANCE',
                storeTag: (cjStoreTagEl.value || '').trim() || 'DAKPROELITE_CJ',
                defaultLogistic: (cjDefaultLogisticEl.value || '').trim() || 'CJPacket',
                updatedAt: new Date().toISOString()
            };
            currentCjConfig = { ...currentCjConfig, ...payload };
            await set(ref(db, 'configuration/cj_automation'), payload);
            syncCjBadge();
            logEvent('Configuration CJdropshipping enregistrée.');
            alert('✅ Paramètres CJdropshipping enregistrés !');
        } catch (err) {
            alert(`❌ Erreur sauvegarde CJ : ${err.message}`);
        }
    });

    document.getElementById('btn-run-cj-auto').addEventListener('click', async () => {
        const eligibleOrders = Object.entries(ordersData).filter(([, ord]) => {
            if (!ord || typeof ord !== 'object') return false;
            const paid = ord.paye === true || ord.statutPaiement === 'paye' || ord.paymentStatus === 'paid';
            const sent = !!ord.cjOrderId || ord.cjStatus === 'sent' || ord.cjStatus === 'queued';
            return paid && !sent;
        });

        if (eligibleOrders.length === 0) {
            alert('ℹ️ Aucune commande payée en attente d\'envoi vers CJdropshipping.');
            return;
        }

        if (!confirm(`Valider et envoyer ${eligibleOrders.length} commande(s) vers CJdropshipping (paiement solde CJ : ${cjAutoPayEl.checked ? 'Oui' : 'Non'}) ?`)) {
            return;
        }

        try {
            const nowIso = new Date().toISOString();
            const updates = {};
            const queueRef = push(ref(db, 'cj_automation_queue'));

            const payloads = eligibleOrders.map(([orderId, ord]) =>
                buildCjOrderPayload(orderId, ord, {
                    autoPayOrder: !!cjAutoPayEl.checked,
                    autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                    storeTag: cjStoreTagEl.value.trim(),
                    defaultLogistic: cjDefaultLogisticEl.value.trim() || 'CJPacket'
                })
            );

            updates[`cj_automation_queue/${queueRef.key}`] = {
                triggeredAt: nowIso,
                endpoint: CJ_API_ENDPOINTS.createOrderV2,
                payBalanceEndpoint: CJ_API_ENDPOINTS.payBalanceV2,
                storeTag: (cjStoreTagEl.value || '').trim() || 'DAKPROELITE_CJ',
                autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                autoPayOrder: !!cjAutoPayEl.checked,
                paymentMethod: 'CJ_BALANCE',
                manualApproval: true,
                ordersCount: eligibleOrders.length,
                orderIds: eligibleOrders.map(([orderId]) => orderId),
                payloads,
                status: 'queued_for_dispatch'
            };

            eligibleOrders.forEach(([orderId]) => {
                updates[`commandes/${orderId}/cjStatus`] = 'queued';
                updates[`commandes/${orderId}/cjQueuedAt`] = nowIso;
            });

            await update(ref(db), updates);
            logEvent(`${eligibleOrders.length} commande(s) validée(s) & envoyée(s) en file CJ.`);
            alert(`⚡ ${eligibleOrders.length} commande(s) envoyée(s) vers CJdropshipping.`);
        } catch (err) {
            alert(`❌ Erreur envoi commandes CJ : ${err.message}`);
        }
    });

    // -------------------------------------------------------------
    // CONFIGURATION UNIFIÉE DES PASSERELLES (SANS RÉPÉTITION)
    // -------------------------------------------------------------
    onValue(ref(db, 'configuration'), (snapshot) => {
        if (!snapshot.exists()) return;
        const cfg = snapshot.val();
        const gateways = cfg.paiements || cfg.paiement || {};

        GATEWAY_DEFINITIONS.forEach((gw) => {
            const saved = gateways[gw.key];
            if (!saved) return;

            const activeInput = document.getElementById(`gw-${gw.key}-active`);
            if (activeInput) activeInput.checked = !!saved.actif;

            gw.fields.forEach((field) => {
                const el = document.getElementById(`gw-${gw.key}-${field.id}`);
                if (el && saved[field.id] !== undefined && saved[field.id] !== null) {
                    el.value = saved[field.id];
                }
            });
        });
    });

    GATEWAY_DEFINITIONS.forEach((gw) => {
        const form = document.getElementById(`form-gw-${gw.key}`);
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const activeInput = document.getElementById(`gw-${gw.key}-active`);
            const dataObj = {
                actif: !!(activeInput && activeInput.checked),
                updatedAt: new Date().toISOString()
            };

            gw.fields.forEach((field) => {
                const el = document.getElementById(`gw-${gw.key}-${field.id}`);
                dataObj[field.id] = el ? el.value.trim() : '';
            });

            try {
                const updates = {};
                updates[`configuration/paiements/${gw.key}`] = dataObj;
                updates[`configuration/paiement/${gw.key}`] = dataObj;
                await update(ref(db), updates);
                logEvent(`Passerelle ${gw.key.toUpperCase()} enregistrée.`);
                alert(`✅ Passerelle ${gw.key.toUpperCase()} publiée avec succès !`);
            } catch (err) {
                alert(`❌ Erreur publication ${gw.key} : ${err.message}`);
            }
        });
    });
}
