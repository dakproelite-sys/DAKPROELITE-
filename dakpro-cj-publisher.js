// ============================================================
// DAKPRO ÉLITE — dakpro-cj-publisher.js
// MODULE DE PUBLICATION UNIFIÉ AVEC SÉLECTEUR EXHAUSTIF,
// DÉTECTION INTELLIGENTE, COMMISSIONS CONFIGURÉES,
// PALIERS GROS / DÉTAIL + CALCULATRICE & EN MASSE
// STOCKAGE MÉDIAS & ÉCRITS : CLOUDFLARE R2 (dakproelite-stockage)
// BASE ALLÉGÉE : FIREBASE REALTIME DATABASE
// ============================================================

import {
    getDatabase,
    ref,
    push,
    set,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { init as returnToCatalog } from "./dakpro-global-importer.js";

export const DEFAULT_CATEGORIES = [
  "Habits Femme","Robes & Jupes","Hauts & Blouses","Jeans & Pantalons Femme",
  "Manteaux & Vestes Femme","Lingerie & Shapewear","Maillots de Bain & Plage",
  "Pulls, Cardigans & Sweats Femme","Combinaisons & Ensembles Femme",
  "Habits Homme","T-Shirts & Polos","Chemises & Costumes",
  "Pantalons & Survêtements","Blousons & Vestes Homme","Sous-Vêtements & Chaussettes",
  "Casquettes, Chapeaux & Ceintures",
  "Chaussures Bébé","Chaussures Enfants","Baskets & Sneakers Homme/Femme",
  "Talons, Sandales & Escarpins","Mocassins & Chaussures Ville",
  "Bottes & Chaussures Sécurité","Claquettes & Pantoufles",
  "Sacs à Main & Pochettes","Sacs à Dos & Cartables",
  "Valises & Sacs de Voyage","Portefeuilles & Porte-Cartes",
  "Montres Homme & Femme","Montres Connectées (Smartwatch)",
  "Bagues, Colliers & Bracelets","Boucles d'Oreilles & Parures",
  "Lunettes de Soleil & Vue",
  "Perruques & Mèches Naturelles","Maquillage & Rouge à Lèvres",
  "Soins Visage & Corps","Onglerie & Faux Ongles",
  "Parfums & Déodorants","Tondeuses, Sèche-Cheveux & Lisseurs",
  "Santé, Massage & Bien-être","Compléments & Soins Bien-être",
  "Puériculture & Biberons","Vêtements Bébé & Enfant",
  "Chaussures & Chaussons Bébé","Poussettes, Porte-Bébés & Lits",
  "Jouets Éducatifs & Peluches","Voitures Télécommandées & Drones",
  "Dessins Animés & Figurines","Jeux de Société & Loisirs Créatifs",
  "Smartphones & Téléphones","Coques, Films & Supports Téléphone",
  "Chargeurs Rapides, Câbles & PowerBank","Écouteurs & Casques Bluetooth",
  "Enceintes Bluetooth & Audio","Ordinateurs Portables & Tablettes",
  "Souris, Claviers, SSD & Hubs","Routeurs WiFi 4G/5G & Réseau",
  "Caméras Surveillance & Sécurité","TV Box Android & Projecteurs",
  "Consoles & Manettes Jeux Vidéo","Appareils Photo, Trépieds & Ring Light",
  "Motos Électriques","Scooters & Trottinettes",
  "Batteries & Chargeurs Moto","Motos à Carburant",
  "Motos Cross & Quads","Casques & Équipements Moto",
  "Accessoires Intérieur/Extérieur Auto","Pièces Détachées Auto & Moto",
  "Échappement & Silencieux","Freins & Amortisseurs",
  "Moteur, Carburateur & Bougie","Autoradio Android, GPS & Caméra",
  "Pneus, Jantes & Compresseurs","Nettoyage & Entretien Auto",
  "Ustensiles de Cuisine & Marmites","Petit Électroménager (Blender, Air Fryer)",
  "Cafetières, Bouilloires & Mixeurs","Rangement, Organisation & Bocaux",
  "Meubles & Rangement Maison","Draps, Couettes & Rideaux",
  "Décoration Murale & Horloges","Lampes, Veilleuses & Éclairage Ambiance",
  "Aspirateurs & Nettoyage Maison","Salle de Bain & Robinetterie",
  "Panneaux, Onduleurs & Kits Solaires","Projecteurs, Lampadaires & Ampoules LED",
  "Perceuses & Outils Électriques","Coffrets à Outils & Quincaillerie",
  "Serrures Connectées & Alarmes",
  "Football, Basketball & Sports Collectifs","Fitness, Musculation & Yoga",
  "Vélos & Accessoires Cyclisme","Camping, Tentes & Randonnée",
  "Pêche & Chasse","Instruments de Musique & Studio",
  "Jardinage, Arrosage & Agriculture","Accessoires Chiens, Chats & Animaux",
  "Toilettage & Gamelles Animaux","Fournitures Scolaires & Bureau",
  "Équipements Commerce & Emballage","Impression à la Demande (POD) & Cadeaux"
];

function normalizeText(str = "") {
  return String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeAttr(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtml(str = "") {
  return escapeAttr(str).replace(/'/g, "&#39;");
}

const KEYWORD_RULES = [
  { cat: "Smartphones & Téléphones", keys: ["smartphone", "telephone", "phone", "iphone", "android", "galaxy", "redmi", "tecno", "infinix", "mobile"] },
  { cat: "Coques, Films & Supports Téléphone", keys: ["coque", "phone case", "screen protector", "film trempe", "support telephone", "magsafe"] },
  { cat: "Chargeurs Rapides, Câbles & PowerBank", keys: ["chargeur", "charger", "cable", "powerbank", "power bank", "usb", "type c", "pd"] },
  { cat: "Écouteurs & Casques Bluetooth", keys: ["ecouteur", "earbud", "airpods", "casque bluetooth", "headphone", "tws"] },
  { cat: "Enceintes Bluetooth & Audio", keys: ["enceinte", "speaker", "soundbar", "audio bluetooth", "caisson"] },
  { cat: "Ordinateurs Portables & Tablettes", keys: ["laptop", "ordinateur", "notebook", "tablette", "tablet", "ipad", "macbook"] },
  { cat: "Souris, Claviers, SSD & Hubs", keys: ["souris", "mouse", "clavier", "keyboard", "ssd", "hub", "adaptateur", "cle usb"] },
  { cat: "Routeurs WiFi 4G/5G & Réseau", keys: ["routeur", "router", "wifi", "4g", "5g", "modem", "repeater", "reseau"] },
  { cat: "Caméras Surveillance & Sécurité", keys: ["camera surveillance", "cctv", "ip camera", "securite", "babyphone", "sonnette"] },
  { cat: "TV Box Android & Projecteurs", keys: ["projecteur", "projector", "tv box", "android tv", "mini projecteur"] },
  { cat: "Consoles & Manettes Jeux Vidéo", keys: ["manette", "gamepad", "joystick", "console", "gaming", "ps5", "ps4", "retro gaming"] },
  { cat: "Appareils Photo, Trépieds & Ring Light", keys: ["ring light", "trepied", "tripod", "appareil photo", "camera photo", "gimbal", "stabilisateur", "micro"] },
  { cat: "Montres Connectées (Smartwatch)", keys: ["smartwatch", "montre connectee", "fitness tracker", "watch ultra", "band"] },
  { cat: "Montres Homme & Femme", keys: ["montre", "watch", "quartz", "chronographe", "bracelet montre"] },
  { cat: "Bagues, Colliers & Bracelets", keys: ["bague", "ring", "collier", "necklace", "bracelet", "chaine", "pendentif"] },
  { cat: "Boucles d'Oreilles & Parures", keys: ["boucle d oreille", "earring", "parure", "jewelry set"] },
  { cat: "Lunettes de Soleil & Vue", keys: ["lunette", "sunglasses", "glasses", "solaire", "monture"] },
  { cat: "Perruques & Mèches Naturelles", keys: ["perruque", "wig", "meche", "hair", "lace", "frontal", "closure", "cheveux"] },
  { cat: "Maquillage & Rouge à Lèvres", keys: ["maquillage", "makeup", "rouge a levres", "lipstick", "lip gloss", "fond de teint", "eyeliner", "mascara", "fard"] },
  { cat: "Soins Visage & Corps", keys: ["serum", "creme visage", "skincare", "soin visage", "soin corps", "lotion", "nettoyant visage", "masque visage"] },
  { cat: "Onglerie & Faux Ongles", keys: ["faux ongles", "nail", "ongle", "manucure", "uv nail", "vernis"] },
  { cat: "Parfums & Déodorants", keys: ["parfum", "perfume", "fragrance", "deodorant", "eau de toilette"] },
  { cat: "Tondeuses, Sèche-Cheveux & Lisseurs", keys: ["tondeuse", "trimmer", "clipper", "seche cheveux", "hair dryer", "lisseur", "hair straightener", "epilateur"] },
  { cat: "Santé, Massage & Bien-être", keys: ["massage", "massager", "pistolet massage", "therapie", "posture", "orthopedique", "sante", "bien etre"] },
  { cat: "Compléments & Soins Bien-être", keys: ["complement", "vitamine", "detox", "bien etre"] },
  { cat: "Baskets & Sneakers Homme/Femme", keys: ["basket", "sneaker", "running shoe", "chaussure sport", "tennis"] },
  { cat: "Talons, Sandales & Escarpins", keys: ["talon", "heel", "sandale", "sandal", "escarpin", "mule"] },
  { cat: "Mocassins & Chaussures Ville", keys: ["mocassin", "loafer", "chaussure ville", "dress shoe", "oxford"] },
  { cat: "Bottes & Chaussures Sécurité", keys: ["botte", "boot", "chaussure securite", "safety shoe", "work boot"] },
  { cat: "Claquettes & Pantoufles", keys: ["claquette", "slipper", "pantoufle", "slide", "tong"] },
  { cat: "Chaussures Bébé", keys: ["chaussure bebe", "baby shoe", "chausson bebe"] },
  { cat: "Chaussures Enfants", keys: ["chaussure enfant", "kid shoe", "children shoe"] },
  { cat: "Sacs à Main & Pochettes", keys: ["sac a main", "handbag", "pochette", "clutch", "tote bag", "shoulder bag"] },
  { cat: "Sacs à Dos & Cartables", keys: ["sac a dos", "backpack", "cartable", "school bag"] },
  { cat: "Valises & Sacs de Voyage", keys: ["valise", "luggage", "sac de voyage", "travel bag", "duffel"] },
  { cat: "Portefeuilles & Porte-Cartes", keys: ["portefeuille", "wallet", "porte carte", "card holder"] },
  { cat: "Robes & Jupes", keys: ["robe", "dress", "jupe", "skirt"] },
  { cat: "Hauts & Blouses", keys: ["blouse", "haut", "crop top", "tunique", "camisole"] },
  { cat: "Jeans & Pantalons Femme", keys: ["jean femme", "pantalon femme", "legging", "yoga pants"] },
  { cat: "Manteaux & Vestes Femme", keys: ["manteau femme", "veste femme", "blazer femme", "cardigan femme"] },
  { cat: "Lingerie & Shapewear", keys: ["lingerie", "shapewear", "soutien gorge", "bra", "gaine"] },
  { cat: "Maillots de Bain & Plage", keys: ["maillot de bain", "bikini", "swimsuit", "swimwear", "plage"] },
  { cat: "Pulls, Cardigans & Sweats Femme", keys: ["pull femme", "sweat femme", "hoodie femme"] },
  { cat: "Combinaisons & Ensembles Femme", keys: ["combinaison", "jumpsuit", "ensemble femme", "co ord"] },
  { cat: "Habits Femme", keys: ["femme", "women", "woman", "lady", "female"] },
  { cat: "T-Shirts & Polos", keys: ["t shirt", "tshirt", "polo", "tee"] },
  { cat: "Chemises & Costumes", keys: ["chemise", "shirt", "costume", "suit", "cravate"] },
  { cat: "Pantalons & Survêtements", keys: ["survetement", "tracksuit", "jogging", "pantalon", "pants", "trousers", "short"] },
  { cat: "Blousons & Vestes Homme", keys: ["blouson", "veste", "jacket", "coat", "hoodie", "sweatshirt"] },
  { cat: "Sous-Vêtements & Chaussettes", keys: ["boxer", "chaussette", "sock", "sous vetement", "underwear"] },
  { cat: "Casquettes, Chapeaux & Ceintures", keys: ["casquette", "cap", "chapeau", "hat", "ceinture", "belt", "bonnet"] },
  { cat: "Habits Homme", keys: ["homme", "men", "man", "male"] },
  { cat: "Puériculture & Biberons", keys: ["biberon", "puericulture", "baby bottle", "tire lait", "bavoir"] },
  { cat: "Vêtements Bébé & Enfant", keys: ["vetement bebe", "vetement enfant", "baby clothes", "kids clothes", "romper", "body bebe"] },
  { cat: "Chaussures & Chaussons Bébé", keys: ["chausson", "baby booties"] },
  { cat: "Poussettes, Porte-Bébés & Lits", keys: ["poussette", "stroller", "porte bebe", "baby carrier", "lit bebe"] },
  { cat: "Voitures Télécommandées & Drones", keys: ["drone", "rc car", "voiture telecommandee", "quadcopter"] },
  { cat: "Dessins Animés & Figurines", keys: ["figurine", "anime", "action figure", "doll", "poupee"] },
  { cat: "Jeux de Société & Loisirs Créatifs", keys: ["jeu de societe", "puzzle", "loisir creatif", "montessori"] },
  { cat: "Jouets Éducatifs & Peluches", keys: ["peluche", "plush", "jouet", "toy", "jouet educatif"] },
  { cat: "Motos Électriques", keys: ["moto electrique", "electric motorcycle", "e bike"] },
  { cat: "Scooters & Trottinettes", keys: ["trottinette", "scooter", "kick scooter"] },
  { cat: "Batteries & Chargeurs Moto", keys: ["batterie moto", "chargeur moto"] },
  { cat: "Motos à Carburant", keys: ["moto", "motorcycle"] },
  { cat: "Motos Cross & Quads", keys: ["quad", "atv", "cross", "dirt bike"] },
  { cat: "Casques & Équipements Moto", keys: ["casque moto", "helmet", "gants moto", "equipement moto"] },
  { cat: "Autoradio Android, GPS & Caméra", keys: ["autoradio", "car stereo", "carplay", "android auto", "gps", "dashcam", "camera recul"] },
  { cat: "Pneus, Jantes & Compresseurs", keys: ["compresseur air", "tire inflator", "pneu", "jante", "valve"] },
  { cat: "Nettoyage & Entretien Auto", keys: ["nettoyage auto", "car wash", "aspirateur voiture", "car vacuum", "polish", "entretien auto"] },
  { cat: "Échappement & Silencieux", keys: ["echappement", "exhaust", "silencieux", "muffler"] },
  { cat: "Freins & Amortisseurs", keys: ["frein", "brake", "amortisseur", "shock absorber", "suspension"] },
  { cat: "Moteur, Carburateur & Bougie", keys: ["moteur", "engine", "carburateur", "bougie", "spark plug", "filtre a air"] },
  { cat: "Accessoires Intérieur/Extérieur Auto", keys: ["accessoire voiture", "car accessory", "support voiture", "housse siege", "led voiture"] },
  { cat: "Pièces Détachées Auto & Moto", keys: ["piece auto", "piece moto", "auto parts", "car parts"] },
  { cat: "Ustensiles de Cuisine & Marmites", keys: ["marmite", "casserole", "poele", "ustensile cuisine", "cookware", "couteau cuisine", "planche decouper"] },
  { cat: "Petit Électroménager (Blender, Air Fryer)", keys: ["air fryer", "friteuse", "blender", "mixer", "hachoir", "gaufrier", "petit electromenager"] },
  { cat: "Cafetières, Bouilloires & Mixeurs", keys: ["bouilloire", "kettle", "cafetiere", "coffee maker", "mousseur lait"] },
  { cat: "Rangement, Organisation & Bocaux", keys: ["rangement", "organizer", "bocal", "boite conservation", "distributeur", "etagere"] },
  { cat: "Meubles & Rangement Maison", keys: ["meuble", "table", "chaise", "armoire", "placard", "furniture"] },
  { cat: "Draps, Couettes & Rideaux", keys: ["drap", "couette", "rideau", "oreiller", "taie", "bedding", "curtain"] },
  { cat: "Décoration Murale & Horloges", keys: ["horloge", "clock", "decoration murale", "wall decor", "tableau", "sticker mural"] },
  { cat: "Lampes, Veilleuses & Éclairage Ambiance", keys: ["veilleuse", "night light", "lampe", "lamp", "ruban led", "led strip", "eclairage"] },
  { cat: "Aspirateurs & Nettoyage Maison", keys: ["aspirateur", "vacuum", "balai", "serpillere", "mop", "nettoyage"] },
  { cat: "Salle de Bain & Robinetterie", keys: ["salle de bain", "robinet", "douche", "shower", "porte savon", "bathroom"] },
  { cat: "Panneaux, Onduleurs & Kits Solaires", keys: ["solaire", "solar", "panneau solaire", "onduleur", "inverter", "mppt", "batterie solaire"] },
  { cat: "Projecteurs, Lampadaires & Ampoules LED", keys: ["projecteur led", "lampadaire", "ampoule", "bulb", "floodlight", "street light"] },
  { cat: "Perceuses & Outils Électriques", keys: ["perceuse", "drill", "visseuse", "meuleuse", "outil electrique", "power tool", "scie"] },
  { cat: "Coffrets à Outils & Quincaillerie", keys: ["coffret outils", "tournevis", "cle", "pince", "quincaillerie", "tool kit", "metre"] },
  { cat: "Serrures Connectées & Alarmes", keys: ["serrure", "smart lock", "alarme", "alarm", "cadenas", "capteur"] },
  { cat: "Football, Basketball & Sports Collectifs", keys: ["football", "soccer", "basketball", "ballon", "protege tibia"] },
  { cat: "Fitness, Musculation & Yoga", keys: ["fitness", "yoga", "musculation", "halteres", "resistance band", "corde a sauter", "tapis yoga"] },
  { cat: "Vélos & Accessoires Cyclisme", keys: ["velo", "bicycle", "bike", "cyclisme", "pompe velo", "lumiere velo"] },
  { cat: "Camping, Tentes & Randonnée", keys: ["camping", "tente", "tent", "randonnee", "hiking", "glaciere", "lampe frontale"] },
  { cat: "Pêche & Chasse", keys: ["peche", "fishing", "leurre", "canne a peche", "chasse"] },
  { cat: "Instruments de Musique & Studio", keys: ["guitare", "microphone studio", "musique", "music", "piano", "clavier musical"] },
  { cat: "Jardinage, Arrosage & Agriculture", keys: ["jardinage", "garden", "arrosage", "irrigation", "pulverisateur", "plante", "agriculture"] },
  { cat: "Accessoires Chiens, Chats & Animaux", keys: ["chien", "chat", "dog", "cat", "pet", "laisse", "harnais", "jouet chat", "jouet chien"] },
  { cat: "Toilettage & Gamelles Animaux", keys: ["gamelle", "pet bowl", "toilettage", "grooming", "litiere"] },
  { cat: "Fournitures Scolaires & Bureau", keys: ["bureau", "desk", "stylo", "cahier", "fourniture", "papeterie", "organiseur bureau"] },
  { cat: "Équipements Commerce & Emballage", keys: ["emballage", "packaging", "scelleuse", "balance", "etiquette", "commerce", "boutique"] },
  { cat: "Impression à la Demande (POD) & Cadeaux", keys: ["cadeau", "gift", "porte cle", "mug", "personnalise", "sublimation"] }
];

function collectImageHints(item = {}) {
  const urls = [];
  const directFields = [item.image, item.bigImage, item.productImage, item.img, item.url];
  for (const u of directFields) {
    if (typeof u === "string" && u.trim()) urls.push(u);
  }
  const rawVars = item.variantes || item.variants;
  if (Array.isArray(rawVars)) {
    for (const v of rawVars) {
      if (typeof v === "string") urls.push(v);
      else if (v && typeof v === "object") {
        urls.push(v.image || v.imageUrl || v.photo || v.img || v.url || v.variantName || v.name || "");
      }
    }
  } else if (rawVars && typeof rawVars === "object") {
    for (const v of Object.values(rawVars)) {
      if (typeof v === "string") urls.push(v);
      else if (v && typeof v === "object") {
        urls.push(v.image || v.imageUrl || v.photo || v.img || v.url || v.variantName || v.name || "");
      }
    }
  }
  return urls.join(" ");
}

export function detectCategoryIntelligently(item = {}, fallbackCategory = "") {
  const rawCategory = String(
    item.categoryName ||
    item.category ||
    item.categorie ||
    item.productCategory ||
    ""
  ).trim();

  if (rawCategory) {
    const exactMatch = DEFAULT_CATEGORIES.find(
      (c) => normalizeText(c) === normalizeText(rawCategory)
    );
    if (exactMatch) return exactMatch;

    const normRaw = normalizeText(rawCategory);
    for (const rule of KEYWORD_RULES) {
      if (rule.keys.some((k) => normRaw.includes(normalizeText(k)))) {
        return rule.cat;
      }
    }
  }

  const imageHints = collectImageHints(item);
  const textBlob = normalizeText([
    item.name,
    item.productName,
    item.productNameEn,
    item.title,
    item.description,
    item.desc,
    item.categoryName,
    item.category,
    item.categorie,
    imageHints
  ].filter(Boolean).join(" "));

  if (textBlob) {
    let bestCat = null;
    let bestScore = 0;

    for (const rule of KEYWORD_RULES) {
      let score = 0;
      for (const key of rule.keys) {
        const nk = normalizeText(key);
        if (!nk) continue;
        if (textBlob.includes(nk)) {
          score += nk.includes(" ") ? 3 : 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCat = rule.cat;
      }
    }

    if (bestCat && bestScore > 0) {
      return bestCat;
    }
  }

  if (fallbackCategory && String(fallbackCategory).trim() && String(fallbackCategory).trim() !== "Général") {
    const cleanFb = String(fallbackCategory).trim();
    const fbExact = DEFAULT_CATEGORIES.find(
      (c) => normalizeText(c) === normalizeText(cleanFb)
    );
    if (fbExact) return fbExact;
    return cleanFb;
  }

  return "Équipements Commerce & Emballage";
}

const CONFIG = {
    API: "https://cj.dakproelite.com/api/cj",
    FIREBASE_PATH: "publications",
    R2: {
        provider: "cloudflare_r2",
        bucket: "dakproelite-stockage",
        endpoint: "https://9f21e766d328909dbd1baeb6fe55ac8.r2.cloudflarestorage.com",
        workerUrl: "https://dakpro-upload-signer.dakproelite-f21.workers.dev",
        path: "publications/",
        maxVariantsR2: 30,
        variantConcurrency: 5,
        bulkConcurrency: 2,
        bulkPauseMs: 350,
        fetchTimeoutMs: 12000,
        uploadTimeoutMs: 22000
    },
    exchangeRate: 655,
    marginPercent: 30,
    commissions: {
        seller: 70,
        affiliate: 5,
        platform: 25,
        affiliation: 5,
        plateforme: 25
    },
    defaultWholesaleTiers: [
        { minQty: 1,  maxQty: 4,    discountPct: 0,  label: "Détail (1–4)" },
        { minQty: 5,  maxQty: 19,   discountPct: 10, label: "Demi-gros (5–19)" },
        { minQty: 20, maxQty: null, discountPct: 20, label: "Gros (20+)" }
    ],
    pageSize: 50,
    maxPageSize: 100,
    timeout: 30000
};

let variantsArray = [];
let wholesaleTiersArray = [];
let productCategoryValue = "Équipements Commerce & Emballage";
let manualCategoryOverride = null;
const variantFetchCache = new Map();

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { ...options, signal: controller.signal })
        .finally(() => clearTimeout(timer));
}

function cleanImageUrl(url) {
    if (!url) return "https://i.postimg.cc/WpSc29mX/file-00000000ca8872438c17222eb828bc0c.png";
    let trimmed = String(url).trim();
    if (trimmed.startsWith("//")) return "https:" + trimmed;
    return trimmed;
}

function parseDescription(rawDesc) {
    if (!rawDesc) return "";
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = rawDesc;
    const text = tempDiv.textContent || tempDiv.innerText || "";
    return text.trim() ? text.trim() : rawDesc;
}

function sanitizeFileName(str = "variante") {
    return String(str)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9_-]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "") || "variante";
}

function extensionFromMime(mime = "") {
    const m = String(mime).toLowerCase();
    if (m.includes("webp")) return "webp";
    if (m.includes("png")) return "png";
    if (m.includes("gif")) return "gif";
    return "jpg";
}

function computeTieredPrice(basePriceFCFA, marginPct, discountPct = 0) {
    const retailUnit = Math.max(0, Math.round(Number(basePriceFCFA || 0) * (1 + Number(marginPct || 0) / 100)));
    const factor = Math.max(0.1, 1 - Number(discountPct || 0) / 100);
    return Math.round(retailUnit * factor);
}

function normalizeTiers(rawTiers, basePriceFCFA, marginPct) {
    const source = Array.isArray(rawTiers) && rawTiers.length > 0
        ? rawTiers
        : CONFIG.defaultWholesaleTiers;

    return source
        .map((t, idx) => {
            const minQty = Math.max(1, parseInt(t.minQty ?? t.min ?? t.quantity ?? 1, 10) || 1);
            const maxQtyRaw = t.maxQty ?? t.max ?? null;
            const maxQty = (maxQtyRaw === "" || maxQtyRaw === null || maxQtyRaw === undefined)
                ? null
                : Math.max(minQty, parseInt(maxQtyRaw, 10) || minQty);
            const discountPct = Math.max(0, Math.min(80, Number(t.discountPct ?? t.discount ?? 0) || 0));
            const unitPrice = (t.unitPrice !== undefined && t.unitPrice !== null && Number(t.unitPrice) > 0 && t.manualPrice)
                ? Math.round(Number(t.unitPrice))
                : computeTieredPrice(basePriceFCFA, marginPct, discountPct);
            const label = String(t.label || (maxQty ? `Palier ${minQty}–${maxQty}` : `Gros ${minQty}+`)).slice(0, 40);
            return {
                id: t.id || `tier_${idx + 1}`,
                minQty,
                maxQty,
                discountPct,
                unitPrice,
                manualPrice: Boolean(t.manualPrice),
                label
            };
        })
        .sort((a, b) => a.minQty - b.minQty);
}

function extractCJWholesaleTiers(dataObj = {}, json = {}, item = {}, basePriceFCFA = 0, marginPct = 30) {
    const candidates = [
        dataObj.priceRanges,
        dataObj.wholesalePrices,
        dataObj.wholesale,
        dataObj.ladderPrice,
        dataObj.quantityPrice,
        dataObj.volumePrice,
        dataObj.tiers,
        json.priceRanges,
        json.wholesale,
        item.priceRanges,
        item.wholesale
    ];

    for (const cand of candidates) {
        if (Array.isArray(cand) && cand.length > 0) {
            const parsed = cand
                .map((row, idx) => {
                    if (!row || typeof row !== "object") return null;
                    const minQty = parseInt(row.minQty ?? row.minNum ?? row.quantity ?? row.startNum ?? 0, 10);
                    const maxQtyRaw = row.maxQty ?? row.maxNum ?? row.endNum ?? null;
                    const priceUsd = Number(row.price ?? row.unitPrice ?? row.sellPrice ?? row.discountPrice ?? 0);
                    if (!minQty || priceUsd <= 0) return null;
                    const unitPrice = Math.round(priceUsd * CONFIG.exchangeRate * (1 + marginPct / 100));
                    const retail = computeTieredPrice(basePriceFCFA, marginPct, 0);
                    const discountPct = retail > 0 ? Math.max(0, Math.round((1 - unitPrice / retail) * 100)) : 0;
                    return {
                        id: `cj_tier_${idx + 1}`,
                        minQty,
                        maxQty: maxQtyRaw ? parseInt(maxQtyRaw, 10) : null,
                        discountPct,
                        unitPrice,
                        manualPrice: true,
                        label: maxQtyRaw ? `CJ ${minQty}–${maxQtyRaw}` : `CJ ${minQty}+`
                    };
                })
                .filter(Boolean);

            if (parsed.length > 0) {
                return normalizeTiers(parsed, basePriceFCFA, marginPct);
            }
        }
    }

    return normalizeTiers(CONFIG.defaultWholesaleTiers, basePriceFCFA, marginPct);
}

async function mapWithConcurrency(items, concurrency, mapper, pauseMs = 0) {
    const results = new Array(items.length);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
        while (cursor < items.length) {
            const idx = cursor++;
            results[idx] = await mapper(items[idx], idx);
            if (pauseMs > 0 && cursor < items.length) {
                await sleep(pauseMs);
            }
        }
    });
    await Promise.all(workers);
    return results;
}

