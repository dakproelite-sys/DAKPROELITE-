/* ============================================================
   FICHIER : admin-paiements.js
   APPLICATION : DAKPROELITE
   DESCRIPTION : Console Finance, Commandes & Traçabilité CJ
                 (Backend Vercel + Firebase RTDB léger + R2) —
                 Acteurs : Fournisseur/CJ, Vendeur, Livreur.
============================================================ */

import {
    getDatabase,
    ref,
    onValue,
    update,
    push,
    set
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const DEFAULT_CJ_BACKEND_URL = 'https://dakpro-cj-backend-yei5.vercel.app';
const DEFAULT_R2_BUCKET = 'dakproelite-stockage';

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

function sanitizeKey(value) {
    return String(value || 'item').replace(/[.#$[\]/]/g, '_');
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

    const zip = ord.zip || ord.codePostal || ord.postalCode || '';
    const province = ord.region || ord.departement || ord.shippingProvince || city;

    return { fullName, phone, email, address, city, country, zip, province };
}

function normalizeOrderItems(ord) {
    const rawList = Array.isArray(ord.produits) ? ord.produits : (Array.isArray(ord.items) ? ord.items : []);
    return rawList.map((it) => ({
        vid: it.vid || it.variantId || '',
        sku: it.sku || it.variantSku || '',
        productId: it.productId || it.pid || null,
        quantity: Math.max(1, parseInt(it.quantity || it.qty || 1, 10) || 1),
        size: it.size || it.taille || it.variantKey || '',
        imageUrl: it.imageUrl || it.image || it.photo || '',
        wholesaleTiers: Array.isArray(it.wholesaleTiers) ? it.wholesaleTiers : []
    }));
}

function extractOrderImageUrl(ord) {
    const items = normalizeOrderItems(ord);
    return (
        ord.imageCommandeUrl ||
        ord.orderImageUrl ||
        ord.preuveUrl ||
        ord.image ||
        items.find(i => i.imageUrl)?.imageUrl ||
        ''
    );
}

function buildCjOrderPayload(orderId, ord, cfg) {
    const coords = extractCustomerCoords(ord);
    const orderImageUrl = extractOrderImageUrl(ord);
    return {
        orderNumber: String(ord.orderNumber || orderId),
        autoPay: !!cfg.autoPayOrder,
        logisticName: String(ord.logisticName || cfg.defaultLogistic || 'CJPacket').trim(),
        fromCountryCode: String(ord.fromCountryCode || cfg.fromCountryCode || 'CN').toUpperCase(),
        orderImageUrl,
        remark: String(cfg.storeTag || '').trim()
            ? `DAKPRO ÉLITE (${String(cfg.storeTag).trim()}) - #${orderId}`
            : `DAKPRO ÉLITE - #${orderId}`,
        shippingAddress: {
            customerName: coords.fullName.slice(0, 80),
            phone: coords.phone.slice(0, 30),
            email: coords.email,
            countryCode: String(ord.countryCode || ord.shippingCountryCode || 'BJ').toUpperCase().slice(0, 10),
            country: coords.country.slice(0, 60),
            province: coords.province.slice(0, 60),
            city: coords.city.slice(0, 60),
            address: coords.address.slice(0, 500),
            zip: coords.zip.slice(0, 20)
        },
        items: normalizeOrderItems(ord)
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

            .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 22px; }
            .stat-card { background: #13131a; border: 1px solid #282836; border-radius: 10px; padding: 14px; text-align: center; box-shadow: 0 4px 15px rgba(0,0,0,0.35); }
            .stat-card .num { font-size: 19px; font-weight: 900; margin-top: 6px; }
            .stat-card .lbl { font-size: 10px; color: #a1a1aa; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
            .col-gold { color: #ffcc00; }
            .col-green { color: #10b981; }
            .col-red { color: #ef4444; }
            .col-blue { color: #38bdf8; }
            .col-purple { color: #c084fc; }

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

            .log-box { background: #0d0d11; border: 1px solid #282836; border-radius: 8px; padding: 9px; font-family: monospace; font-size: 11px; color: #cbd5e1; max-height: 115px; overflow-y: auto; }
            .log-row { margin-bottom: 4px; border-bottom: 1px dashed #1c1c26; padding-bottom: 3px; }

            .pay-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 10px; background: #13131a; padding: 12px 15px; border-radius: 10px; border: 1px solid #282836; }
            .pay-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
            .pay-filter { background: #0d0d11; border: 1px solid #282836; color: #fff; padding: 8px 11px; border-radius: 6px; font-size: 12px; outline: none; }
            .pay-filter:focus { border-color: #ffcc00; }

            .pay-table-card { background: #13131a; border: 1px solid #282836; border-radius: 10px; padding: 14px; overflow-x: auto; margin-bottom: 26px; box-shadow: 0 4px 20px rgba(0,0,0,0.45); }
            table.pay-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 12px; }
            table.pay-table th { background: #0d0d11; color: #ffcc00; padding: 11px 9px; font-weight: 800; border-bottom: 2px solid #282836; text-transform: uppercase; font-size: 10px; white-space: nowrap; }
            table.pay-table td { padding: 11px 9px; border-bottom: 1px solid #1c1c26; vertical-align: middle; color: #f5f5f7; }
            table.pay-table tr:hover { background: rgba(255, 204, 0, 0.03); }

            .role-badge { padding: 3px 7px; border-radius: 4px; font-size: 10px; font-weight: 800; display: inline-block; white-space: nowrap; }
            .role-supplier { background: rgba(56, 189, 248, 0.14); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
            .role-seller { background: rgba(192, 132, 252, 0.14); color: #c084fc; border: 1px solid rgba(192, 132, 252, 0.4); }
            .role-driver { background: rgba(251, 146, 60, 0.14); color: #fb923c; border: 1px solid rgba(251, 146, 60, 0.4); }

            .status-badge { padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: 800; text-transform: uppercase; display: inline-block; white-space: nowrap; }
            .status-attente { background: rgba(255, 204, 0, 0.15); color: #ffcc00; border: 1px solid #ffcc00; }
            .status-confirme { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid #38bdf8; }
            .status-paye { background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid #10b981; }
            .status-rejete { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid #ef4444; }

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

            .trace-drawer { background: #13131a; border: 1px solid #ffcc00; border-radius: 10px; padding: 14px; margin-bottom: 22px; display: none; }
            .trace-drawer.open { display: block; }
            .trace-pre { background: #0d0d11; border: 1px solid #282836; border-radius: 8px; padding: 10px; font-family: monospace; font-size: 11px; color: #e2e8f0; max-height: 240px; overflow: auto; white-space: pre-wrap; }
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

            <!-- 2. AUTOMATISATION CJDROPSHIPPING, R2 & RÈGLEMENT GROUPÉ -->
            <div class="ops-grid">
                <div class="ops-card">
                    <div>
                        <div class="ops-header">
                            <span class="ops-title">🤖 CJdropshipping + Cloudflare R2 + Paiements</span>
                            <span id="cj-badge-status" class="pill off">CONTRÔLE MANUEL</span>
                        </div>
                        <p class="ops-desc">
                            Écrit un index léger dans Firebase RTDB (<strong>paiements</strong>) et archive les payloads/preuves lourds sur <strong>Cloudflare R2</strong>.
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
                                <span>Paiement Automatique Solde CJ (autoPay)</span>
                                <label class="switch"><input type="checkbox" id="cj-auto-pay" checked><span class="slider"></span></label>
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="cj-backend-url">URL Backend Vercel CJ</label>
                            <input type="text" id="cj-backend-url" value="${escapeHtml(DEFAULT_CJ_BACKEND_URL)}" placeholder="https://dakpro-cj-backend-yei5.vercel.app">
                        </div>
                        <div class="form-group">
                            <label for="r2-bucket-name">Bucket Cloudflare R2</label>
                            <input type="text" id="r2-bucket-name" value="${escapeHtml(DEFAULT_R2_BUCKET)}" placeholder="dakproelite-stockage">
                        </div>
                        <div class="form-group">
                            <label for="r2-archive-endpoint">Endpoint Archivage R2 (Optionnel)</label>
                            <input type="text" id="r2-archive-endpoint" placeholder="https://dakpro-cj-backend-yei5.vercel.app/api/r2-archive">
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
                        <button type="button" id="btn-save-cj-config" class="btn-outline">💾 Enregistrer Paramètres CJ &amp; R2</button>
                        <button type="button" id="btn-run-cj-auto" class="btn-gold">⚡ Valider &amp; Envoyer Commandes CJ Prêtes</button>
                    </div>
                </div>

                <div class="ops-card">
                    <div>
                        <div class="ops-header">
                            <span class="ops-title">🏪🛵 Règlement Groupé &amp; Validation Paiement</span>
                            <span id="batch-pending-pill" class="pill off">0 EN ATTENTE</span>
                        </div>
                        <p class="ops-desc">
                            Confirmez, approuvez ou rejetez les retraits, ou enregistrez directement un paiement validé par votre passerelle (FedaPay / Mobile Money).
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
                            <label for="batch-ref">Référence du Lot / Transaction (Optionnel)</label>
                            <input type="text" id="batch-ref" placeholder="Ex: LOT-RETRAIT-DAKPRO-01">
                        </div>

                        <div class="log-box" id="activity-log">
                            <div class="log-row">[Système] Console prête : Firebase léger + R2 + Écoute passerelle.</div>
                        </div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 7px;">
                        <button type="button" id="btn-pay-batch" class="btn-green">💸 Approuver le Lot Sélectionné</button>
                        <button type="button" id="btn-record-gateway-pay" class="btn-outline">✅ Enregistrer Paiement Passerelle Validé</button>
                    </div>
                </div>
            </div>

            <!-- PANNEAU DÉTAIL / TRAÇABILITÉ COLIS -->
            <div class="trace-drawer" id="trace-drawer">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong style="color:#ffcc00;font-size:12px;" id="trace-drawer-title">🧭 Détails &amp; Historique de Traçabilité CJ</strong>
                    <button type="button" class="btn-act btn-reject" id="btn-close-trace">Fermer</button>
                </div>
                <pre class="trace-pre" id="trace-drawer-body"></pre>
            </div>

            <!-- 3. TOUTES LES COMMANDES -->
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

            <!-- 4. REGISTRE RETRAITS & RÈGLEMENTS -->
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

    const logEl = document.getElementById('activity-log');
    function logEvent(msg) {
        if (!logEl) return;
        const time = new Date().toLocaleTimeString('fr-FR', { hour12: false });
        const row = document.createElement('div');
        row.className = 'log-row';
        row.textContent = `[${time}] ${msg}`;
        logEl.prepend(row);
    }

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

    const cjBackendUrlEl = document.getElementById('cj-backend-url');
    const r2BucketNameEl = document.getElementById('r2-bucket-name');
    const r2ArchiveEndpointEl = document.getElementById('r2-archive-endpoint');
    const cjAutoSyncEl = document.getElementById('cj-auto-sync');
    const cjAutoPreoccupyEl = document.getElementById('cj-auto-preoccupy');
    const cjAutoPayEl = document.getElementById('cj-auto-pay');
    const cjStoreTagEl = document.getElementById('cj-store-tag');
    const cjDefaultLogisticEl = document.getElementById('cj-default-logistic');
    const cjBadgeStatusEl = document.getElementById('cj-badge-status');

    const traceDrawerEl = document.getElementById('trace-drawer');
    const traceDrawerTitleEl = document.getElementById('trace-drawer-title');
    const traceDrawerBodyEl = document.getElementById('trace-drawer-body');
    document.getElementById('btn-close-trace').addEventListener('click', () => {
        traceDrawerEl.classList.remove('open');
    });

    function openTraceDrawer(title, payload) {
        traceDrawerTitleEl.textContent = title;
        traceDrawerBodyEl.textContent = JSON.stringify(payload, null, 2);
        traceDrawerEl.classList.add('open');
    }

    let payoutsData = {};
    let ordersData = {};
    let trackingData = {};
    let actionableEntries = [];
    let currentCjConfig = {
        backendUrl: DEFAULT_CJ_BACKEND_URL,
        r2Bucket: DEFAULT_R2_BUCKET,
        r2ArchiveUrl: '',
        autoSyncOrders: false,
        autoPreoccupyStock: true,
        autoPayOrder: true,
        storeTag: '',
        defaultLogistic: 'CJPacket'
    };

    function getBackendBaseUrl() {
        const raw = (cjBackendUrlEl.value || currentCjConfig.backendUrl || DEFAULT_CJ_BACKEND_URL).trim();
        return raw.replace(/\/+$/, '');
    }

    async function archiveToR2(key, dataObj, imageUrl = '') {
        const bucket = (r2BucketNameEl.value || currentCjConfig.r2Bucket || DEFAULT_R2_BUCKET).trim();
        const endpoint = (r2ArchiveEndpointEl.value || currentCjConfig.r2ArchiveUrl || '').trim();
        const r2Key = `${key}.json`;

        if (!endpoint) {
            return { r2Bucket: bucket, r2Key, preuveUrl: imageUrl || '', stockageJustificatif: 'r2_pending_endpoint' };
        }

        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ bucket, key: r2Key, imageUrl, data: dataObj })
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success !== false) {
                return {
                    r2Bucket: json.bucket || bucket,
                    r2Key: json.key || r2Key,
                    preuveUrl: json.url || json.preuveUrl || imageUrl || '',
                    stockageJustificatif: 'r2'
                };
            }
        } catch (err) {
            logEvent(`Archivage R2 ignoré (${err.message}).`);
        }

        return { r2Bucket: bucket, r2Key, preuveUrl: imageUrl || '', stockageJustificatif: 'r2_fallback' };
    }

    async function writeLightPaymentIndex(paymentKey, meta) {
        const safeKey = sanitizeKey(paymentKey);
        await set(ref(db, `paiements/${safeKey}`), {
            cible: meta.cible || 'Paiement commande & pièces associées sur Cloudflare R2',
            montant: Number(meta.montant || 0),
            devise: meta.devise || 'FCFA',
            statut: meta.statut || 'paye',
            gateway: meta.gateway || 'CJ_BALANCE',
            reference: meta.reference || '',
            preuveUrl: meta.preuveUrl || '',
            r2Bucket: meta.r2Bucket || DEFAULT_R2_BUCKET,
            r2Key: meta.r2Key || `paiements/${safeKey}/recu.json`,
            stockageJustificatif: meta.stockageJustificatif || 'r2',
            updatedAt: new Date().toISOString()
        });
    }

    async function callCjBackendOrders(method = 'GET', paramsOrBody = {}) {
        const base = getBackendBaseUrl();
        if (method === 'GET') {
            const url = new URL(`${base}/api/cj-orders`);
            Object.entries(paramsOrBody).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
            });
            const res = await fetch(url.toString(), { method: 'GET' });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || `Erreur HTTP ${res.status}`);
            }
            return json;
        }

        const res = await fetch(`${base}/api/cj-orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(paramsOrBody)
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false) {
            throw new Error(json.message || `Erreur HTTP ${res.status}`);
        }
        return json;
    }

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
            const paymentMode = ord.cjPaymentMode || trk.paymentMode || (cjAutoPayEl.checked ? 'AUTO' : 'MANUEL');
            const amountStr = `${Number.parseFloat(ord.montant || ord.total || ord.amount || 0).toLocaleString()} ${ord.devise || 'FCFA'}`;
            const itemsList = normalizeOrderItems(ord);
            const sizesLabel = itemsList.map(i => i.size).filter(Boolean).join(', ');
            const itemsSummary = `${itemsList.length} article(s)${sizesLabel ? ` · Taille/Var: ${sizesLabel}` : ''}`;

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

            const manualPayBtn = (cjOrderId !== 'Non envoyé à CJ' && cat === 'prepared')
                ? `<button type="button" class="btn-act btn-gold" data-cj-act="pay_manual" data-order-id="${escapeHtml(orderId)}">Payer Solde CJ</button>`
                : '';

            rows.push(`
                <tr>
                    <td>
                        <div class="info-user" style="font-family:monospace;">#${escapeHtml(orderId)}</div>
                        <div class="info-sub">${escapeHtml(itemsSummary)} · <span class="info-highlight">${escapeHtml(amountStr)}</span></div>
                        <div class="info-sub">Mode : <span class="info-highlight">${escapeHtml(paymentMode)}</span></div>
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
                            ${manualPayBtn}
                            <button type="button" class="btn-act btn-validate" data-cj-act="track_refresh" data-order-id="${escapeHtml(orderId)}">Suivi Colis</button>
                            <button type="button" class="btn-act btn-confirm" data-cj-act="inspect" data-order-id="${escapeHtml(orderId)}">Détails</button>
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

    // Écoute validation passerelle (FedaPay / checkout / événement DOM)
    async function handleGatewayPaymentValidated(detail = {}) {
        const orderId = String(detail.orderId || detail.reference || `PAY_${Date.now()}`);
        const amount = Number(detail.amount || detail.montant || 0);
        const gateway = String(detail.gateway || detail.provider || 'GATEWAY').toUpperCase();
        const preuveUrl = String(detail.preuveUrl || detail.receiptUrl || '');

        const r2Meta = await archiveToR2(`paiements/${sanitizeKey(orderId)}/recu`, detail, preuveUrl);
        await writeLightPaymentIndex(orderId, {
            montant: amount,
            devise: detail.devise || 'FCFA',
            statut: 'paye',
            gateway,
            reference: detail.reference || orderId,
            ...r2Meta
        });

        if (ordersData[orderId]) {
            await update(ref(db, `commandes/${orderId}`), {
                paye: true,
                statutPaiement: 'paye',
                paymentStatus: 'paid',
                paidAt: new Date().toISOString()
            });
        }

        logEvent(`Paiement passerelle validé (${gateway}) enregistré dans paiements/${orderId} + R2.`);
    }

    window.addEventListener('dakpro:payment:validated', (ev) => {
        handleGatewayPaymentValidated(ev.detail || {});
    });

    window.addEventListener('message', (ev) => {
        const data = ev.data;
        if (data && (data.type === 'DAKPRO_PAYMENT_SUCCESS' || data.event === 'payment.approved')) {
            handleGatewayPaymentValidated(data.payload || data);
        }
    });

    document.getElementById('btn-record-gateway-pay').addEventListener('click', async () => {
        const orderId = prompt('ID ou référence de commande payée via la passerelle :');
        if (!orderId) return;
        const amountRaw = prompt('Montant reçu (FCFA) :', '0');
        const gateway = prompt('Passerelle (ex: FedaPay, Moov, MTN, Wave) :', 'FedaPay') || 'FedaPay';
        await handleGatewayPaymentValidated({
            orderId: orderId.trim(),
            amount: Number(amountRaw || 0),
            gateway: gateway.trim(),
            reference: (batchRefEl.value || '').trim() || orderId.trim()
        });
        alert('✅ Paiement enregistré dans Firebase (index léger) & R2.');
    });

    trackingBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-cj-act]');
        if (!btn) return;

        const orderId = btn.getAttribute('data-order-id');
        const action = btn.getAttribute('data-cj-act');
        const ord = ordersData[orderId] || {};
        const trk = trackingData[orderId] || {};
        const nowIso = new Date().toISOString();

        if (action === 'inspect') {
            openTraceDrawer(`🧭 Détails Commande #${orderId}`, {
                orderId,
                order: ord,
                tracking: trk
            });
            return;
        }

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

        if (action === 'pay_manual') {
            const cjOrderId = trk.cjOrderId || ord.cjOrderId;
            if (!cjOrderId) {
                alert('ℹ️ Aucun CJ Order ID trouvé pour cette commande.');
                return;
            }
            if (!confirm(`Payer la commande CJ ${cjOrderId} sur le solde CJ ?`)) return;
            try {
                const res = await callCjBackendOrders('POST', { action: 'pay', orderId: cjOrderId });
                const r2Meta = await archiveToR2(`cj_payments/${sanitizeKey(orderId)}`, res, extractOrderImageUrl(ord));
                await update(ref(db, `commandes/${orderId}`), {
                    cjStatus: 'paid',
                    cjPaidAt: nowIso
                });
                await writeLightPaymentIndex(orderId, {
                    montant: Number(ord.montant || ord.total || ord.amount || 0),
                    devise: ord.devise || 'FCFA',
                    statut: 'paye',
                    gateway: 'CJ_BALANCE_MANUAL',
                    reference: cjOrderId,
                    ...r2Meta
                });
                logEvent(`Paiement manuel CJ réussi pour #${orderId} (${cjOrderId}).`);
                openTraceDrawer(`💳 Paiement Solde CJ — #${orderId}`, { res, r2: r2Meta });
            } catch (err) {
                alert(`❌ Erreur paiement CJ : ${err.message}`);
            }
            return;
        }

        if (action === 'pay_send') {
            if (!confirm(`Valider et envoyer la commande #${orderId} vers CJdropshipping ?`)) return;
            const payload = buildCjOrderPayload(orderId, ord, {
                autoPayOrder: !!cjAutoPayEl.checked,
                autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                storeTag: cjStoreTagEl.value.trim(),
                defaultLogistic: cjDefaultLogisticEl.value.trim() || 'CJPacket'
            });

            try {
                const apiRes = await callCjBackendOrders('POST', payload);
                const cjOrderId = apiRes.cjOrderId || orderId;
                const r2Meta = await archiveToR2(
                    `cj_orders/${sanitizeKey(orderId)}`,
                    { payload, apiRes },
                    payload.orderImageUrl
                );

                const updates = {};
                updates[`commandes/${orderId}/cjOrderId`] = cjOrderId;
                updates[`commandes/${orderId}/cjPaymentMode`] = apiRes.paymentMode || (cjAutoPayEl.checked ? 'AUTO_BALANCE' : 'MANUAL_APPROVAL');
                updates[`commandes/${orderId}/cjStatus`] = cjAutoPayEl.checked ? 'paid' : 'prepared';
                updates[`commandes/${orderId}/cjSyncedAt`] = nowIso;
                updates[`commandes/${orderId}/r2Key`] = r2Meta.r2Key;
                updates[`cj_tracking/${orderId}`] = {
                    orderId,
                    cjOrderId,
                    paymentMode: apiRes.paymentMode || 'MANUAL_APPROVAL',
                    cjStatus: cjAutoPayEl.checked ? 'paid' : 'prepared',
                    logisticName: payload.logisticName,
                    r2Bucket: r2Meta.r2Bucket,
                    r2Key: r2Meta.r2Key,
                    updatedAt: nowIso
                };
                await update(ref(db), updates);

                if (cjAutoPayEl.checked) {
                    await writeLightPaymentIndex(orderId, {
                        montant: Number(ord.montant || ord.total || ord.amount || 0),
                        devise: ord.devise || 'FCFA',
                        statut: 'paye',
                        gateway: 'CJ_BALANCE_AUTO',
                        reference: cjOrderId,
                        ...r2Meta
                    });
                }

                logEvent(`Commande #${orderId} synchronisée avec CJ (${cjOrderId}) + index R2.`);
                openTraceDrawer(`⚡ Réponse CJ — #${orderId}`, { apiRes, r2: r2Meta });
            } catch (err) {
                const qRef = push(ref(db, 'cj_automation_queue'));
                await update(ref(db), {
                    [`cj_automation_queue/${qRef.key}`]: {
                        orderId,
                        status: 'queued_fallback',
                        createdAt: nowIso
                    },
                    [`commandes/${orderId}/cjStatus`]: 'queued'
                });
                logEvent(`Fallback file CJ pour #${orderId} : ${err.message}`);
                alert(`⚠️ Backend CJ indisponible (${err.message}). Commande mise en file Firebase.`);
            }
            return;
        }

        if (action === 'track_refresh') {
            try {
                const apiRes = await callCjBackendOrders('GET', {
                    action: 'tracking',
                    orderId: trk.cjOrderId || ord.cjOrderId || '',
                    trackNumber: trk.trackingNumber || ord.trackingNumber || ''
                });
                const info = apiRes.data || {};
                const trackNumber = info.trackNumber || trk.trackingNumber || ord.trackingNumber || '';
                const cjStatus = info.logisticsStatus || info.status || trk.cjStatus || 'in_progress';
                const r2Meta = await archiveToR2(`cj_tracking/${sanitizeKey(orderId)}`, apiRes, extractOrderImageUrl(ord));

                await update(ref(db, `cj_tracking/${orderId}`), {
                    orderId,
                    cjOrderId: trk.cjOrderId || ord.cjOrderId || null,
                    trackingNumber: trackNumber,
                    cjStatus,
                    r2Bucket: r2Meta.r2Bucket,
                    r2Key: r2Meta.r2Key,
                    updatedAt: nowIso
                });
                logEvent(`Traçabilité actualisée pour #${orderId} (${cjStatus}).`);
                openTraceDrawer(`🚚 Suivi Colis CJ — #${orderId}`, { apiRes, r2: r2Meta });
            } catch (err) {
                const syncRef = push(ref(db, 'cj_tracking_sync_queue'));
                await set(syncRef, {
                    orderId,
                    cjOrderId: trk.cjOrderId || ord.cjOrderId || null,
                    trackingNumber: trk.trackingNumber || ord.trackingNumber || null,
                    requestedAt: nowIso
                });
                logEvent(`Fallback suivi pour #${orderId} : ${err.message}`);
                alert(`⚠️ Suivi direct impossible (${err.message}). Demande mise en file.`);
            }
        }
    });

    document.getElementById('btn-sync-all-tracking').addEventListener('click', async () => {
        const ids = Object.keys(ordersData);
        if (ids.length === 0) {
            alert('ℹ️ Aucune commande à synchroniser.');
            return;
        }

        let updatedCount = 0;
        const nowIso = new Date().toISOString();

        for (const orderId of ids) {
            const ord = ordersData[orderId] || {};
            const trk = trackingData[orderId] || {};
            const cjOrderId = trk.cjOrderId || ord.cjOrderId;
            const trackNumber = trk.trackingNumber || ord.trackingNumber;
            if (!cjOrderId && !trackNumber) continue;

            try {
                const apiRes = await callCjBackendOrders('GET', {
                    action: 'tracking',
                    orderId: cjOrderId || '',
                    trackNumber: trackNumber || ''
                });
                const info = apiRes.data || {};
                await update(ref(db, `cj_tracking/${orderId}`), {
                    orderId,
                    cjOrderId: cjOrderId || null,
                    trackingNumber: info.trackNumber || trackNumber || '',
                    cjStatus: info.logisticsStatus || info.status || trk.cjStatus || 'in_progress',
                    updatedAt: nowIso
                });
                updatedCount += 1;
            } catch {
                // On continue sur les autres commandes
            }
        }

        logEvent(`Synchronisation globale terminée : ${updatedCount}/${ids.length} commande(s) mise(s) à jour.`);
        alert(`🔄 Synchronisation terminée : ${updatedCount} commande(s) mise(s) à jour.`);
    });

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
            const patch = { statut: act, updatedAt: nowIso };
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
        if (!confirm(`Approuver en lot ${targets.length} demande(s) pour ${totalAmount.toLocaleString()} FCFA ?\nRéférence lot : ${batchRef}`)) {
            return;
        }

        try {
            const nowIso = new Date().toISOString();
            const updates = {};
            const batchLogRef = push(ref(db, 'paiements_groupes'));
            const r2Meta = await archiveToR2(`paiements_groupes/${sanitizeKey(batchRef)}`, { scope, targets });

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
                r2Bucket: r2Meta.r2Bucket,
                r2Key: r2Meta.r2Key,
                createdAt: nowIso
            };

            await update(ref(db), updates);
            logEvent(`Lot ${batchRef} approuvé : ${targets.length} règlement(s) (${totalAmount.toLocaleString()} FCFA).`);
            alert(`✅ Lot approuvé : ${targets.length} règlement(s) validé(s).`);
        } catch (err) {
            alert(`❌ Erreur approbation groupée : ${err.message}`);
        }
    });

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
        if (cfg.backendUrl) cjBackendUrlEl.value = cfg.backendUrl;
        if (cfg.r2Bucket) r2BucketNameEl.value = cfg.r2Bucket;
        if (cfg.r2ArchiveUrl) r2ArchiveEndpointEl.value = cfg.r2ArchiveUrl;
        if (cfg.storeTag) cjStoreTagEl.value = cfg.storeTag;
        if (cfg.defaultLogistic) cjDefaultLogisticEl.value = cfg.defaultLogistic;
        syncCjBadge();
    });

    document.getElementById('btn-save-cj-config').addEventListener('click', async () => {
        try {
            const payload = {
                backendUrl: getBackendBaseUrl(),
                r2Bucket: (r2BucketNameEl.value || DEFAULT_R2_BUCKET).trim(),
                r2ArchiveUrl: (r2ArchiveEndpointEl.value || '').trim(),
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
            logEvent('Configuration CJdropshipping & R2 enregistrée.');
            alert('✅ Paramètres CJdropshipping & R2 enregistrés !');
        } catch (err) {
            alert(`❌ Erreur sauvegarde CJ : ${err.message}`);
        }
    });

    document.getElementById('btn-run-cj-auto').addEventListener('click', async () => {
        const eligibleOrders = Object.entries(ordersData).filter(([, ord]) => {
            if (!ord || typeof ord !== 'object') return false;
            const paid = ord.paye === true || ord.statutPaiement === 'paye' || ord.paymentStatus === 'paid';
            const sent = !!ord.cjOrderId || ord.cjStatus === 'sent' || ord.cjStatus === 'queued' || ord.cjStatus === 'prepared';
            return paid && !sent;
        });

        if (eligibleOrders.length === 0) {
            alert('ℹ️ Aucune commande payée en attente d\'envoi vers CJdropshipping.');
            return;
        }

        if (!confirm(`Valider et envoyer ${eligibleOrders.length} commande(s) vers CJdropshipping ?`)) {
            return;
        }

        let successCount = 0;
        const nowIso = new Date().toISOString();

        for (const [orderId, ord] of eligibleOrders) {
            const payload = buildCjOrderPayload(orderId, ord, {
                autoPayOrder: !!cjAutoPayEl.checked,
                autoPreoccupyStock: !!cjAutoPreoccupyEl.checked,
                storeTag: cjStoreTagEl.value.trim(),
                defaultLogistic: cjDefaultLogisticEl.value.trim() || 'CJPacket'
            });

            try {
                const apiRes = await callCjBackendOrders('POST', payload);
                const cjOrderId = apiRes.cjOrderId || orderId;
                const r2Meta = await archiveToR2(`cj_orders/${sanitizeKey(orderId)}`, { payload, apiRes }, payload.orderImageUrl);
                await update(ref(db), {
                    [`commandes/${orderId}/cjOrderId`]: cjOrderId,
                    [`commandes/${orderId}/cjPaymentMode`]: apiRes.paymentMode || (cjAutoPayEl.checked ? 'AUTO_BALANCE' : 'MANUAL_APPROVAL'),
                    [`commandes/${orderId}/cjStatus`]: cjAutoPayEl.checked ? 'paid' : 'prepared',
                    [`commandes/${orderId}/cjSyncedAt`]: nowIso,
                    [`commandes/${orderId}/r2Key`]: r2Meta.r2Key
                });
                if (cjAutoPayEl.checked) {
                    await writeLightPaymentIndex(orderId, {
                        montant: Number(ord.montant || ord.total || ord.amount || 0),
                        devise: ord.devise || 'FCFA',
                        statut: 'paye',
                        gateway: 'CJ_BALANCE_AUTO',
                        reference: cjOrderId,
                        ...r2Meta
                    });
                }
                successCount += 1;
            } catch {
                const qRef = push(ref(db, 'cj_automation_queue'));
                await set(qRef, { orderId, status: 'queued_fallback', createdAt: nowIso });
                await update(ref(db, `commandes/${orderId}/cjStatus`), 'queued');
            }
        }

        logEvent(`Envoi CJ terminé : ${successCount}/${eligibleOrders.length} commande(s) traitée(s).`);
        alert(`⚡ ${successCount}/${eligibleOrders.length} commande(s) envoyée(s) vers CJdropshipping.`);
    });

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
