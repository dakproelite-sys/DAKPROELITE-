// ============================================================
// DAKPRO ÉLITE — dakpro-cj-publisher-r2.js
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
        variantConcurrency: 4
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

function cleanImageUrl(url) {
    if (!url) return "https://i.postimg.cc/WpSc29mX/file-00000000ca8872438c17222eb828bc0c.png";
    let trimmed = String(url).trim();
    if (trimmed.startsWith("//")) {
        return "https:" + trimmed;
    }
    return trimmed;
}

function parseDescription(rawDesc) {
    if (!rawDesc) return "";
    let tempDiv = document.createElement("div");
    tempDiv.innerHTML = rawDesc;
    let text = tempDiv.textContent || tempDiv.innerText || "";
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

async function mapWithConcurrency(items, concurrency, mapper) {
    const results = new Array(items.length);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
        while (cursor < items.length) {
            const idx = cursor++;
            results[idx] = await mapper(items[idx], idx);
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

    const response = await fetch(CONFIG.R2.workerUrl, {
        method: "POST",
        body: formData
    });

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

    return {
        url: data.url,
        key: data.key
    };
}

async function fetchImageBlobWithFallback(url) {
    try {
        const imgResp = await fetch(url, { mode: "cors" });
        if (imgResp.ok) {
            return await imgResp.blob();
        }
    } catch (_) {
        // Tentative de secours via proxy API CJ si CORS bloque
    }

    const proxyUrl = `${CONFIG.API}?action=proxy_image&url=${encodeURIComponent(url)}`;
    const proxyResp = await fetch(proxyUrl);
    if (!proxyResp.ok) {
        throw new Error(`HTTP ${proxyResp.status}`);
    }
    const contentType = proxyResp.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
        throw new Error("Proxy JSON non-image");
    }
    return await proxyResp.blob();
}

async function mirrorRemoteImageToR2(imageUrl, key) {
    const cleaned = cleanImageUrl(imageUrl);
    if (!cleaned) return { url: cleaned, key, uploaded: false, reason: "empty_url" };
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
        return { url: uploaded.url, key: uploaded.key, uploaded: true, reason: "ok" };
    } catch (err) {
        return {
            url: cleaned,
            key,
            uploaded: false,
            reason: err?.message || "cors_or_network"
        };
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
        const res = await fetch(url);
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

        this.product = this.queue[0] || {};
        this.product.image = cleanImageUrl(this.product.image || this.product.bigImage || this.product.productImage);

        this.containerId = containerId;
        this.container = document.getElementById(containerId);
        this.db = getDatabase();
        this.auth = getAuth();
        this.variants = [];

        const initBase = Math.round(Number(this.product.price || this.product.sellPrice || 0) * CONFIG.exchangeRate);
        const initMargin = (CONFIG.commissions.affiliation || 5) + (CONFIG.commissions.plateforme || 25);
        wholesaleTiersArray = normalizeTiers(CONFIG.defaultWholesaleTiers, initBase, initMargin);

        manualCategoryOverride = null;
        productCategoryValue = detectCategoryIntelligently(this.product, "");

        this.render();
        this.fetchDetailsAndVariants();
    }

    syncCategoryUI(catName, icon = "📁") {
        productCategoryValue = catName;
        window.productCategoryValue = catName;
        const selectedIcon = document.getElementById("dpeSelectedIcon");
        const selectedText = document.getElementById("dpeSelectedText");
        if (selectedIcon) selectedIcon.textContent = icon;
        if (selectedText) selectedText.textContent = catName;
    }

    resolveItemCategory(item = {}, explicitCategory = "") {
        if (explicitCategory && String(explicitCategory).trim() && String(explicitCategory).trim() !== "Général") {
            return String(explicitCategory).trim();
        }
        if (manualCategoryOverride && String(manualCategoryOverride).trim()) {
            return String(manualCategoryOverride).trim();
        }
        return detectCategoryIntelligently(item, "");
    }

    render() {
        const initialPriceUSD = Number(this.product.price || 0);
        const baseCostFCFA = Math.round(initialPriceUSD * CONFIG.exchangeRate);
        const defaultAff = CONFIG.commissions.affiliation || 5;
        const defaultPlat = CONFIG.commissions.plateforme || 25;
        const defaultMargin = defaultAff + defaultPlat;
        const defaultFinalFCFA = Math.round(baseCostFCFA * (1 + defaultMargin / 100));

        this.container.innerHTML = `
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css">
        <style>
            * { box-sizing: border-box; }
            .pub-container { width: 100%; color: #f5f5f7; font-family: system-ui, -apple-system, sans-serif; background: #0d0d11; padding: 15px; border-radius: 12px; }
            .pub-title { color: #ffcc00; font-size: 18px; font-weight: 900; text-transform: uppercase; margin-bottom: 20px; border-left: 4px solid #ffcc00; padding-left: 10px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
            .dakcj-back-btn { background: #16161c; color: #ffcc00; border: 1px solid #ffcc00; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 11px; text-transform: none; }
            .pub-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; }
            .pub-card { background: #13131a; border: 1px solid #282836; border-radius: 12px; padding: 20px; box-shadow: 0 4px 20px rgba(0, 0, 0, .5); }
            .pub-card-title { font-size: 14px; font-weight: 900; color: #ffcc00; text-transform: uppercase; margin-bottom: 15px; border-bottom: 1px solid #282836; padding-bottom: 10px; display: flex; align-items: center; justify-content: space-between; }
            
            .form-group { display: flex; flex-direction: column; gap: 6px; margin-bottom: 15px; }
            .form-group label { font-size: 11px; color: #a1a1aa; font-weight: 700; text-transform: uppercase; display: flex; align-items: center; gap: 6px; }
            .form-group label i { color: #ffcc00; }
            .form-group input, .form-group select, .form-group textarea { width: 100%; background: #0d0d11; border: 1px solid #282836; color: #ffcc00; padding: 10px 12px; border-radius: 6px; font-size: 13px; outline: none; }
            .form-group textarea { resize: vertical; min-height: 120px; }

            .price-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px; }
            
            .checkbox-group { display: flex; gap: 15px; margin-bottom: 15px; background: #0a0c10; padding: 10px; border-radius: 8px; border: 1px solid #282836; }
            .checkbox-item { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #ffcc00; font-weight: 700; cursor: pointer; }
            .checkbox-item input { width: auto; cursor: pointer; }

            .variant-box { background: #0a0c10; border: 1px dashed #ffcc00; border-radius: 8px; padding: 12px; margin-bottom: 15px; }
            .variant-title { font-size: 11px; font-weight: 800; color: #ffcc00; margin-bottom: 10px; text-transform: uppercase; display: flex; justify-content: space-between; align-items: center; }
            .variant-list { margin-top: 10px; display: flex; flex-direction: column; gap: 8px; max-height: 350px; overflow-y: auto; padding-right: 4px; }
            .variant-card-item { display: flex; flex-direction: column; gap: 6px; background: #13131a; padding: 10px; border-radius: 8px; border: 1px solid #282836; }
            .variant-card-top { display: flex; align-items: center; gap: 10px; }
            .variant-card-top img { width: 45px; height: 45px; object-fit: cover; border-radius: 6px; border: 1px solid #ffcc00; background: #000; flex-shrink: 0; }
            .variant-card-inputs { display: grid; grid-template-columns: 2fr 1fr 1fr auto; gap: 6px; align-items: center; width: 100%; }
            .variant-card-inputs input { background: #050505; border: 1px solid #282836; color: #ffcc00; padding: 6px 8px; border-radius: 4px; font-size: 11px; width: 100%; }
            .btn-remove-variant { color: #ef4444; cursor: pointer; background: transparent; border: none; font-size: 16px; font-weight: 900; padding: 4px 8px; }

            .tiers-box { background: #0a0c10; border: 1px solid #3b82f6; border-radius: 8px; padding: 12px; margin-bottom: 15px; }
            .tiers-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
            .tiers-title { font-size: 11px; font-weight: 800; color: #60a5fa; text-transform: uppercase; }
            .btn-add-tier { background: #172554; color: #93c5fd; border: 1px solid #3b82f6; padding: 4px 10px; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 700; }
            .tier-row { display: grid; grid-template-columns: 1fr 1fr 1fr 1.2fr auto; gap: 6px; align-items: center; margin-bottom: 6px; }
            .tier-row input { background: #050505; border: 1px solid #282836; color: #f5f5f7; padding: 6px 8px; border-radius: 4px; font-size: 11px; width: 100%; }
            .tier-calc-bar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; background: #050505; border: 1px solid #282836; border-radius: 6px; padding: 10px; margin-top: 8px; font-size: 11px; }
            .tier-calc-result { grid-column: 1 / -1; color: #22c55e; font-weight: 800; line-height: 1.5; }

            .commission-box { background: #0d0d11; border: 1px solid #ffcc00; border-radius: 8px; padding: 12px; margin-top: 10px; }
            .commission-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; margin-bottom: 8px; }
            .commission-input input { width: 100%; background: #050505; border: 1px solid #333; color: #ffcc00; padding: 8px; border-radius: 6px; text-align: center; font-weight: 800; }
            .commission-calc-info { font-size: 10px; color: #22c55e; text-align: center; font-weight: 700; background: #050505; padding: 8px; border-radius: 6px; border: 1px solid #282836; line-height: 1.5; white-space: pre-line; }

            .publish-actions-row { display: grid; grid-template-columns: 1fr; gap: 10px; margin-top: 15px; }
            .btn-pub-single { background: linear-gradient(135deg, #eab308, #ca8a04); color: #050505; font-weight: 900; border: 1px solid #fde047; padding: 12px 20px; border-radius: 8px; cursor: pointer; transition: .2s; text-transform: uppercase; font-size: 12px; width: 100%; }
            .btn-pub-all { background: linear-gradient(135deg, #16a34a, #15803d); color: #ffffff; font-weight: 900; border: 1px solid #4ade80; padding: 14px 25px; border-radius: 8px; cursor: pointer; transition: .2s; text-transform: uppercase; font-size: 13px; width: 100%; }
            .btn-pub-all:disabled, .btn-pub-single:disabled { opacity: 0.5; cursor: not-allowed; }

            .bulk-queue-panel { background: #13131a; border: 1px solid #282836; border-radius: 12px; padding: 16px; margin-top: 20px; }
            .bulk-queue-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
            .bulk-queue-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; max-height: 520px; overflow-y: auto; padding-right: 4px; }
            .bulk-item-card { background: #0a0c10; border: 1px solid #282836; border-radius: 8px; padding: 8px; display: flex; flex-direction: column; justify-content: space-between; gap: 6px; cursor: pointer; transition: .15s; }
            .bulk-item-card.active { border-color: #ffcc00; box-shadow: 0 0 10px rgba(255, 204, 0, 0.25); }
            .bulk-item-card img { width: 100%; height: 95px; object-fit: contain; background: #050505; border-radius: 6px; }
            .bulk-item-name { font-size: 11px; font-weight: 700; color: #f5f5f7; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
            .bulk-item-meta { font-size: 10px; color: #ffcc00; font-weight: 700; }
            .bulk-pager { display: flex; justify-content: center; align-items: center; gap: 10px; margin-top: 12px; font-size: 11px; }
            .bulk-pager button { background: #0d0d11; color: #ffcc00; border: 1px solid #ffcc00; padding: 5px 10px; border-radius: 6px; cursor: pointer; font-weight: 700; }
            .bulk-pager button:disabled { opacity: 0.4; cursor: not-allowed; }
            
            .preview-box { min-height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0d0d11; border: 1px dashed #282836; border-radius: 8px; padding: 15px; gap: 8px; }
            .status-box { margin-bottom: 15px; padding: 10px; border-radius: 8px; font-size: 11px; font-weight: 700; background: #050505; border: 1px solid #282836; color: #ffcc00; text-align: center; }

            .dpe-cat-toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 6px; }
            .dpe-copy-cat-btn { background: #16161c; color: #ffcc00; border: 1px solid #d4af37; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 700; }
            .dpe-reset-cat-btn { background: #16161c; color: #22c55e; border: 1px solid #22c55e; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 700; }
            .dpe-select-container { position: relative; width: 100%; max-width: 100%; margin: 0 0 8px 0; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; user-select: none; }
            .dpe-select-trigger { background-color: #0a0a0a; border: 1.5px solid #d4af37; border-radius: 10px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; color: #ffffff; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.75); }
            .dpe-select-trigger:hover { background-color: #14120c; }
            .dpe-trigger-left { display: flex; align-items: center; gap: 8px; font-size: 0.9rem; font-weight: 700; }
            .dpe-trigger-icon { font-size: 1.2rem; }
            .dpe-trigger-arrow { color: #d4af37; font-size: 0.8rem; transition: transform 0.2s ease; }
            .dpe-select-container.open .dpe-trigger-arrow { transform: rotate(180deg); }
            .dpe-select-dropdown { display: none; position: absolute; top: calc(100% + 6px); left: 0; right: 0; background-color: #0c0c0c; border: 1px solid #3d3116; border-radius: 10px; z-index: 9999; box-shadow: 0 15px 35px rgba(0, 0, 0, 0.95); overflow: hidden; }
            .dpe-select-container.open .dpe-select-dropdown { display: block; }
            .dpe-dropdown-search-wrap { padding: 10px; background-color: #121212; border-bottom: 1px solid #241e10; display: flex; gap: 6px; }
            .dpe-dropdown-search { flex: 1; box-sizing: border-box; background-color: #050505; border: 1px solid #d4af37; color: #ffffff; padding: 8px 10px; border-radius: 6px; font-size: 0.85rem; outline: none; }
            .dpe-custom-submit-btn { background: linear-gradient(135deg, #d4af37 0%, #aa8520 100%); color: #050505; font-weight: 700; border: none; border-radius: 6px; padding: 0 12px; cursor: pointer; font-size: 0.8rem; white-space: nowrap; }
            .dpe-options-list { max-height: 300px; overflow-y: auto; padding: 6px; }
            .dpe-options-list::-webkit-scrollbar { width: 4px; }
            .dpe-options-list::-webkit-scrollbar-thumb { background: #4a3b18; border-radius: 4px; }
            .dpe-group-label { font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #d4af37; padding: 10px 6px 4px; letter-spacing: 0.6px; grid-column: 1 / -1; border-bottom: 1px solid #1f190d; margin-top: 4px; }
            .dpe-grid-options { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; padding-top: 4px; }
            @media (min-width: 640px) { .dpe-grid-options { grid-template-columns: repeat(4, 1fr); } }
            .dpe-option-card { background-color: #111111; border: 1px solid #222222; border-radius: 6px; padding: 8px 6px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; cursor: pointer; transition: all 0.15s ease; }
            .dpe-option-card:hover { background-color: #1c170b; border-color: #d4af37; }
            .dpe-option-card.selected { background-color: #241d0d; border-color: #d4af37; box-shadow: 0 0 8px rgba(212, 175, 55, 0.2); }
            .dpe-opt-icon { font-size: 1.2rem; line-height: 1; }
            .dpe-opt-text { font-size: 0.68rem; font-weight: 600; color: #f0f0f0; line-height: 1.2; }
        </style>

        <div class="pub-container">
            <div class="pub-title">
                <span>📦 Publication CJ — DAKPROÉLITE</span>
                <button type="button" class="dakcj-back-btn" id="dakcj-back">← Retour au Catalogue</button>
            </div>
            <div id="adminPublicationStatus" class="status-box">Produit CJ chargé avec succès. Prêt pour la publication vers Cloudflare R2 (${this.queue.length} article(s) en file)</div>

            <div class="pub-grid">
                <div class="pub-card">
                    <div class="pub-card-title">📝 Informations de l'Article CJ</div>

                    <div class="form-group">
                        <label><i class="fa-solid fa-list"></i> Catégorie de l'Article (Auto-détectée, modifiable ou saisie libre)</label>
                        <div class="dpe-cat-toolbar">
                            <button type="button" class="dpe-copy-cat-btn" id="dpeCopyCategoryBtn">📋 Copier catégorie</button>
                            <button type="button" class="dpe-reset-cat-btn" id="dpeAutoDetectCatBtn">✨ Auto-détecter</button>
                        </div>
                        <div class="dpe-select-container" id="dpeCjSelectorBox">
                            <div class="dpe-select-trigger" id="dpeSelectTrigger">
                                <div class="dpe-trigger-left">
                                    <span class="dpe-trigger-icon" id="dpeSelectedIcon">📁</span>
                                    <span id="dpeSelectedText">${escapeAttr(productCategoryValue)}</span>
                                </div>
                                <span class="dpe-trigger-arrow">▼</span>
                            </div>
                            <div class="dpe-select-dropdown" id="dpeSelectDropdown">
                                <div class="dpe-dropdown-search-wrap">
                                    <input type="text" id="dpeDropdownSearch" class="dpe-dropdown-search" placeholder="🔎 Rechercher ou saisir une catégorie...">
                                    <button type="button" id="dpeCustomSubmitBtn" class="dpe-custom-submit-btn">OK</button>
                                </div>
                                <div class="dpe-options-list" id="dpeOptionsList">
                                    <div class="dpe-grid-options" id="dpeGridContainer"></div>
                                </div>
                            </div>
                        </div>
                        <input type="text" id="adminCategorieInput" list="dakproCategoriesList" value="${escapeAttr(productCategoryValue)}" placeholder="Ou écrivez directement la catégorie de votre choix...">
                        <datalist id="dakproCategoriesList">
                            ${DEFAULT_CATEGORIES.map(cat => `<option value="${escapeAttr(cat)}"></option>`).join("")}
                        </datalist>
                    </div>

                    <div class="form-group">
                        <label><i class="fa-solid fa-user"></i> Nom du Vendeur / Boutique</label>
                        <input type="text" id="adminVendeurNom" value="CJdropshipping International">
                    </div>

                    <div class="form-group">
                        <label><i class="fa-solid fa-heading"></i> Nom de l'Article</label>
                        <input type="text" id="adminProductName" value="${escapeAttr(this.product.name || this.product.productNameEn || '')}">
                    </div>

                    <div class="price-grid">
                        <div class="form-group">
                            <label><i class="fa-solid fa-coins"></i> Prix Réel de Base (CJ en FCFA)</label>
                            <input type="number" id="adminBasePrice" value="${baseCostFCFA}" readonly style="color: #9ca3af; background: #050505;">
                        </div>
                        <div class="form-group">
                            <label><i class="fa-solid fa-money-bill"></i> Prix Final Calculé (FCFA)</label>
                            <input type="number" id="adminProductPrice" value="${defaultFinalFCFA}" min="0" step="0.01">
                        </div>
                    </div>

                    <div class="form-group">
                        <label><i class="fa-solid fa-tag"></i> Prix Promo (Optionnel)</label>
                        <input type="number" id="adminProductPromoPrice" placeholder="Ex: 22000" min="0" step="0.01">
                    </div>

                    <div class="checkbox-group">
                        <label class="checkbox-item">
                            <input type="checkbox" id="isFlashCheck"> 🔥 Offre Flash
                        </label>
                        <label class="checkbox-item">
                            <input type="checkbox" id="isRecommandeCheck" checked> ⭐ Recommandé / Sponsorisé
                        </label>
                    </div>

                    <div class="tiers-box">
                        <div class="tiers-header">
                            <span class="tiers-title">📊 Paliers Gros & Détail (R2 meta.json)</span>
                            <button type="button" id="dpeAddTierBtn" class="btn-add-tier">+ Palier</button>
                        </div>
                        <div id="wholesaleTiersList"></div>
                        <div class="tier-calc-bar">
                            <div>
                                <label style="font-size:10px;color:#a1a1aa;display:block;margin-bottom:4px;">Calculatrice — Quantité choisie</label>
                                <input type="number" id="tierCalcQtyInput" value="10" min="1" style="background:#0d0d11;border:1px solid #3b82f6;color:#ffcc00;padding:6px 8px;border-radius:4px;width:100%;">
                            </div>
                            <div>
                                <label style="font-size:10px;color:#a1a1aa;display:block;margin-bottom:4px;">Mode actif</label>
                                <div id="tierCalcBadge" style="padding:6px 8px;background:#13131a;border:1px solid #282836;border-radius:4px;color:#60a5fa;font-weight:700;">Demi-gros</div>
                            </div>
                            <div id="tierCalcSummary" class="tier-calc-result"></div>
                        </div>
                    </div>

                    <div class="variant-box">
                        <div class="variant-title">
                            <span>🎨 Variantes CJ & Photos Synchronisées</span>
                            <span id="variantCounter" style="color:#22c55e; font-size:10px;">0 variante(s)</span>
                        </div>
                        <div id="variantList" class="variant-list">
                            <div style="text-align:center; color:#777; font-size:11px; padding:10px;">Chargement automatique des variantes CJ...</div>
                        </div>
                    </div>

                    <div class="form-group">
                        <label><i class="fa-solid fa-align-left"></i> Description Officielle de l'Article (CJ)</label>
                        <textarea id="adminProductDescription">${escapeAttr(parseDescription(this.product.description || this.product.desc || ""))}</textarea>
                    </div>

                    <div class="commission-box">
                        <div class="commission-title" style="font-size:11px;font-weight:800;color:#ffcc00;margin-bottom:8px;">💰 Répartition des Commissions & Marge (5% + 25% = 30%)</div>
                        <div class="commission-grid">
                            <div class="commission-input">
                                <label style="font-size:9px;color:#aaa;">Affiliation (%)</label>
                                <input type="number" id="adminCommissionAffiliation" value="${defaultAff}" min="0" max="100" style="color:#ffcc00;">
                            </div>
                            <div class="commission-input">
                                <label style="font-size:9px;color:#aaa;">Plateforme (%)</label>
                                <input type="number" id="adminCommissionPlateforme" value="${defaultPlat}" min="0" max="100" style="color:#3b82f6;">
                            </div>
                        </div>
                        <div id="commissionCalcDisplay" class="commission-calc-info">
                            Marge totale (30%) : 0 FCFA | Affiliation (5%) : 0 FCFA | Plateforme (25%) : 0 FCFA
                        </div>
                    </div>

                    <div class="publish-actions-row">
                        <button type="button" id="adminPublishSingleProduct" class="btn-pub-single">📤 Publier l'Article Actif sur Cloudflare R2</button>
                        <button type="button" id="adminPublishAllProducts" class="btn-pub-all">⚡ Publier Tous les Produits & Variantes (${this.queue.length})</button>
                    </div>
                </div>

                <div class="pub-card">
                    <div class="pub-card-title">👁️ Aperçu de l'Image Officielle CJ</div>
                    <div id="adminPreviewBox" class="preview-box">
                        <img id="imagePreviewImg" src="${escapeAttr(this.product.image)}" style="width:100%; max-height:280px; object-fit:contain; border-radius:6px; background:#0b0b0e;" referrerpolicy="no-referrer" crossorigin="anonymous">
                    </div>
                </div>
            </div>

            <div class="bulk-queue-panel" id="dpeBulkQueuePanel">
                <div class="bulk-queue-header">
                    <div style="font-size:13px;font-weight:900;color:#ffcc00;text-transform:uppercase;">
                        📚 Produits Prêts à Publier (${this.queue.length} article(s))
                    </div>
                    <div style="font-size:11px;color:#a1a1aa;">
                        Cliquez sur un article pour inspecter/modifier ses variantes et sa description avant publication vers Cloudflare R2
                    </div>
                </div>
                <div class="bulk-queue-grid" id="dpeBulkQueueGrid"></div>
                <div class="bulk-pager">
                    <button type="button" id="dpeQueuePrev">← Précédent</button>
                    <span id="dpeQueuePageInfo">Page 1 / 1</span>
                    <button type="button" id="dpeQueueNext">Suivant →</button>
                </div>
            </div>
        </div>
        `;

        this.setupEvents();
        this.initSelectorLogic();
        this.renderWholesaleTiers();
        this.renderQueueGrid();
        this.updateCalculations();
    }

    renderWholesaleTiers() {
        const listEl = document.getElementById("wholesaleTiersList");
        if (!listEl) return;

        listEl.innerHTML = wholesaleTiersArray.map((tier, idx) => `
            <div class="tier-row" data-tidx="${idx}">
                <input type="number" class="tier-min" min="1" value="${tier.minQty}" placeholder="Min">
                <input type="number" class="tier-max" min="1" value="${tier.maxQty ?? ""}" placeholder="Max (vide=∞)">
                <input type="number" class="tier-disc" min="0" max="80" value="${tier.discountPct}" placeholder="% Remise">
                <input type="number" class="tier-price" min="0" value="${tier.unitPrice}" placeholder="Prix/u">
                <button type="button" class="btn-remove-variant tier-del" title="Supprimer">✕</button>
            </div>
        `).join("");

        listEl.querySelectorAll(".tier-row").forEach(row => {
            const idx = parseInt(row.dataset.tidx, 10);
            const minInp = row.querySelector(".tier-min");
            const maxInp = row.querySelector(".tier-max");
            const discInp = row.querySelector(".tier-disc");
            const priceInp = row.querySelector(".tier-price");
            const delBtn = row.querySelector(".tier-del");

            minInp?.addEventListener("input", () => {
                wholesaleTiersArray[idx].minQty = Math.max(1, parseInt(minInp.value, 10) || 1);
                this.updateTierCalculator();
            });
            maxInp?.addEventListener("input", () => {
                const v = parseInt(maxInp.value, 10);
                wholesaleTiersArray[idx].maxQty = Number.isFinite(v) && v >= wholesaleTiersArray[idx].minQty ? v : null;
                this.updateTierCalculator();
            });
            discInp?.addEventListener("input", () => {
                wholesaleTiersArray[idx].discountPct = Math.max(0, Math.min(80, parseFloat(discInp.value) || 0));
                wholesaleTiersArray[idx].manualPrice = false;
                this.updateCalculations();
            });
            priceInp?.addEventListener("input", () => {
                const v = parseFloat(priceInp.value);
                if (Number.isFinite(v) && v > 0) {
                    wholesaleTiersArray[idx].unitPrice = Math.round(v);
                    wholesaleTiersArray[idx].manualPrice = true;
                    this.updateTierCalculator();
                }
            });
            delBtn?.addEventListener("click", () => {
                if (wholesaleTiersArray.length <= 1) return;
                wholesaleTiersArray.splice(idx, 1);
                this.renderWholesaleTiers();
                this.updateTierCalculator();
            });
        });

        this.updateTierCalculator();
    }

    updateTierCalculator() {
        const qtyInp = document.getElementById("tierCalcQtyInput");
        const badgeEl = document.getElementById("tierCalcBadge");
        const summaryEl = document.getElementById("tierCalcSummary");
        if (!summaryEl) return;

        const qty = Math.max(1, parseInt(qtyInp?.value, 10) || 1);
        const sorted = [...wholesaleTiersArray].sort((a, b) => a.minQty - b.minQty);
        const activeTier = sorted.find(t => qty >= t.minQty && (t.maxQty === null || qty <= t.maxQty))
            || sorted[sorted.length - 1]
            || { label: "Détail", unitPrice: 0, discountPct: 0 };

        const retailUnit = sorted[0]?.unitPrice || activeTier.unitPrice || 0;
        const unitPrice = activeTier.unitPrice || retailUnit;
        const total = unitPrice * qty;
        const saved = Math.max(0, (retailUnit - unitPrice) * qty);

        if (badgeEl) badgeEl.textContent = activeTier.label;
        summaryEl.textContent = `Qté ${qty} → ${unitPrice.toLocaleString("fr-FR")} FCFA/u | Total : ${total.toLocaleString("fr-FR")} FCFA | Économie : ${saved.toLocaleString("fr-FR")} FCFA`;
    }

    renderQueueGrid() {
        const grid = document.getElementById("dpeBulkQueueGrid");
        const pageInfo = document.getElementById("dpeQueuePageInfo");
        const prevBtn = document.getElementById("dpeQueuePrev");
        const nextBtn = document.getElementById("dpeQueueNext");
        if (!grid) return;

        const totalPages = Math.max(1, Math.ceil(this.queue.length / this.queuePageSize));
        if (this.queuePage > totalPages) this.queuePage = totalPages;

        const start = (this.queuePage - 1) * this.queuePageSize;
        const slice = this.queue.slice(start, start + this.queuePageSize);

        grid.innerHTML = slice.map((item, idx) => {
            const realIndex = start + idx;
            const imgSrc = cleanImageUrl(item.image || item.bigImage || item.productImage);
            const priceUsd = Number(item.price || item.sellPrice || 0);
            const isActive = realIndex === this.activeIndex;
            const itemCat = detectCategoryIntelligently(item, "");
            return `
                <div class="bulk-item-card ${isActive ? "active" : ""}" data-qidx="${realIndex}">
                    <img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(item.name || 'Article')}" loading="lazy" referrerpolicy="no-referrer">
                    <div class="bulk-item-name">${escapeAttr(item.name || item.productNameEn || 'Article CJ')}</div>
                    <div class="bulk-item-meta">${priceUsd ? "$" + priceUsd.toFixed(2) : "FCFA"} • ${escapeAttr(itemCat)}</div>
                </div>
            `;
        }).join("");

        grid.querySelectorAll("[data-qidx]").forEach(el => {
            el.addEventListener("click", () => {
                const idx = parseInt(el.dataset.qidx, 10);
                this.selectQueueItem(idx);
            });
        });

        if (pageInfo) pageInfo.textContent = `Page ${this.queuePage} / ${totalPages} (${this.queue.length} total)`;
        if (prevBtn) prevBtn.disabled = this.queuePage <= 1;
        if (nextBtn) nextBtn.disabled = this.queuePage >= totalPages;
    }

    selectQueueItem(index) {
        if (!this.queue[index]) return;
        this.activeIndex = index;
        this.product = { ...this.queue[index] };
        this.product.image = cleanImageUrl(this.product.image || this.product.bigImage || this.product.productImage);

        const detectedCat = manualCategoryOverride || detectCategoryIntelligently(this.product, "");
        productCategoryValue = detectedCat;

        const nameEl = document.getElementById("adminProductName");
        const descEl = document.getElementById("adminProductDescription");
        const promoEl = document.getElementById("adminProductPromoPrice");
        const prevImg = document.getElementById("imagePreviewImg");
        const catInput = document.getElementById("adminCategorieInput");

        if (nameEl) nameEl.value = this.product.name || this.product.productNameEn || "";
        if (descEl) descEl.value = parseDescription(this.product.description || this.product.desc || "");
        if (promoEl) promoEl.value = "";
        if (prevImg) prevImg.src = this.product.image;
        if (catInput) catInput.value = detectedCat;
        this.syncCategoryUI(detectedCat, "📁");

        variantsArray = [];
        this.renderVariantCards();
        this.updateCalculations();
        this.renderQueueGrid();
        this.fetchDetailsAndVariants();
    }

    initSelectorLogic() {
        const CJ_MASSIVE_DATA = [
            { group: "🌐 GLOBAL", icon: "🌐", label: "Tout afficher", query: "" },
            { group: "👗 MODE & HABILLEMENT", icon: "👗", label: "Habits Femme", query: "Women Clothing" },
            { group: "👗 MODE & HABILLEMENT", icon: "💃", label: "Robes & Jupes", query: "Women Dress Skirt" },
            { group: "👗 MODE & HABILLEMENT", icon: "👚", label: "Hauts & Blouses", query: "Women Blouse Crop Top" },
            { group: "👗 MODE & HABILLEMENT", icon: "👖", label: "Jeans & Pantalons Femme", query: "Women Jeans Pants" },
            { group: "👗 MODE & HABILLEMENT", icon: "🧥", label: "Manteaux & Vestes Femme", query: "Women Coat Jacket Blazer" },
            { group: "👗 MODE & HABILLEMENT", icon: "👙", label: "Lingerie & Shapewear", query: "Women Lingerie Shapewear" },
            { group: "👗 MODE & HABILLEMENT", icon: "🏖️", label: "Maillots de Bain & Plage", query: "Swimsuit Bikini Beachwear" },
            { group: "👗 MODE & HABILLEMENT", icon: "🧶", label: "Pulls, Cardigans & Sweats Femme", query: "Women Sweater Cardigan Hoodie" },
            { group: "👗 MODE & HABILLEMENT", icon: "✨", label: "Combinaisons & Ensembles Femme", query: "Women Jumpsuit Co-ord Set" },
            { group: "👗 MODE & HABILLEMENT", icon: "👔", label: "Habits Homme", query: "Men Clothing" },
            { group: "👗 MODE & HABILLEMENT", icon: "👕", label: "T-Shirts & Polos", query: "Men T-Shirt Polo" },
            { group: "👗 MODE & HABILLEMENT", icon: "🧥", label: "Chemises & Costumes", query: "Men Shirt Suit Blazer" },
            { group: "👗 MODE & HABILLEMENT", icon: "🩳", label: "Pantalons & Survêtements", query: "Men Pants Tracksuit" },
            { group: "👗 MODE & HABILLEMENT", icon: "🧥", label: "Blousons & Vestes Homme", query: "Men Jacket Coat Hoodie" },
            { group: "👗 MODE & HABILLEMENT", icon: "🩲", label: "Sous-Vêtements & Chaussettes", query: "Boxers Socks Underwear" },
            { group: "👗 MODE & HABILLEMENT", icon: "🧢", label: "Casquettes, Chapeaux & Ceintures", query: "Caps Hats Belts" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "👟", label: "Baskets & Sneakers Homme/Femme", query: "Men Women Shoes Sneakers" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "👠", label: "Talons, Sandales & Escarpins", query: "High Heels Sandals Pumps" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "🥿", label: "Mocassins & Chaussures Ville", query: "Loafers Dress Shoes" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "🥾", label: "Bottes & Chaussures Sécurité", query: "Boots Safety Shoes" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "🩴", label: "Claquettes & Pantoufles", query: "Slippers Slides Sandals" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "👜", label: "Sacs à Main & Pochettes", query: "Handbag Clutch Tote Bag" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "🎒", label: "Sacs à Dos & Cartables", query: "Backpack School Bag" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "🧳", label: "Valises & Sacs de Voyage", query: "Luggage Travel Bag" },
            { group: "👟 CHAUSSURES, SACS & ACCESSOIRES", icon: "👛", label: "Portefeuilles & Porte-Cartes", query: "Wallet Card Holder" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "⌚", label: "Montres Homme & Femme", query: "Watch Quartz Chronograph" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "⌚", label: "Montres Connectées (Smartwatch)", query: "Smartwatch Fitness Tracker" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💍", label: "Bagues, Colliers & Bracelets", query: "Ring Necklace Bracelet" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💎", label: "Boucles d'Oreilles & Parures", query: "Earrings Jewelry Set" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "🕶️", label: "Lunettes de Soleil & Vue", query: "Sunglasses Glasses" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💇‍♀️", label: "Perruques & Mèches Naturelles", query: "Human Hair Wig Extensions" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💄", label: "Maquillage & Rouge à Lèvres", query: "Makeup Lipstick Gloss" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "🧴", label: "Soins Visage & Corps", query: "Skincare Serum Cream" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💅", label: "Onglerie & Faux Ongles", query: "Fake Nails Nail Polish" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "🌸", label: "Parfums & Déodorants", query: "Perfume Fragrance Deodorant" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "✂️", label: "Tondeuses, Sèche-Cheveux & Lisseurs", query: "Trimmer Hair Dryer Straightener" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💆", label: "Santé, Massage & Bien-être", query: "Massager Health Posture" },
            { group: "⌚ MONTRES, BIJOUX & BEAUTÉ", icon: "💊", label: "Compléments & Soins Bien-être", query: "Wellness Supplements" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "⚡", label: "Motos Électriques", query: "Electric Motorcycle" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🛵", label: "Scooters & Trottinettes", query: "Electric Scooter Adult" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🔋", label: "Batteries & Chargeurs Moto", query: "Electric Motorcycle Battery Charger" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🏍️", label: "Motos à Carburant", query: "Gasoline Motorcycle" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🏁", label: "Motos Cross & Quads", query: "Dirt Bike ATV Quad" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🪖", label: "Casques & Équipements Moto", query: "Motorcycle Helmet Gloves" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🚗", label: "Accessoires Intérieur/Extérieur Auto", query: "Car Accessories" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🔧", label: "Pièces Détachées Auto & Moto", query: "Auto Parts Car Moto Parts" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "💨", label: "Échappement & Silencieux", query: "Exhaust Pipe Muffler" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🛑", label: "Freins & Amortisseurs", query: "Brake Pads Shock Absorber" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "⚙️", label: "Moteur, Carburateur & Bougie", query: "Carburetor Spark Plug Engine" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "📻", label: "Autoradio Android, GPS & Caméra", query: "Car Android Radio GPS Camera" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🛞", label: "Pneus, Jantes & Compresseurs", query: "Tires Rims Air Compressor" },
            { group: "🏍️ MOTOS, VOITURES & PIÈCES", icon: "🧽", label: "Nettoyage & Entretien Auto", query: "Car Wash Vacuum Polish" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "📱", label: "Smartphones & Téléphones", query: "Smartphone Phone" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "🛡️", label: "Coques, Films & Supports Téléphone", query: "Phone Case Screen Protector Holder" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "🔌", label: "Chargeurs Rapides, Câbles & PowerBank", query: "Fast Charger Cable Power Bank" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "🎧", label: "Écouteurs & Casques Bluetooth", query: "Wireless Bluetooth Earbuds Headphones" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "🔊", label: "Enceintes Bluetooth & Audio", query: "Bluetooth Speaker Audio" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "💻", label: "Ordinateurs Portables & Tablettes", query: "Laptop Tablet Computer" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "🖱️", label: "Souris, Claviers, SSD & Hubs", query: "Mouse Keyboard SSD USB Hub" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "📡", label: "Routeurs WiFi 4G/5G & Réseau", query: "4G 5G WiFi Router Modem" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "📹", label: "Caméras Surveillance & Sécurité", query: "Security Camera CCTV" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "📽️", label: "TV Box Android & Projecteurs", query: "Projector TV Box" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "🎮", label: "Consoles & Manettes Jeux Vidéo", query: "Game Console Controller" },
            { group: "📱 HIGH-TECH & INFORMATIQUE", icon: "📷", label: "Appareils Photo, Trépieds & Ring Light", query: "Camera Tripod Ring Light" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🍳", label: "Ustensiles de Cuisine & Marmites", query: "Cookware Pot Pan Kitchen" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🍟", label: "Petit Électroménager (Blender, Air Fryer)", query: "Air Fryer Blender Mixer" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "☕", label: "Cafetières, Bouilloires & Mixeurs", query: "Coffee Maker Kettle Frother" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🫙", label: "Rangement, Organisation & Bocaux", query: "Storage Organizer Jar" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🛋️", label: "Meubles & Rangement Maison", query: "Furniture Table Chair Cabinet" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🛏️", label: "Draps, Couettes & Rideaux", query: "Bedding Duvet Curtains" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🕰️", label: "Décoration Murale & Horloges", query: "Wall Decor Clock" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "💡", label: "Lampes, Veilleuses & Éclairage Ambiance", query: "Night Light Lamp LED Strip" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🧹", label: "Aspirateurs & Nettoyage Maison", query: "Vacuum Cleaner Mop" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🚿", label: "Salle de Bain & Robinetterie", query: "Bathroom Faucet Shower" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "☀️", label: "Panneaux, Onduleurs & Kits Solaires", query: "Solar Panel Inverter Solar Kit" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🔦", label: "Projecteurs, Lampadaires & Ampoules LED", query: "LED Floodlight Street Light Bulb" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🛠️", label: "Perceuses & Outils Électriques", query: "Drill Power Tool Saw" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🧰", label: "Coffrets à Outils & Quincaillerie", query: "Tool Kit Screwdriver Pliers" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🔐", label: "Serrures Connectées & Alarmes", query: "Smart Lock Alarm Sensor" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "⚽", label: "Football, Basketball & Sports Collectifs", query: "Soccer Basketball Ball" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🏋️", label: "Fitness, Musculation & Yoga", query: "Fitness Yoga Gym" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🚴", label: "Vélos & Accessoires Cyclisme", query: "Bicycle Bike Cycling" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "⛺", label: "Camping, Tentes & Randonnée", query: "Camping Tent Hiking" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🎣", label: "Pêche & Chasse", query: "Fishing Rod Lure" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🎸", label: "Instruments de Musique & Studio", query: "Guitar Studio Microphone Music" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🌱", label: "Jardinage, Arrosage & Agriculture", query: "Garden Irrigation Plant Agriculture" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🐾", label: "Accessoires Chiens, Chats & Animaux", query: "Dog Cat Pet Leash Harness" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🥣", label: "Toilettage & Gamelles Animaux", query: "Pet Bowl Grooming Litter" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🍼", label: "Puériculture & Biberons", query: "Baby Bottle Feeding" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "👶", label: "Vêtements Bébé & Enfant", query: "Baby Kids Clothes Romper" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🪮", label: "Chaussures & Chaussons Bébé", query: "Baby Shoes Booties" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🛒", label: "Poussettes, Porte-Bébés & Lits", query: "Baby Stroller Carrier Crib" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🧸", label: "Jouets Éducatifs & Peluches", query: "Plush Educational Toy" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🚁", label: "Voitures Télécommandées & Drones", query: "RC Car Drone Quadcopter" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🦸", label: "Dessins Animés & Figurines", query: "Anime Action Figure Doll" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🧩", label: "Jeux de Société & Loisirs Créatifs", query: "Board Game Puzzle Montessori" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "📚", label: "Fournitures Scolaires & Bureau", query: "Office Desk Stationery" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "📦", label: "Équipements Commerce & Emballage", query: "Packaging Commerce Sealer" },
            { group: "🏠 MAISON, SOLAIRE, SPORT & BÉBÉ", icon: "🎁", label: "Impression à la Demande (POD) & Cadeaux", query: "Gift Mug Keychain Custom" }
        ];

        const box = document.getElementById("dpeCjSelectorBox");
        const trigger = document.getElementById("dpeSelectTrigger");
        const searchInput = document.getElementById("dpeDropdownSearch");
        const submitBtn = document.getElementById("dpeCustomSubmitBtn");
        const gridContainer = document.getElementById("dpeGridContainer");
        const catInput = document.getElementById("adminCategorieInput");
        const copyBtn = document.getElementById("dpeCopyCategoryBtn");
        const autoDetectBtn = document.getElementById("dpeAutoDetectCatBtn");

        if (!box || !trigger) return;

        trigger.addEventListener("click", (e) => {
            e.stopPropagation();
            box.classList.toggle("open");
            if (box.classList.contains("open") && searchInput) {
                searchInput.focus();
            }
        });

        document.addEventListener("click", (e) => {
            if (!box.contains(e.target)) {
                box.classList.remove("open");
            }
        });

        const selectCategory = (icon, label, isManual = true) => {
            const cleanLabel = String(label || "").trim();
            if (!cleanLabel) return;
            manualCategoryOverride = isManual ? cleanLabel : null;
            if (catInput) catInput.value = cleanLabel;
            this.syncCategoryUI(cleanLabel, icon);
            box.classList.remove("open");
        };

        if (catInput) {
            catInput.addEventListener("input", (e) => {
                const typed = String(e.target.value || "").trim();
                manualCategoryOverride = typed || null;
                if (typed) {
                    this.syncCategoryUI(typed, "✍️");
                }
            });
        }

        if (copyBtn) {
            copyBtn.addEventListener("click", async () => {
                const currentCat = (catInput && catInput.value.trim()) || productCategoryValue || "";
                if (!currentCat) return;
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(currentCat);
                    } else {
                        const ta = document.createElement("textarea");
                        ta.value = currentCat;
                        document.body.appendChild(ta);
                        ta.select();
                        document.execCommand("copy");
                        ta.remove();
                    }
                    const oldText = copyBtn.textContent;
                    copyBtn.textContent = "✅ Copié !";
                    setTimeout(() => { copyBtn.textContent = oldText; }, 1400);
                } catch (_) {}
            });
        }

        if (autoDetectBtn) {
            autoDetectBtn.addEventListener("click", () => {
                manualCategoryOverride = null;
                const currentName = document.getElementById("adminProductName")?.value || "";
                const currentDesc = document.getElementById("adminProductDescription")?.value || "";
                const currentImg = document.getElementById("imagePreviewImg")?.src || "";
                const detected = detectCategoryIntelligently({
                    ...this.product,
                    name: currentName || this.product.name,
                    description: currentDesc || this.product.description,
                    image: currentImg || this.product.image
                }, "");
                if (catInput) catInput.value = detected;
                this.syncCategoryUI(detected, "✨");
            });
        }

        const renderGrid = (filter = "") => {
            const term = filter.toLowerCase().trim();
            if (!gridContainer) return;
            gridContainer.innerHTML = "";

            const filtered = CJ_MASSIVE_DATA.filter(item =>
                item.label.toLowerCase().includes(term) ||
                item.group.toLowerCase().includes(term) ||
                item.query.toLowerCase().includes(term)
            );

            if (term) {
                const customCard = document.createElement("div");
                customCard.className = "dpe-option-card";
                customCard.style.gridColumn = "1 / -1";
                customCard.style.backgroundColor = "#1c170b";
                customCard.style.borderColor = "#d4af37";
                customCard.innerHTML = `
                    <span class="dpe-opt-icon">✍️</span>
                    <span class="dpe-opt-text" style="color:#d4af37; font-weight:bold;">Utiliser la catégorie : "${escapeAttr(filter)}"</span>
                `;
                customCard.onclick = () => selectCategory("✍️", filter, true);
                gridContainer.appendChild(customCard);
            }

            let lastGroup = "";
            filtered.forEach(item => {
                if (item.group !== lastGroup) {
                    lastGroup = item.group;
                    const grp = document.createElement("div");
                    grp.className = "dpe-group-label";
                    grp.textContent = item.group;
                    gridContainer.appendChild(grp);
                }

                const card = document.createElement("div");
                card.className = "dpe-option-card";
                card.innerHTML = `
                    <span class="dpe-opt-icon">${item.icon}</span>
                    <span class="dpe-opt-text">${escapeAttr(item.label)}</span>
                `;
                card.onclick = () => selectCategory(item.icon, item.label, true);
                gridContainer.appendChild(card);
            });
        };

        if (searchInput) {
            searchInput.addEventListener("input", (e) => renderGrid(e.target.value));
            searchInput.addEventListener("keypress", (e) => {
                if (e.key === "Enter") {
                    const val = searchInput.value.trim();
                    if (val) selectCategory("✍️", val, true);
                }
            });
        }

        if (submitBtn) {
            submitBtn.addEventListener("click", () => {
                const val = searchInput ? searchInput.value.trim() : "";
                if (val) selectCategory("✍️", val, true);
            });
        }

        renderGrid();
    }

    updateCalculations() {
        const rawUSD = Number(this.product.price || this.product.sellPrice || 0);
        const rate = CONFIG.exchangeRate;
        const baseCostFCFA = Math.round(rawUSD * rate);

        const affInput = document.getElementById("adminCommissionAffiliation");
        const platInput = document.getElementById("adminCommissionPlateforme");
        const basePriceInput = document.getElementById("adminBasePrice");
        const finalPriceInput = document.getElementById("adminProductPrice");

        const affPct = affInput ? parseFloat(affInput.value) || 0 : (CONFIG.commissions.affiliation || 5);
        const platPct = platInput ? parseFloat(platInput.value) || 0 : (CONFIG.commissions.plateforme || 25);
        const totalMarginPercent = affPct + platPct;
        
        const totalMarginFCFA = Math.round(baseCostFCFA * (totalMarginPercent / 100));
        const finalPrice = baseCostFCFA + totalMarginFCFA;

        if (basePriceInput) basePriceInput.value = baseCostFCFA;
        if (finalPriceInput) finalPriceInput.value = finalPrice;

        const affFCFA = totalMarginPercent > 0 ? Math.round(totalMarginFCFA * (affPct / totalMarginPercent)) : 0;
        const platFCFA = totalMarginPercent > 0 ? Math.round(totalMarginFCFA * (platPct / totalMarginPercent)) : 0;

        const calcDisplay = document.getElementById("commissionCalcDisplay");
        if (calcDisplay) {
            calcDisplay.textContent = `Marge totale (${totalMarginPercent}%) : ${totalMarginFCFA} FCFA\n🔹 Affiliation (${affPct}%) : ${affFCFA} FCFA\n🔹 Plateforme (${platPct}%) : ${platFCFA} FCFA`;
        }

        wholesaleTiersArray = wholesaleTiersArray.map(t => {
            if (t.manualPrice) return t;
            return {
                ...t,
                unitPrice: computeTieredPrice(baseCostFCFA, totalMarginPercent, t.discountPct)
            };
        });
        this.renderWholesaleTiers();

        if (variantsArray && variantsArray.length > 0) {
            variantsArray = variantsArray.map(v => {
                const vBaseUSD = Number(v.baseUsd || this.product.price || this.product.sellPrice || 0);
                const vBaseFCFA = Math.round(vBaseUSD * rate);
                const vMargin = Math.round(vBaseFCFA * (totalMarginPercent / 100));
                return {
                    ...v,
                    prix: vBaseFCFA + vMargin
                };
            });
            this.renderVariantCards();
        }
    }

    setupEvents() {
        const backBtn = document.getElementById("dakcj-back");
        if (backBtn) {
            backBtn.addEventListener("click", () => returnToCatalog());
        }

        const affInput = document.getElementById("adminCommissionAffiliation");
        const platInput = document.getElementById("adminCommissionPlateforme");

        if (affInput) affInput.addEventListener("input", () => this.updateCalculations());
        if (platInput) platInput.addEventListener("input", () => this.updateCalculations());

        const addTierBtn = document.getElementById("dpeAddTierBtn");
        if (addTierBtn) {
            addTierBtn.addEventListener("click", () => {
                const last = wholesaleTiersArray[wholesaleTiersArray.length - 1];
                const nextMin = last ? (last.maxQty ? last.maxQty + 1 : last.minQty + 20) : 1;
                wholesaleTiersArray.push({
                    id: `tier_${Date.now()}`,
                    minQty: nextMin,
                    maxQty: null,
                    discountPct: 25,
                    unitPrice: 0,
                    manualPrice: false,
                    label: `Gros ${nextMin}+`
                });
                this.updateCalculations();
            });
        }

        const tierQtyInp = document.getElementById("tierCalcQtyInput");
        if (tierQtyInp) {
            tierQtyInp.addEventListener("input", () => this.updateTierCalculator());
        }

        const pubSingleBtn = document.getElementById("adminPublishSingleProduct");
        if (pubSingleBtn) {
            pubSingleBtn.addEventListener("click", () => this.publishSingleProduct());
        }

        const pubAllBtn = document.getElementById("adminPublishAllProducts");
        if (pubAllBtn) {
            pubAllBtn.addEventListener("click", () => this.publishAllProducts());
        }

        const qPrev = document.getElementById("dpeQueuePrev");
        const qNext = document.getElementById("dpeQueueNext");
        if (qPrev) {
            qPrev.addEventListener("click", () => {
                if (this.queuePage > 1) {
                    this.queuePage--;
                    this.renderQueueGrid();
                }
            });
        }
        if (qNext) {
            qNext.addEventListener("click", () => {
                const totalPages = Math.max(1, Math.ceil(this.queue.length / this.queuePageSize));
                if (this.queuePage < totalPages) {
                    this.queuePage++;
                    this.renderQueueGrid();
                }
            });
        }
    }

    async fetchVariantsForItem(item, affPct, platPct) {
        if (!item || !item.pid) return [];
        try {
            const res = await fetch(`${CONFIG.API}?action=variants&pid=${item.pid}`);
            const json = await res.json();
            const dataObj = json?.data || json || {};
            const rawVar = dataObj.variants || dataObj.list || json.variants || json.list || (Array.isArray(json?.data) ? json.data : []);
            const rate = CONFIG.exchangeRate;
            const totalMarginPercent = affPct + platPct;
            const fallbackImg = cleanImageUrl(item.image || item.bigImage || item.productImage);

            return rawVar.map((v, i) => {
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
        } catch (e) {
            return [];
        }
    }

    async fetchDetailsAndVariants() {
        if (!this.product.pid) return;
        try {
            const res = await fetch(`${CONFIG.API}?action=variants&pid=${this.product.pid}`);
            const json = await res.json();
            const dataObj = json?.data || json || {};

            const remoteDesc = dataObj.description || dataObj.desc || dataObj.bodyHtml || json.description || json.desc || "";
            if (remoteDesc) {
                const cleanedDesc = parseDescription(remoteDesc);
                this.product.description = cleanedDesc;
                const descEl = document.getElementById("adminProductDescription");
                if (descEl) descEl.value = cleanedDesc;
            }

            const affPct = parseFloat(document.getElementById("adminCommissionAffiliation")?.value) || (CONFIG.commissions.affiliation || 5);
            const platPct = parseFloat(document.getElementById("adminCommissionPlateforme")?.value) || (CONFIG.commissions.plateforme || 25);
            const marginPct = affPct + platPct;
            const baseFCFA = Math.round(Number(this.product.price || this.product.sellPrice || 0) * CONFIG.exchangeRate);

            wholesaleTiersArray = extractCJWholesaleTiers(dataObj, json, this.product, baseFCFA, marginPct);
            this.renderWholesaleTiers();

            variantsArray = await this.fetchVariantsForItem(this.product, affPct, platPct);
            this.renderVariantCards();

            if (!manualCategoryOverride) {
                const detectedCat = detectCategoryIntelligently({
                    ...this.product,
                    categoryName: dataObj.categoryName || dataObj.category || this.product.categoryName || this.product.category,
                    variantes: variantsArray
                }, "");
                const catInput = document.getElementById("adminCategorieInput");
                if (catInput) catInput.value = detectedCat;
                this.syncCategoryUI(detectedCat, "✨");
            }
        } catch (e) {
            console.warn("Variantes CJ partielles :", e);
        }
    }

    renderVariantCards() {
        const variantList = document.getElementById("variantList");
        const variantCounter = document.getElementById("variantCounter");
        if (!variantList) return;

        variantCounter.textContent = `${variantsArray.length} variante(s)`;
        if (variantsArray.length === 0) {
            variantList.innerHTML = `<div style="text-align:center; color:#777; font-size:11px; padding:10px;">Aucune variante CJ spécifique. Produit standard utilisé.</div>`;
            return;
        }

        variantList.innerHTML = variantsArray.map((item, index) => `
            <div class="variant-card-item" data-index="${index}">
                <div class="variant-card-top">
                    <img src="${escapeAttr(item.image)}" alt="Variante" referrerpolicy="no-referrer" crossorigin="anonymous">
                    <div class="variant-card-inputs">
                        <input type="text" class="var-name-input" value="${escapeAttr(item.couleur)}" data-index="${index}">
                        <input type="number" class="var-price-input" value="${item.prix || ''}" placeholder="Prix" data-index="${index}">
                        <input type="number" class="var-stock-input" value="${item.stock || 10}" placeholder="Stock" data-index="${index}">
                        <button type="button" class="btn-remove-variant" onclick="window.removeVariantItem(${index})">✕</button>
                    </div>
                </div>
            </div>
        `).join("");

        window.removeVariantItem = (idx) => {
            variantsArray.splice(idx, 1);
            this.renderVariantCards();
        };

        variantList.querySelectorAll(".var-name-input").forEach(inp => {
            inp.addEventListener("input", e => variantsArray[e.target.dataset.index].couleur = e.target.value);
        });
        variantList.querySelectorAll(".var-price-input").forEach(inp => {
            inp.addEventListener("input", e => variantsArray[e.target.dataset.index].prix = e.target.value ? parseFloat(e.target.value) : null);
        });
        variantList.querySelectorAll(".var-stock-input").forEach(inp => {
            inp.addEventListener("input", e => variantsArray[e.target.dataset.index].stock = e.target.value ? parseInt(e.target.value, 10) : 10);
        });
    }

    // Index Firebase ultra-léger : pas de galerie, pas de texte long, pas de paliers détaillés
    buildPayloadForItem(item, options = {}) {
        const {
            prodId: forcedProdId,
            nom,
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
            vendeurUid,
            r2Key = "",
            imageUrl = "",
            metaKey = "",
            metaUrl = "",
            texteR2Key = "",
            texteUrl = ""
        } = options;

        const margeAppliquee = affPct + platPct;
        const prodId = forcedProdId || push(ref(this.db, CONFIG.FIREBASE_PATH)).key;
        const finalImage = cleanImageUrl(imageUrl || image);
        const compactSnippet = String(description || "").replace(/\s+/g, " ").trim().slice(0, 70);

        const payload = {
            id: prodId,
            nom: String(nom || "").slice(0, 110),
            cat: String(categorie || "").slice(0, 70),
            prix: prix,
            prixBase: prixBase,
            devise: "FCFA",
            fournisseur: "CJ",
            pid: String(item.pid || "").slice(0, 40),
            ref: String(vendeurUid || "").slice(0, 40),
            img: finalImage,
            imgKey: r2Key || `${CONFIG.R2.path}${prodId}/image.jpg`,
            metaKey: metaKey || `${CONFIG.R2.path}${prodId}/meta.json`,
            metaUrl: metaUrl || "",
            txtKey: texteR2Key || "",
            txtUrl: texteUrl || "",
            apercu: compactSnippet,
            vCount: Array.isArray(variantes) ? variantes.length : 0,
            tCount: Array.isArray(tiers) ? tiers.length : 0,
            marge: margeAppliquee,
            comm: `${affPct}/${platPct}`,
            flash: Boolean(isFlash),
            reco: Boolean(isRecommande),
            actif: true,
            createdAt: serverTimestamp()
        };

        if (promoValue && promoValue > 0) {
            payload.promo = promoValue;
        }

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

        const stats = {
            mainUploaded: false,
            variantsUploaded: 0,
            variantsTotal: 0,
            metaUploaded: false,
            txtUploaded: false
        };

        // 1. Image principale -> R2
        const mirroredMain = await mirrorRemoteImageToR2(image, imageR2Key);
        const finalImageUrl = mirroredMain.url;
        const finalImageKey = mirroredMain.key || imageR2Key;
        stats.mainUploaded = Boolean(mirroredMain.uploaded);

        // 2. Images des variantes -> R2 (avec concurrence limitée)
        const limitedVariants = (variantes || []).slice(0, CONFIG.R2.maxVariantsR2);
        stats.variantsTotal = limitedVariants.length;

        const preparedVariants = await mapWithConcurrency(
            limitedVariants,
            CONFIG.R2.variantConcurrency,
            async (v, idx) => {
                const safeColor = sanitizeFileName(v.couleur || `variante_${idx + 1}`);
                const varKey = `${pubFolder}/variantes/${idx + 1}_${safeColor}.jpg`;
                const varSrc = cleanImageUrl(v.image || finalImageUrl);
                const mirroredVar = await mirrorRemoteImageToR2(varSrc, varKey);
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

        // 3. Description longue / texte -> R2
        const texteR2Key = `${pubFolder}/contenu.txt`;
        const texteComplet = typeof description === "string" ? description.trim() : "";
        let finalTexteUrl = "";
        let finalTexteKey = "";

        if (texteComplet.length > 0) {
            try {
                const txtBlob = new Blob([texteComplet], { type: "text/plain;charset=utf-8" });
                const uploadedTxt = await uploadFileToR2({
                    fileOrBlob: txtBlob,
                    key: texteR2Key,
                    contentType: "text/plain; charset=utf-8"
                });
                finalTexteUrl = uploadedTxt.url;
                finalTexteKey = uploadedTxt.key;
                stats.txtUploaded = true;
            } catch (err) {
                console.warn("Upload contenu.txt R2 ignoré :", err?.message || err);
            }
        }

        // 4. Pack complet -> R2 meta.json (variantes + galerie + paliers gros/détail)
        const metaKey = `${pubFolder}/meta.json`;
        let finalMetaUrl = "";
        let finalMetaKey = "";
        const gallery = Array.from(new Set([
            finalImageUrl,
            ...(Array.isArray(item.gallery) ? item.gallery.map(cleanImageUrl) : []),
            ...preparedVariants.map(v => v.image)
        ])).filter(Boolean);

        const preparedTiers = normalizeTiers(tiers, prixBase, affPct + platPct);

        const metaBundle = {
            id: prodId,
            cjPid: String(item.pid || ""),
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

        try {
            const metaBlob = new Blob([JSON.stringify(metaBundle)], { type: "application/json;charset=utf-8" });
            const uploadedMeta = await uploadFileToR2({
                fileOrBlob: metaBlob,
                key: metaKey,
                contentType: "application/json; charset=utf-8"
            });
            finalMetaUrl = uploadedMeta.url;
            finalMetaKey = uploadedMeta.key;
            stats.metaUploaded = true;
        } catch (err) {
            console.warn("Upload meta.json R2 ignoré :", err?.message || err);
        }

        // 5. Écriture légère dans Firebase Realtime Database
        const { payload } = this.buildPayloadForItem(item, {
            prodId,
            nom,
            prixBase,
            prix,
            promoValue,
            description: texteComplet,
            variantes: preparedVariants,
            tiers: preparedTiers,
            image: finalImageUrl,
            categorie,
            affPct,
            platPct,
            isFlash,
            isRecommande,
            vendeurUid,
            r2Key: finalImageKey,
            imageUrl: finalImageUrl,
            metaKey: finalMetaKey || metaKey,
            metaUrl: finalMetaUrl,
            texteR2Key: finalTexteKey,
            texteUrl: finalTexteUrl
        });

        await set(ref(this.db, `${CONFIG.FIREBASE_PATH}/${prodId}`), payload);
        return { prodId, payload, metaUrl: finalMetaUrl, stats };
    }

    async publishSingleProduct() {
        const item = this.product || {};
        const nameEl = document.getElementById("adminProductName");
        const vendeurEl = document.getElementById("adminVendeurNom");
        const priceEl = document.getElementById("adminProductPrice");
        const promoEl = document.getElementById("adminProductPromoPrice");
        const descEl = document.getElementById("adminProductDescription");
        const flashEl = document.getElementById("isFlashCheck");
        const recoEl = document.getElementById("isRecommandeCheck");
        const catInput = document.getElementById("adminCategorieInput");
        const statusBox = document.getElementById("adminPublicationStatus");
        const singleBtn = document.getElementById("adminPublishSingleProduct");
        const allBtn = document.getElementById("adminPublishAllProducts");

        const nom = (nameEl ? nameEl.value : item.name || item.productNameEn || "").trim();
        const vendeurNom = vendeurEl ? vendeurEl.value.trim() || "CJdropshipping International" : "CJdropshipping International";
        const rawUsd = Number(item.price || item.sellPrice || 0);
        const prixBase = Math.round(rawUsd * CONFIG.exchangeRate);
        const prixFinal = priceEl && parseFloat(priceEl.value) > 0
            ? parseFloat(priceEl.value)
            : Math.round(prixBase * (1 + (CONFIG.commissions.affiliation + CONFIG.commissions.plateforme) / 100));
        const promoRaw = promoEl ? parseFloat(promoEl.value) : NaN;
        const promoValue = !isNaN(promoRaw) && promoRaw > 0 ? promoRaw : null;
        const rawDesc = descEl ? descEl.value : parseDescription(item.description || item.desc || "");
        const itemImage = cleanImageUrl(document.getElementById("imagePreviewImg")?.src || item.image || item.bigImage || item.productImage);
        const affPct = parseFloat(document.getElementById("adminCommissionAffiliation")?.value) ?? CONFIG.commissions.affiliation;
        const platPct = parseFloat(document.getElementById("adminCommissionPlateforme")?.value) ?? CONFIG.commissions.plateforme;
        const isFlash = flashEl ? flashEl.checked : false;
        const isRecommande = recoEl ? recoEl.checked : false;
        const categorie = this.resolveItemCategory(
            { ...item, name: nom, description: rawDesc, image: itemImage, variantes: variantsArray },
            catInput ? catInput.value.trim() : ""
        );

        if (!nom || prixFinal <= 0) {
            alert("⚠️ Veuillez renseigner un nom d'article et un prix final valide.");
            return;
        }

        if (singleBtn) singleBtn.disabled = true;
        if (allBtn) allBtn.disabled = true;
        if (statusBox) statusBox.textContent = "⏳ Publication de l'article vers Cloudflare R2 et Firebase...";

        const currentUser = window.currentUser || this.auth?.currentUser || null;
        const vendeurUid = currentUser?.uid || "admin_dakpro_id";

        try {
            const { prodId, stats } = await this.publishSingleEntry(item, {
                nom,
                vendeurNom,
                prixBase,
                prix: prixFinal,
                promoValue,
                description: rawDesc,
                variantes: variantsArray,
                tiers: wholesaleTiersArray,
                image: itemImage,
                categorie,
                affPct,
                platPct,
                isFlash,
                isRecommande,
                vendeurUid
            });

            const resumeR2 = `img:${stats.mainUploaded ? "OK" : "URL"} | var:${stats.variantsUploaded}/${stats.variantsTotal} | tiers:${wholesaleTiersArray.length} | meta:${stats.metaUploaded ? "OK" : "NON"} | txt:${stats.txtUploaded ? "OK" : "NON"}`;
            if (statusBox) {
                statusBox.textContent = `✅ "${nom}" publié (ID: ${prodId}) — R2 [${resumeR2}]`;
            }
            alert(`✅ Article "${nom}" publié sur Cloudflare R2 (${CONFIG.R2.bucket}) et enregistré dans ${CONFIG.FIREBASE_PATH}/${prodId} !\nR2 : ${resumeR2}`);
        } catch (err) {
            console.error(err);
            if (statusBox) statusBox.textContent = `❌ Erreur : ${err.message}`;
            alert("❌ Erreur lors de la publication : " + err.message);
        } finally {
            if (singleBtn) singleBtn.disabled = false;
            if (allBtn) allBtn.disabled = false;
        }
    }

    async publishAllProducts() {
        const list = Array.isArray(this.queue) && this.queue.length > 0 ? this.queue : [this.product];
        const vendeurEl = document.getElementById("adminVendeurNom");
        const flashEl = document.getElementById("isFlashCheck");
        const recoEl = document.getElementById("isRecommandeCheck");
        const catInput = document.getElementById("adminCategorieInput");
        const promoEl = document.getElementById("adminProductPromoPrice");
        const statusBox = document.getElementById("adminPublicationStatus");
        const publishAllBtn = document.getElementById("adminPublishAllProducts");
        const singleBtn = document.getElementById("adminPublishSingleProduct");

        const vendeurNom = vendeurEl ? vendeurEl.value.trim() || "CJdropshipping International" : "CJdropshipping International";
        const affPct = parseFloat(document.getElementById("adminCommissionAffiliation")?.value) ?? CONFIG.commissions.affiliation;
        const platPct = parseFloat(document.getElementById("adminCommissionPlateforme")?.value) ?? CONFIG.commissions.plateforme;
        const margeAppliquee = affPct + platPct;
        const isFlash = flashEl ? flashEl.checked : false;
        const isRecommande = recoEl ? recoEl.checked : false;
        const sharedCatOverride = manualCategoryOverride || (catInput ? catInput.value.trim() : "");
        const activePromoRaw = promoEl ? parseFloat(promoEl.value) : NaN;
        const activePromoValue = !isNaN(activePromoRaw) && activePromoRaw > 0 ? activePromoRaw : null;

        if (publishAllBtn) {
            publishAllBtn.disabled = true;
            publishAllBtn.textContent = `⚡ PUBLICATION SUR CLOUDFLARE R2 (0 / ${list.length})...`;
        }
        if (singleBtn) singleBtn.disabled = true;

        const currentUser = window.currentUser || this.auth?.currentUser || null;
        const vendeurUid = currentUser?.uid || "admin_dakpro_id";
        let publishedCount = 0;

        try {
            for (let i = 0; i < list.length; i++) {
                const item = list[i] || {};
                const itemName = (
                    (i === this.activeIndex ? document.getElementById("adminProductName")?.value : "") ||
                    item.name ||
                    item.productNameEn ||
                    item.productName ||
                    ""
                ).trim();
                const rawUsd = Number(item.price || item.sellPrice || 0);
                const prixBase = Math.round(rawUsd * CONFIG.exchangeRate);
                const prixFinal = (i === this.activeIndex && parseFloat(document.getElementById("adminProductPrice")?.value) > 0)
                    ? parseFloat(document.getElementById("adminProductPrice").value)
                    : Math.round(prixBase * (1 + margeAppliquee / 100));

                if (!itemName || prixFinal <= 0) {
                    continue;
                }

                const rawDesc = (i === this.activeIndex ? document.getElementById("adminProductDescription")?.value : "") ||
                    parseDescription(item.description || item.desc || "");
                const itemImage = cleanImageUrl(item.image || item.bigImage || item.productImage);

                let itemVariants = [];
                if (i === this.activeIndex && variantsArray.length > 0) {
                    itemVariants = variantsArray;
                } else {
                    itemVariants = await this.fetchVariantsForItem(item, affPct, platPct);
                }

                const itemTiers = (i === this.activeIndex && wholesaleTiersArray.length > 0)
                    ? wholesaleTiersArray
                    : normalizeTiers(CONFIG.defaultWholesaleTiers, prixBase, margeAppliquee);

                const smartCategory = (i === this.activeIndex && sharedCatOverride)
                    ? sharedCatOverride
                    : detectCategoryIntelligently({ ...item, name: itemName, variantes: itemVariants, image: itemImage, description: rawDesc }, "");

                await this.publishSingleEntry(item, {
                    nom: itemName,
                    vendeurNom,
                    prixBase,
                    prix: prixFinal,
                    promoValue: i === this.activeIndex ? activePromoValue : null,
                    description: rawDesc,
                    variantes: itemVariants,
                    tiers: itemTiers,
                    image: itemImage,
                    categorie: smartCategory,
                    affPct,
                    platPct,
                    isFlash,
                    isRecommande,
                    vendeurUid
                });

                publishedCount++;
                if (publishAllBtn) {
                    publishAllBtn.textContent = `⚡ PUBLICATION SUR CLOUDFLARE R2 (${publishedCount} / ${list.length})...`;
                }
                if (statusBox) {
                    statusBox.textContent = `Publication Cloudflare R2 : ${publishedCount} / ${list.length} publication(s) (${smartCategory})...`;
                }
            }

            if (statusBox) {
                statusBox.textContent = `✅ ${publishedCount} PUBLICATION(S) ENVOYÉE(S) SUR CLOUDFLARE R2 & ENREGISTRÉE(S) DANS PUBLICATIONS !`;
            }
            alert(`🚀 ${publishedCount} publication(s), images, variantes, paliers gros/détail et écrits ont été dirigés vers Cloudflare R2 (${CONFIG.R2.bucket}) et enregistrés dans ${CONFIG.FIREBASE_PATH} !`);
            window.dpeBulkQueue = [];
            localStorage.removeItem("dakpro_cj_bulk_queue");
            returnToCatalog();
        } catch (err) {
            console.error(err);
            alert("❌ Erreur lors de la publication vers Cloudflare R2 : " + err.message);
            if (publishAllBtn) {
                publishAllBtn.disabled = false;
                publishAllBtn.textContent = `⚡ Publier Tous les Produits & Variantes (${list.length})`;
            }
            if (singleBtn) singleBtn.disabled = false;
        }
    }
}

export function initPublisher(product, containerId = "module-container") {
    return new DakproCJPublisher(product, containerId);
}