async function uploadFileToR2({ fileOrBlob, key, contentType }) {
    const formData = new FormData();
    formData.append("file", fileOrBlob);
    formData.append("key", key);
    formData.append("contentType", contentType || fileOrBlob.type || "application/octet-stream");

    const response = await fetchWithTimeout(CONFIG.R2.workerUrl, {
        method: "POST",
        body: formData
    }, CONFIG.R2.uploadTimeoutMs);

    const rawText = await response.text();
    let data;
    try {
        data = JSON.parse(rawText);
    } catch {
        throw new Error(`Réponse non-JSON (${response.status}) : ${rawText.slice(0, 160)}`);
    }

    if (!response.ok || data.success === false) {
        throw new Error(data.detail || data.error || `Échec envoi Cloudflare R2 (${key}) : ${response.status}`);
    }

    if (!data.url || !data.key) {
        throw new Error("Réponse Cloudflare R2 incomplète : url ou key manquante.");
    }

    return { url: data.url, key: data.key };
}

async function fetchImageBlobWithFallback(url) {
    try {
        const imgResp = await fetchWithTimeout(url, { mode: "cors" }, CONFIG.R2.fetchTimeoutMs);
        if (imgResp.ok) return await imgResp.blob();
    } catch (_) {
        // Fallback proxy CJ
    }

    const proxyUrl = `${CONFIG.API}?action=proxy_image&url=${encodeURIComponent(url)}`;
    const proxyResp = await fetchWithTimeout(proxyUrl, {}, CONFIG.R2.fetchTimeoutMs);
    if (!proxyResp.ok) throw new Error(`HTTP ${proxyResp.status}`);
    const contentType = proxyResp.headers.get("content-type") || "";
    if (contentType.includes("application/json")) throw new Error("Proxy JSON non-image");
    return await proxyResp.blob();
}

async function mirrorRemoteImageToR2(imageUrl, key, urlCache = null) {
    const cleaned = cleanImageUrl(imageUrl);
    if (!cleaned) return { url: cleaned, key, uploaded: false, reason: "empty_url" };

    if (urlCache && urlCache.has(cleaned)) {
        const cached = urlCache.get(cleaned);
        return { ...cached, uploaded: cached.uploaded, reason: "cache_hit" };
    }

    try {
        const imgBlob = await fetchImageBlobWithFallback(cleaned);
        const mime = imgBlob.type && imgBlob.type.startsWith("image/") ? imgBlob.type : "image/jpeg";
        const ext = extensionFromMime(mime);
        const normalizedKey = key.replace(/\.(webp|jpg|jpeg|png|gif)$/i, `.${ext}`);
        const uploaded = await uploadFileToR2({
            fileOrBlob: imgBlob,
            key: normalizedKey,
            contentType: mime
        });
        const res = { url: uploaded.url, key: uploaded.key, uploaded: true, reason: "ok" };
        if (urlCache) urlCache.set(cleaned, res);
        return res;
    } catch (err) {
        const res = {
            url: cleaned,
            key,
            uploaded: false,
            reason: err?.message || "cors_or_network"
        };
        if (urlCache) urlCache.set(cleaned, res);
        return res;
    }
}

export async function loadProductBundleFromR2(product = {}) {
    const url = product.metaUrl || (
        product.metaKey
            ? `${CONFIG.R2.workerUrl}/?key=${encodeURIComponent(product.metaKey)}`
            : ""
    );
    if (!url) {
        return {
            description: product.apercu || product.apercuTexte || "",
            variantes: Array.isArray(product.variantes) ? product.variantes : [],
            gallery: product.img ? [product.img] : [],
            wholesaleTiers: []
        };
    }
    try {
        const res = await fetchWithTimeout(url, {}, CONFIG.R2.fetchTimeoutMs);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } catch (_) {
        return {
            description: product.apercu || product.apercuTexte || "",
            variantes: Array.isArray(product.variantes) ? product.variantes : [],
            gallery: product.img ? [product.img] : [],
            wholesaleTiers: []
        };
    }
}

export class DakproCJPublisher {
    constructor(product, containerId = "module-container") {
        let queue = [];
        if (Array.isArray(product)) {
            queue = product.slice();
        } else if (Array.isArray(window.dpeBulkQueue) && window.dpeBulkQueue.length > 0) {
            queue = window.dpeBulkQueue.slice();
            if (product && product.pid && !queue.some(item => String(item.pid) === String(product.pid))) {
                queue.unshift(product);
            }
        } else if (product && typeof product === "object") {
            queue = [product];
        } else {
            try {
                const saved = JSON.parse(localStorage.getItem("dakpro_cj_bulk_queue") || "[]");
                if (Array.isArray(saved) && saved.length > 0) queue = saved;
            } catch (e) { /* ignore */ }
        }

        this.queue = queue.length > 0 ? queue : [{}];
        this.activeIndex = 0;
        this.queuePage = 1;
        this.queuePageSize = 50;
        this.bulkPublishing = false;

        this.product = this.queue[0] || {};
        this.product.image = cleanImageUrl(this.product.image || this.product.bigImage || this.product.productImage);

        this.containerId = containerId;
        this.container = document.getElementById(containerId);
        if (!this.container) {
            this.container = document.createElement("div");
            this.container.id = containerId;
            document.body.appendChild(this.container);
        }

        this.db = getDatabase();
        this.auth = getAuth();
        this.variants = [];

        const initBase = Math.round(Number(this.product.price || this.product.sellPrice || 0) * CONFIG.exchangeRate);
        const initMargin = (CONFIG.commissions.affiliation || 5) + (CONFIG.commissions.plateforme || 25);
        wholesaleTiersArray = normalizeTiers(CONFIG.defaultWholesaleTiers, initBase, initMargin);

        manualCategoryOverride = null;
        productCategoryValue = detectCategoryIntelligently(this.product, "");

        this.render();
        this.bindEvents();
        this.fetchDetailsAndVariants();
    }

    render() {
        const p = this.product || {};
        const baseUsd = Number(p.price || p.sellPrice || 0);
        const baseFcfa = Math.round(baseUsd * CONFIG.exchangeRate);
        const marginPct = (CONFIG.commissions.affiliation || 5) + (CONFIG.commissions.plateforme || 25);
        const suggestedPrice = computeTieredPrice(baseFcfa, marginPct, 0);

        this.container.innerHTML = `
        <style>
        .dakpub { background:#0f0f13; color:#f9fafb; padding:16px; border-radius:12px; border:1px solid #333; font-family:inherit; }
        .dakpub * { box-sizing:border-box; }
        .dakpub-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; border-bottom:2px solid #D4AF37; padding-bottom:12px; margin-bottom:14px; }
        .dakpub-title { margin:0; color:#FFD700; font-size:18px; font-weight:700; }
        .dakpub-badge { background:#1a1a1f; color:#4ade80; border:1px solid #16a34a; padding:6px 10px; border-radius:6px; font-size:10px; font-weight:700; }
        .dakpub-grid { display:grid; grid-template-columns:1fr; gap:14px; }
        @media(min-width:850px){ .dakpub-grid { grid-template-columns:300px 1fr; } }
        .dakpub-panel { background:#16161c; border:1px solid #443a18; border-radius:10px; padding:12px; }
        .dakpub-img { width:100%; height:240px; object-fit:contain; background:#0b0b0e; border-radius:8px; }
        .dakpub-field { margin-bottom:10px; }
        .dakpub-field label { display:block; font-size:11px; color:#D4AF37; margin-bottom:4px; font-weight:600; }
        .dakpub-field input, .dakpub-field select, .dakpub-field textarea { width:100%; padding:9px 10px; border-radius:6px; background:#0b0b0e; color:#fff; border:1px solid #444; font-size:12px; }
        .dakpub-row { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; }
        .dakpub-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
        .dakpub-btn { padding:10px 14px; border-radius:7px; border:0; font-weight:700; font-size:12px; cursor:pointer; }
        .dakpub-btn-gold { background:linear-gradient(135deg,#D4AF37,#FFD700); color:#050505; }
        .dakpub-btn-green { background:linear-gradient(135deg,#15803d,#16a34a); color:#fff; border:1px solid #4ade80; }
        .dakpub-btn-dark { background:#23232c; color:#e5e7eb; border:1px solid #555; }
        .dakpub-progress { margin-top:12px; background:#0b0b0e; border:1px solid #333; border-radius:8px; padding:10px; font-size:11px; color:#d1d5db; }
        .dakpub-bar { height:8px; background:#1f2937; border-radius:999px; overflow:hidden; margin-top:6px; }
        .dakpub-bar > div { height:100%; width:0%; background:linear-gradient(90deg,#D4AF37,#22c55e); transition:width .25s; }
        </style>
        <section class="dakpub">
            <div class="dakpub-top">
                <div>
                    <h2 class="dakpub-title">DAKPRO ÉLITE — PUBLISHER R2 + FIREBASE</h2>
                    <div style="font-size:11px;color:#9ca3af;">File d'attente : <strong id="dakpub-queue-count">${this.queue.length}</strong> produit(s) • Index léger RTDB + Gros médias/JSON R2</div>
                </div>
                <span class="dakpub-badge" id="dakpub-status">● PRÊT</span>
            </div>

            <div class="dakpub-grid">
                <div class="dakpub-panel">
                    <img id="dakpub-preview-img" class="dakpub-img" src="${escapeAttr(cleanImageUrl(p.image))}" alt="${escapeAttr(p.name || "Produit")}">
                    <div style="margin-top:8px;font-size:11px;color:#9ca3af;" id="dakpub-meta-info">
                        PID CJ : ${escapeHtml(p.pid || "—")} • Stock : ${Number(p.stock || 0)}
                    </div>
                    <div class="dakpub-actions">
                        <button type="button" class="dakpub-btn dakpub-btn-dark" id="dakpub-back-catalog">← Catalogue</button>
                        <button type="button" class="dakpub-btn dakpub-btn-dark" id="dakpub-prev-prod">◀ Préc.</button>
                        <button type="button" class="dakpub-btn dakpub-btn-dark" id="dakpub-next-prod">Suiv. ▶</button>
                    </div>
                </div>

                <div class="dakpub-panel">
                    <div class="dakpub-field">
                        <label>Titre du produit</label>
                        <input id="dakpub-nom" type="text" value="${escapeAttr(p.name || "")}">
                    </div>
                    <div class="dakpub-row">
                        <div class="dakpub-field">
                            <label>Catégorie DAKPRO</label>
                            <select id="dakpub-cat">
                                ${DEFAULT_CATEGORIES.map(c => `<option value="${escapeAttr(c)}" ${c === productCategoryValue ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
                            </select>
                        </div>
                        <div class="dakpub-field">
                            <label>Prix de vente (FCFA)</label>
                            <input id="dakpub-prix" type="number" value="${suggestedPrice}">
                        </div>
                        <div class="dakpub-field">
                            <label>Promo (FCFA, optionnel)</label>
                            <input id="dakpub-promo" type="number" placeholder="0">
                        </div>
                    </div>
                    <div class="dakpub-row">
                        <div class="dakpub-field">
                            <label>Affiliation (%)</label>
                            <input id="dakpub-aff" type="number" value="${CONFIG.commissions.affiliation}">
                        </div>
                        <div class="dakpub-field">
                            <label>Plateforme (%)</label>
                            <input id="dakpub-plat" type="number" value="${CONFIG.commissions.plateforme}">
                        </div>
                        <div class="dakpub-field">
                            <label>Options</label>
                            <div style="display:flex;gap:10px;padding-top:6px;font-size:12px;">
                                <label style="margin:0;color:#fff;"><input type="checkbox" id="dakpub-flash"> Flash</label>
                                <label style="margin:0;color:#fff;"><input type="checkbox" id="dakpub-reco" checked> Recommandé</label>
                            </div>
                        </div>
                    </div>
                    <div class="dakpub-field">
                        <label>Description complète (stockée dans R2 contenu.txt + meta.json)</label>
                        <textarea id="dakpub-desc" rows="4">${escapeHtml(parseDescription(p.description || ""))}</textarea>
                    </div>
                    <div class="dakpub-actions">
                        <button type="button" class="dakpub-btn dakpub-btn-gold" id="dakpub-publish-one">⬆ PUBLIER CE PRODUIT (R2 + RTDB)</button>
                        <button type="button" class="dakpub-btn dakpub-btn-green" id="dakpub-publish-bulk">🚀 PUBLIER TOUT LE LOT (${this.queue.length})</button>
                    </div>
                    <div class="dakpub-progress" id="dakpub-progress">
                        En attente de publication.
                        <div class="dakpub-bar"><div id="dakpub-bar-fill"></div></div>
                    </div>
                </div>
            </div>
        </section>
        `;
    }

    bindEvents() {
        const $ = s => this.container.querySelector(s);
        $("#dakpub-back-catalog")?.addEventListener("click", () => returnToCatalog());
        $("#dakpub-prev-prod")?.addEventListener("click", () => this.selectQueueIndex(this.activeIndex - 1));
        $("#dakpub-next-prod")?.addEventListener("click", () => this.selectQueueIndex(this.activeIndex + 1));
        $("#dakpub-cat")?.addEventListener("change", (e) => {
            manualCategoryOverride = e.target.value;
            productCategoryValue = e.target.value;
        });
        $("#dakpub-publish-one")?.addEventListener("click", () => this.publishCurrentProduct());
        $("#dakpub-publish-bulk")?.addEventListener("click", () => this.publishQueueInBulk());
    }

    selectQueueIndex(idx) {
        if (!this.queue.length) return;
        this.activeIndex = (idx + this.queue.length) % this.queue.length;
        this.product = this.queue[this.activeIndex] || {};
        this.product.image = cleanImageUrl(this.product.image || this.product.bigImage || this.product.productImage);
        manualCategoryOverride = null;
        productCategoryValue = detectCategoryIntelligently(this.product, "");
        this.render();
        this.bindEvents();
        this.fetchDetailsAndVariants();
    }

    setProgress(text, pct = 0) {
        const box = this.container?.querySelector("#dakpub-progress");
        const fill = this.container?.querySelector("#dakpub-bar-fill");
        if (box) box.firstChild.textContent = text + " ";
        if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    }

    setStatus(msg) {
        const el = this.container?.querySelector("#dakpub-status");
        if (el) el.textContent = msg;
    }

    async fetchDetailsAndVariants() {
        const p = this.product;
        if (!p?.pid) return;
        const affPct = Number(this.container?.querySelector("#dakpub-aff")?.value ?? CONFIG.commissions.affiliation);
        const platPct = Number(this.container?.querySelector("#dakpub-plat")?.value ?? CONFIG.commissions.plateforme);

        const vars = Array.isArray(p.variants) && p.variants.length
            ? p.variants
            : await this.fetchVariantsForItem(p, affPct, platPct);
        this.variants = vars;
        variantsArray = vars;

        const baseUsd = Number(p.price || p.sellPrice || 0);
        const baseFcfa = Math.round(baseUsd * CONFIG.exchangeRate);
        wholesaleTiersArray = extractCJWholesaleTiers(p.rawDetail || {}, {}, p, baseFcfa, affPct + platPct);

        const metaEl = this.container?.querySelector("#dakpub-meta-info");
        if (metaEl) {
            metaEl.textContent = `PID CJ : ${p.pid} • Stock : ${Number(p.stock || 0)} • Variantes : ${this.variants.length}`;
        }
    }

    async fetchVariantsForItem(item, affPct, platPct) {
        if (!item || !item.pid) return [];
        const cacheKey = `${item.pid}_${affPct}_${platPct}`;
        if (variantFetchCache.has(cacheKey)) return variantFetchCache.get(cacheKey);
        try {
            const res = await fetchWithTimeout(`${CONFIG.API}?action=variants&pid=${item.pid}`, {}, CONFIG.R2.fetchTimeoutMs);
            const json = await res.json();
            const dataObj = json?.data || json || {};
            const rawVar = dataObj.variants || dataObj.list || json.variants || json.list || (Array.isArray(json?.data) ? json.data : []);
            const rate = CONFIG.exchangeRate;
            const totalMarginPercent = affPct + platPct;
            const fallbackImg = cleanImageUrl(item.image || item.bigImage || item.productImage);

            const mapped = rawVar.map((v, i) => {
                const vImg = cleanImageUrl(v.variantImage || v.image || fallbackImg);
                const vBaseUSD = Number(v.variantPrice || v.price || item.price || item.sellPrice || 0);
                const vBaseFCFA = Math.round(vBaseUSD * rate);
                const vMargin = Math.round(vBaseFCFA * (totalMarginPercent / 100));
                return {
                    id: v.variantId || `var_${i}`,
                    baseUsd: vBaseUSD,
                    couleur: v.variantNameEn || v.variantName || `Variante ${i + 1}`,
                    prix: vBaseFCFA + vMargin,
                    stock: Number(v.variantStock || 50),
                    image: vImg
                };
            });
            variantFetchCache.set(cacheKey, mapped);
            return mapped;
        } catch (_) {
            return [];
        }
    }

    buildPayloadForItem(item, options = {}) {
        const {
            prodId: forcedProdId,
            nom,
            prix,
            promoValue = null,
            variantes = [],
            tiers = [],
            image = "",
            categorie,
            affPct,
            platPct,
            isFlash,
            isRecommande,
            metaKey = "",
            metaUrl = "",
            texteR2Key = "",
            texteUrl = ""
        } = options;

        const margeAppliquee = affPct + platPct;
        const prodId = forcedProdId || push(ref(this.db, CONFIG.FIREBASE_PATH)).key;
        const finalImage = cleanImageUrl(image);

        const payload = {
            id: prodId,
            nom: String(nom || "").slice(0, 100),
            cat: String(categorie || "").slice(0, 60),
            prix,
            img: finalImage,
            metaKey: metaKey || `${CONFIG.R2.path}${prodId}/meta.json`,
            metaUrl: metaUrl || "",
            txtKey: texteR2Key || "",
            txtUrl: texteUrl || "",
            vCount: Array.isArray(variantes) ? variantes.length : 0,
            tCount: Array.isArray(tiers) ? tiers.length : 0,
            marge: margeAppliquee,
            comm: `${affPct}/${platPct}`,
            flash: Boolean(isFlash),
            reco: Boolean(isRecommande),
            actif: true,
            createdAt: serverTimestamp()
        };

        if (promoValue && promoValue > 0) payload.promo = promoValue;
        return { prodId, payload };
    }

    async publishSingleEntry(item, options = {}) {
        const {
            nom,
            vendeurNom,
            prixBase,
            prix,
            promoValue = null,
            description = "",
            variantes = [],
            tiers = [],
            image = "",
            categorie,
            affPct,
            platPct,
            isFlash,
            isRecommande,
            vendeurUid
        } = options;

        const newRef = push(ref(this.db, CONFIG.FIREBASE_PATH));
        const prodId = newRef.key;
        const pubFolder = `${CONFIG.R2.path}${prodId}`;
        const imageR2Key = `${pubFolder}/image.jpg`;
        const urlCache = new Map();

        const stats = {
            mainUploaded: false,
            variantsUploaded: 0,
            variantsTotal: 0,
            metaUploaded: false,
            txtUploaded: false
        };

        const mirroredMain = await mirrorRemoteImageToR2(image, imageR2Key, urlCache);
        const finalImageUrl = mirroredMain.url;
        const finalImageKey = mirroredMain.key || imageR2Key;
        stats.mainUploaded = Boolean(mirroredMain.uploaded);

        const limitedVariants = (variantes || []).slice(0, CONFIG.R2.maxVariantsR2);
        stats.variantsTotal = limitedVariants.length;

        const preparedVariants = await mapWithConcurrency(
            limitedVariants,
            CONFIG.R2.variantConcurrency,
            async (v, idx) => {
                const safeColor = sanitizeFileName(v.couleur || `variante_${idx + 1}`);
                const varKey = `${pubFolder}/variantes/${idx + 1}_${safeColor}.jpg`;
                const varSrc = cleanImageUrl(v.image || finalImageUrl);
                const mirroredVar = await mirrorRemoteImageToR2(varSrc, varKey, urlCache);
                if (mirroredVar.uploaded) stats.variantsUploaded++;
                return {
                    id: v.id || `var_${idx}`,
                    couleur: v.couleur || `Variante ${idx + 1}`,
                    prix: v.prix ?? prix,
                    stock: v.stock ?? 10,
                    image: mirroredVar.url,
                    r2Key: mirroredVar.key || varKey
                };
            }
        );

        const texteR2Key = `${pubFolder}/contenu.txt`;
        const texteComplet = typeof description === "string" ? description.trim() : "";
        let finalTexteUrl = "";
        let finalTexteKey = "";

        const metaKey = `${pubFolder}/meta.json`;
        let finalMetaUrl = "";
        let finalMetaKey = "";
        const gallery = Array.from(new Set([
            finalImageUrl,
            ...(Array.isArray(item.images) ? item.images.map(cleanImageUrl) : []),
            ...(Array.isArray(item.gallery) ? item.gallery.map(cleanImageUrl) : []),
            ...preparedVariants.map(v => v.image)
        ])).filter(Boolean);

        const preparedTiers = normalizeTiers(tiers, prixBase, affPct + platPct);

        const txtPromise = texteComplet.length > 0
            ? uploadFileToR2({
                fileOrBlob: new Blob([texteComplet], { type: "text/plain;charset=utf-8" }),
                key: texteR2Key,
                contentType: "text/plain; charset=utf-8"
            }).then(up => {
                finalTexteUrl = up.url;
                finalTexteKey = up.key;
                stats.txtUploaded = true;
            }).catch(err => console.warn("Upload contenu.txt R2 ignoré :", err?.message || err))
            : Promise.resolve();

        const metaBundle = {
            id: prodId,
            cjPid: String(item.pid || ""),
            sku: String(item.sku || ""),
            nom,
            nom_en: item.productNameEn || item.name_en || nom,
            categorie,
            vendeurNom,
            vendeurId: vendeurUid,
            prix,
            prixBase,
            prixPromo: promoValue,
            devise: "FCFA",
            image: finalImageUrl,
            imageKey: finalImageKey,
            gallery,
            description: texteComplet,
            contenuUrl: finalTexteUrl,
            variantes: preparedVariants,
            wholesaleTiers: preparedTiers,
            commissions: {
                seller: Math.max(0, 100 - (affPct + platPct)),
                affiliate: affPct,
                platform: platPct
            }
        };

        await txtPromise;
        metaBundle.contenuUrl = finalTexteUrl;

        try {
            const up = await uploadFileToR2({
                fileOrBlob: new Blob([JSON.stringify(metaBundle)], { type: "application/json;charset=utf-8" }),
                key: metaKey,
                contentType: "application/json; charset=utf-8"
            });
            finalMetaUrl = up.url;
            finalMetaKey = up.key;
            stats.metaUploaded = true;
        } catch (err) {
            console.warn("Upload meta.json R2 ignoré :", err?.message || err);
        }

        const { payload } = this.buildPayloadForItem(item, {
            prodId,
            nom,
            prix,
            promoValue,
            variantes: preparedVariants,
            tiers: preparedTiers,
            image: finalImageUrl,
            categorie,
            affPct,
            platPct,
            isFlash,
            isRecommande,
            metaKey: finalMetaKey || metaKey,
            metaUrl: finalMetaUrl,
            texteR2Key: finalTexteKey,
            texteUrl: finalTexteUrl
        });

        await set(ref(this.db, `${CONFIG.FIREBASE_PATH}/${prodId}`), payload);
        return { prodId, payload, metaUrl: finalMetaUrl, stats };
    }

    async publishCurrentProduct() {
        const $ = s => this.container.querySelector(s);
        const item = this.product || {};
        const nom = ($("#dakpub-nom")?.value || item.name || "Produit CJ").trim();
        const categorie = manualCategoryOverride || $("#dakpub-cat")?.value || detectCategoryIntelligently(item);
        const prix = Math.max(1, Number($("#dakpub-prix")?.value || 0));
        const promoVal = Number($("#dakpub-promo")?.value || 0);
        const promoValue = promoVal > 0 ? promoVal : null;
        const affPct = Math.max(0, Number($("#dakpub-aff")?.value ?? CONFIG.commissions.affiliation));
        const platPct = Math.max(0, Number($("#dakpub-plat")?.value ?? CONFIG.commissions.plateforme));
        const isFlash = Boolean($("#dakpub-flash")?.checked);
        const isRecommande = Boolean($("#dakpub-reco")?.checked);
        const description = $("#dakpub-desc")?.value || "";
        const prixBase = Math.round(Number(item.price || item.sellPrice || 0) * CONFIG.exchangeRate);
        const user = this.auth?.currentUser;

        this.setStatus("● PUBLICATION R2...");
        this.setProgress("Envoi des médias & métadonnées vers Cloudflare R2...", 35);

        const res = await this.publishSingleEntry(item, {
            nom,
            vendeurNom: user?.displayName || "DAKPRO ÉLITE",
            vendeurUid: user?.uid || "anonymous",
            prixBase,
            prix,
            promoValue,
            description,
            variantes: this.variants.length ? this.variants : variantsArray,
            tiers: wholesaleTiersArray,
            image: item.image,
            categorie,
            affPct,
            platPct,
            isFlash,
            isRecommande
        });

        this.setProgress(`Publié (${res.prodId}) — R2 meta: ${res.stats.metaUploaded ? "OK" : "local"}`, 100);
        this.setStatus("● PUBLIÉ");
        return res;
    }

    async publishQueueInBulk() {
        if (this.bulkPublishing) return;
        this.bulkPublishing = true;
        this.setStatus("● LOT EN COURS...");

        const total = this.queue.length;
        let done = 0;

        try {
            await mapWithConcurrency(
                this.queue,
                CONFIG.R2.bulkConcurrency,
                async (item) => {
                    const affPct = CONFIG.commissions.affiliation;
                    const platPct = CONFIG.commissions.plateforme;
                    const baseUsd = Number(item.price || item.sellPrice || 0);
                    const prixBase = Math.round(baseUsd * CONFIG.exchangeRate);
                    const prix = Math.max(100, computeTieredPrice(prixBase, affPct + platPct, 0));
                    const categorie = detectCategoryIntelligently(item, productCategoryValue);
                    const vars = Array.isArray(item.variants) && item.variants.length
                        ? item.variants
                        : await this.fetchVariantsForItem(item, affPct, platPct);
                    const user = this.auth?.currentUser;

                    await this.publishSingleEntry(item, {
                        nom: item.name || "Produit CJ",
                        vendeurNom: user?.displayName || "DAKPRO ÉLITE",
                        vendeurUid: user?.uid || "anonymous",
                        prixBase,
                        prix,
                        promoValue: null,
                        description: parseDescription(item.description || ""),
                        variantes: vars,
                        tiers: extractCJWholesaleTiers(item.rawDetail || {}, {}, item, prixBase, affPct + platPct),
                        image: item.image,
                        categorie,
                        affPct,
                        platPct,
                        isFlash: false,
                        isRecommande: true
                    });

                    done++;
                    this.setProgress(`Publication en masse : ${done}/${total} produit(s) envoyés (R2 + RTDB)`, (done / total) * 100);
                },
                CONFIG.R2.bulkPauseMs
            );
            this.setStatus(`● LOT TERMINÉ (${done}/${total})`);
        } catch (err) {
            console.error("Erreur publication en masse:", err);
            this.setStatus("● ERREUR LOT");
            this.setProgress(`Erreur après ${done}/${total} : ${err?.message || err}`, (done / total) * 100);
        } finally {
            this.bulkPublishing = false;
        }
    }
}

export function initPublisher(product, containerId = "module-container") {
    const payload = product ?? window.dpeActivePublisherPayload?.products ?? window.dpeActivePublisherPayload?.product ?? null;
    window.dakproPublisherInstance = new DakproCJPublisher(payload, containerId);
    return window.dakproPublisherInstance;
}

window.initDakproPublisher = initPublisher;

document.addEventListener("dakpro:publisherBridge", (e) => {
    const detail = e?.detail;
    if (!detail) return;
    const target = detail.mode === "bulk" ? detail.queue : (detail.product || detail.queue);
    initPublisher(target, detail.containerId || "module-container");
});
