// ============================================================
// DAKPRO ÉLITE — dakpro-cj-publisher.js
// MODULE DE PUBLICATION UNIFIÉ AVEC SÉLECTEUR EXHAUSTIF,
// DÉTECTION INTELLIGENTE, COMMISSIONS CONFIGURÉES,
// PALIERS GROS / DÉTAIL + CALCULATRICE & EN MASSE
// MULTILINGUE (7 LANGUES) + MULTI-DEVISES STABLES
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

export const SUPPORTED_LANGUAGES = [
  { code: "fr", label: "Français", flag: "🇫🇷", apiCode: "fr" },
  { code: "en", label: "English",  flag: "🇬🇧", apiCode: "en" },
  { code: "es", label: "Español",  flag: "🇪🇸", apiCode: "es" },
  { code: "zh", label: "中文",     flag: "🇨🇳", apiCode: "zh-CN" },
  { code: "bn", label: "বাংলা",    flag: "🇧🇩", apiCode: "bn" },
  { code: "yo", label: "Yorùbá",   flag: "🇳🇬", apiCode: "yo" },
  { code: "fon", label: "Fòngbè",  flag: "🇧🇯", apiCode: "fr" }
];

export const SUPPORTED_CURRENCIES = [
  { code: "XOF", symbol: "FCFA", rateFromUSD: 655,   decimals: 0 },
  { code: "USD", symbol: "$",    rateFromUSD: 1,     decimals: 2 },
  { code: "EUR", symbol: "€",    rateFromUSD: 0.92,  decimals: 2 },
  { code: "GBP", symbol: "£",    rateFromUSD: 0.79,  decimals: 2 },
  { code: "NGN", symbol: "₦",    rateFromUSD: 1580,  decimals: 0 },
  { code: "CNY", symbol: "¥",    rateFromUSD: 7.25,  decimals: 2 },
  { code: "CAD", symbol: "CA$",  rateFromUSD: 1.38,  decimals: 2 }
];

export function convertCurrencyStable(amountXOF, targetCurrency = "XOF", usdRateXOF = 655) {
  const safeXOF = Number.isFinite(Number(amountXOF)) ? Number(amountXOF) : 0;
  const safeBaseRate = Number(usdRateXOF) > 0 ? Number(usdRateXOF) : 655;
  const curr = SUPPORTED_CURRENCIES.find(c => c.code === targetCurrency) || SUPPORTED_CURRENCIES[0];

  if (curr.code === "XOF") return Math.round(safeXOF);
  const amountUSD = safeXOF / safeBaseRate;
  const converted = amountUSD * curr.rateFromUSD;
  const factor = Math.pow(10, curr.decimals);
  return Math.round(converted * factor) / factor;
}

export function formatCurrencyPrice(amountXOF, currencyCode = "XOF", usdRateXOF = 655) {
  const curr = SUPPORTED_CURRENCIES.find(c => c.code === currencyCode) || SUPPORTED_CURRENCIES[0];
  const val = convertCurrencyStable(amountXOF, curr.code, usdRateXOF);
  if (curr.code === "XOF") return `${val.toLocaleString("fr-FR")} FCFA`;
  return `${curr.symbol}${val.toLocaleString("en-US", { minimumFractionDigits: curr.decimals, maximumFractionDigits: curr.decimals })}`;
}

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

    if (bestCat && bestScore > 0) return bestCat;
  }

  if (fallbackCategory && String(fallbackCategory).trim() && String(fallbackCategory).trim() !== "Général") {
    const cleanFb = String(fallbackCategory).trim();
    const fbExact = DEFAULT_CATEGORIES.find(
      (c) => normalizeText(c) === normalizeText(cleanFb)
    );
    return fbExact || cleanFb;
  }

  return "Équipements Commerce & Emballage";
}

const CONFIG = {
    API: "https://cj.dakproelite.com/api/cj",
    FIREBASE_PATH: "publications",
    REDIRECT_DELAY_MS: 1600,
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
const translationCache = new Map();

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
    const text = (tempDiv.textContent || tempDiv.innerText || "")
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    return text || String(rawDesc).trim();
}

function verifyAndBuildDescription(item = {}, manualDescription = "") {
    const candidate = String(manualDescription || "").trim();
    if (candidate) return parseDescription(candidate);

    const fallbackRaw =
        item.description ||
        item.desc ||
        item.productDesc ||
        item.apercu ||
        item.apercuTexte ||
        "";
    const parsedFallback = parseDescription(fallbackRaw);
    if (parsedFallback) return parsedFallback;

    const title = String(item.name || item.productName || item.title || "Produit CJ").trim();
    const cat = detectCategoryIntelligently(item, productCategoryValue);
    return `${title} — Catégorie : ${cat}. Produit vérifié pour la publication DAKPRO ÉLITE.`;
}

async function translateTextForLang(text = "", targetLang = "fr") {
    const clean = String(text || "").trim();
    if (!clean) return "";
    if (targetLang === "en") return clean;

    const langObj = SUPPORTED_LANGUAGES.find(l => l.code === targetLang) || SUPPORTED_LANGUAGES[0];
    const targetApi = langObj.apiCode;
    const sample = clean.slice(0, 900);
    const cacheKey = `${targetLang}:${sample}`;
    if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);

    try {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(sample)}&langpair=en|${encodeURIComponent(targetApi)}`;
        const res = await fetchWithTimeout(url, {}, 8000);
        const data = await res.json();
        const translated = data?.responseData?.translatedText;
        if (translated && !translated.toUpperCase().includes("MYMEMORY WARNING")) {
            const finalText = clean.length > 900 ? `${translated}\n\n${clean.slice(900)}` : translated;
            translationCache.set(cacheKey, finalText);
            return finalText;
        }
    } catch (_) {
        // Repli silencieux
    }
    return clean;
}

async function buildTranslationsBundle(title = "", description = "", category = "") {
    const verifiedDesc = parseDescription(description) || String(title || "").trim();
    const bundle = {};
    for (const lang of SUPPORTED_LANGUAGES) {
        const [tTitle, tDesc, tCat] = await Promise.all([
            translateTextForLang(title, lang.code),
            translateTextForLang(verifiedDesc, lang.code),
            translateTextForLang(category, lang.code)
        ]);
        bundle[lang.code] = {
            label: lang.label,
            title: tTitle || title,
            description: tDesc || verifiedDesc,
            category: tCat || category
        };
    }
    return bundle;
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

function getTierUnitPriceForQty(tiers, qty, fallbackUnitPrice) {
    const q = Math.max(1, Number(qty || 1));
    if (!Array.isArray(tiers) || !tiers.length) return fallbackUnitPrice;
    const match = tiers.find(t => q >= t.minQty && (t.maxQty === null || q <= t.maxQty));
    return match ? Number(match.unitPrice || fallbackUnitPrice) : Number(tiers[tiers.length - 1]?.unitPrice || fallbackUnitPrice);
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

            if (parsed.length > 0) return normalizeTiers(parsed, basePriceFCFA, marginPct);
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
            if (pauseMs > 0 && cursor < items.length) await sleep(pauseMs);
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
            wholesaleTiers: [],
            translations: {}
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
            wholesaleTiers: [],
            translations: {}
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
        this.bulkPublishing = false;
        this.bulkCompleted = false;
        this.redirectTimer = null;
        this.selectedLang = "fr";
        this.selectedCurrency = "XOF";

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
        this.translations = {};

        const initBase = Math.round(Number(this.product.price || this.product.sellPrice || 0) * CONFIG.exchangeRate);
        const initMargin = (CONFIG.commissions.affiliation || 5) + (CONFIG.commissions.plateforme || 25);
        wholesaleTiersArray = normalizeTiers(CONFIG.defaultWholesaleTiers, initBase, initMargin);

        manualCategoryOverride = null;
        productCategoryValue = detectCategoryIntelligently(this.product, "");

        this.render();
        this.bindEvents();
        this.fetchDetailsAndVariants();
    }

    clearQueueAfterPublish() {
        this.queue = [];
        try {
            localStorage.removeItem("dakpro_cj_bulk_queue");
        } catch (_) { /* ignore */ }
        if (Array.isArray(window.dpeBulkQueue)) {
            window.dpeBulkQueue = [];
        }
        if (window.dpeActivePublisherPayload) {
            window.dpeActivePublisherPayload.products = [];
        }
    }

    goBackToImporter() {
        clearTimeout(this.redirectTimer);
        this.redirectTimer = null;
        returnToCatalog();
    }

    render() {
        const p = this.product || {};
        const baseUsd = Number(p.price || p.sellPrice || 0);
        const baseFcfa = Math.round(baseUsd * CONFIG.exchangeRate);
        const marginPct = (CONFIG.commissions.affiliation || 5) + (CONFIG.commissions.plateforme || 25);
        const suggestedPrice = computeTieredPrice(baseFcfa, marginPct, 0);
        const rawDesc = verifyAndBuildDescription(p, "");

        this.container.innerHTML = `
        <style>
        .dakpub { background:#0f0f13; color:#f9fafb; padding:16px; border-radius:12px; border:1px solid #333; font-family:inherit; }
        .dakpub * { box-sizing:border-box; }
        .dakpub-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; border-bottom:2px solid #D4AF37; padding-bottom:12px; margin-bottom:14px; }
        .dakpub-title { margin:0; color:#FFD700; font-size:18px; font-weight:700; }
        .dakpub-badge { background:#1a1a1f; color:#4ade80; border:1px solid #16a34a; padding:6px 10px; border-radius:6px; font-size:10px; font-weight:700; }
        .dakpub-grid { display:grid; grid-template-columns:1fr; gap:14px; }
        @media(min-width:900px){ .dakpub-grid { grid-template-columns:315px 1fr; } }
        .dakpub-panel { background:#16161c; border:1px solid #443a18; border-radius:10px; padding:12px; }
        .dakpub-img { width:100%; height:220px; object-fit:contain; background:#0b0b0e; border-radius:8px; }
        .dakpub-field { margin-bottom:10px; }
        .dakpub-field label { display:block; font-size:11px; color:#D4AF37; margin-bottom:4px; font-weight:600; }
        .dakpub-field input, .dakpub-field select, .dakpub-field textarea { width:100%; padding:9px 10px; border-radius:6px; background:#0b0b0e; color:#fff; border:1px solid #444; font-size:12px; }
        .dakpub-row { display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:10px; }
        .dakpub-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
        .dakpub-btn { padding:10px 14px; border-radius:7px; border:0; font-weight:700; font-size:12px; cursor:pointer; }
        .dakpub-btn:disabled { opacity:.55; cursor:not-allowed; }
        .dakpub-btn-gold { background:linear-gradient(135deg,#D4AF37,#FFD700); color:#050505; }
        .dakpub-btn-green { background:linear-gradient(135deg,#15803d,#16a34a); color:#fff; border:1px solid #4ade80; }
        .dakpub-btn-dark { background:#23232c; color:#e5e7eb; border:1px solid #555; }
        .dakpub-calc { margin-top:10px; background:#0b0b0e; border:1px solid #80651f; border-radius:8px; padding:10px; font-size:11px; }
        .dakpub-tiers { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:8px; margin-top:8px; }
        .dakpub-tier { background:#16161c; border:1px solid #333; border-radius:6px; padding:8px; font-size:11px; }
        .dakpub-vars { display:grid; grid-template-columns:repeat(auto-fill,minmax(145px,1fr)); gap:8px; margin-top:8px; max-height:260px; overflow:auto; }
        .dakpub-var { background:#0b0b0e; border:1px solid #333; border-radius:8px; padding:6px; font-size:10px; }
        .dakpub-var img { width:100%; height:80px; object-fit:contain; background:#14141a; border-radius:5px; }
        .dakpub-progress { margin-top:12px; background:#0b0b0e; border:1px solid #333; border-radius:8px; padding:10px; font-size:11px; color:#d1d5db; }
        .dakpub-bar { height:8px; background:#1f2937; border-radius:999px; overflow:hidden; margin-top:6px; }
        .dakpub-bar > div { height:100%; width:0%; background:linear-gradient(90deg,#D4AF37,#22c55e); transition:width .25s; }
        </style>
        <section class="dakpub">
            <div class="dakpub-top">
                <div>
                    <h2 class="dakpub-title">DAKPRO ÉLITE — PUBLISHER R2 + FIREBASE</h2>
                    <div style="font-size:11px;color:#9ca3af;">7 langues + Devises stables • Index léger RTDB • Gros médias/JSON R2</div>
                </div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                    <select id="dakpub-lang" style="background:#16161c;color:#FFD700;border:1px solid #D4AF37;border-radius:6px;padding:6px 8px;font-size:11px;">
                        ${SUPPORTED_LANGUAGES.map(l => `<option value="${l.code}" ${l.code === this.selectedLang ? "selected" : ""}>${l.flag} ${l.label}</option>`).join("")}
                    </select>
                    <select id="dakpub-currency" style="background:#16161c;color:#4ade80;border:1px solid #16a34a;border-radius:6px;padding:6px 8px;font-size:11px;">
                        ${SUPPORTED_CURRENCIES.map(c => `<option value="${c.code}" ${c.code === this.selectedCurrency ? "selected" : ""}>${c.code} (${c.symbol})</option>`).join("")}
                    </select>
                    <span class="dakpub-badge" id="dakpub-status">● PRÊT</span>
                </div>
            </div>

            <div class="dakpub-grid">
                <div class="dakpub-panel">
                    <img id="dakpub-preview-img" class="dakpub-img" src="${escapeAttr(cleanImageUrl(p.image))}" alt="${escapeAttr(p.name || "Produit")}">
                    <div style="margin-top:8px;font-size:11px;color:#9ca3af;" id="dakpub-meta-info">
                        PID CJ : ${escapeHtml(p.pid || "—")} • Stock : ${Number(p.stock || 0)}
                    </div>
                    <div class="dakpub-calc" id="dakpub-cart-sim">
                        <div style="color:#FFD700;font-weight:700;margin-bottom:4px;">🧮 Simulateur Panier Gros / Détail</div>
                        <label style="font-size:10px;color:#aaa;">Quantité ajoutée au panier :</label>
                        <input id="dakpub-cart-qty" type="number" min="1" value="1" style="margin-top:4px;padding:6px;">
                        <div id="dakpub-cart-result" style="margin-top:6px;color:#4ade80;font-weight:700;"></div>
                    </div>
                    <div class="dakpub-actions">
                        <button type="button" class="dakpub-btn dakpub-btn-dark" id="dakpub-back-catalog">← Retour Importateur</button>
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
                            <label>Prix CJ (USD)</label>
                            <input id="dakpub-cj-usd" type="number" step="0.01" value="${baseUsd}">
                        </div>
                        <div class="dakpub-field">
                            <label>Prix de vente calculé (FCFA)</label>
                            <input id="dakpub-prix" type="number" value="${suggestedPrice}">
                        </div>
                        <div class="dakpub-field">
                            <label>Promo (FCFA)</label>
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
                            <label>Stock total</label>
                            <input id="dakpub-stock" type="number" value="${Number(p.stock || 50)}">
                        </div>
                        <div class="dakpub-field">
                            <label>Options</label>
                            <div style="display:flex;gap:10px;padding-top:6px;font-size:12px;">
                                <label style="margin:0;color:#fff;"><input type="checkbox" id="dakpub-flash"> Flash</label>
                                <label style="margin:0;color:#fff;"><input type="checkbox" id="dakpub-reco" checked> Recommandé</label>
                            </div>
                        </div>
                    </div>

                    <div class="dakpub-calc">
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                            <strong style="color:#FFD700;">Paliers Gros & Détail (calculés auto)</strong>
                            <span id="dakpub-margin-summary" style="color:#9ca3af;">Marge : ${marginPct}%</span>
                        </div>
                        <div class="dakpub-tiers" id="dakpub-tiers-list"></div>
                    </div>

                    <div class="dakpub-field" style="margin-top:10px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                            <label style="margin:0;">Description vérifiée (7 langues générées dans R2 translations.json + meta.json)</label>
                            <button type="button" class="dakpub-btn dakpub-btn-dark" id="dakpub-translate-btn" style="padding:4px 9px;font-size:10px;">🌐 Traduire 7 langues</button>
                        </div>
                        <textarea id="dakpub-desc" rows="4">${escapeHtml(rawDesc)}</textarea>
                    </div>

                    <div class="dakpub-field">
                        <label>Aperçu des variantes avant publication (<span id="dakpub-var-count">0</span>)</label>
                        <div class="dakpub-vars" id="dakpub-variants-grid"></div>
                    </div>

                    <div class="dakpub-actions">
                        <button type="button" class="dakpub-btn dakpub-btn-gold" id="dakpub-publish-one">⬆ PUBLIER & RETOUR IMPORTATEUR</button>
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
        this.recalculatePricingAndCart();
        this.renderVariantsPreview();
    }

    recalculatePricingAndCart() {
        const $ = s => this.container.querySelector(s);
        const usd = Math.max(0, Number($("#dakpub-cj-usd")?.value || 0));
        const aff = Math.max(0, Number($("#dakpub-aff")?.value ?? CONFIG.commissions.affiliation));
        const plat = Math.max(0, Number($("#dakpub-plat")?.value ?? CONFIG.commissions.plateforme));
        const totalMargin = aff + plat;
        const baseFcfa = Math.round(usd * CONFIG.exchangeRate);
        const unitPrice = computeTieredPrice(baseFcfa, totalMargin, 0);

        const prixInput = $("#dakpub-prix");
        if (prixInput && document.activeElement !== prixInput) {
            prixInput.value = unitPrice;
        }

        const marginSummary = $("#dakpub-margin-summary");
        if (marginSummary) {
            marginSummary.textContent = `Base ${formatCurrencyPrice(baseFcfa, this.selectedCurrency, CONFIG.exchangeRate)} + ${totalMargin}%`;
        }

        wholesaleTiersArray = normalizeTiers(CONFIG.defaultWholesaleTiers, baseFcfa, totalMargin);
        const tiersEl = $("#dakpub-tiers-list");
        if (tiersEl) {
            tiersEl.innerHTML = wholesaleTiersArray.map(t => `
                <div class="dakpub-tier">
                    <div style="color:#FFD700;font-weight:700;">${escapeHtml(t.label)}</div>
                    <div>-${t.discountPct}% • <strong>${escapeHtml(formatCurrencyPrice(t.unitPrice, this.selectedCurrency, CONFIG.exchangeRate))}</strong> / u</div>
                </div>
            `).join("");
        }

        const activePrice = Math.max(1, Number($("#dakpub-prix")?.value || unitPrice));
        const qty = Math.max(1, Number($("#dakpub-cart-qty")?.value || 1));
        const tierUnit = getTierUnitPriceForQty(wholesaleTiersArray, qty, activePrice);
        const totalCart = qty * tierUnit;
        const cartRes = $("#dakpub-cart-result");
        if (cartRes) {
            cartRes.textContent = `${qty} u × ${formatCurrencyPrice(tierUnit, this.selectedCurrency, CONFIG.exchangeRate)} = ${formatCurrencyPrice(totalCart, this.selectedCurrency, CONFIG.exchangeRate)}`;
        }
    }

    renderVariantsPreview() {
        const grid = this.container?.querySelector("#dakpub-variants-grid");
        const countEl = this.container?.querySelector("#dakpub-var-count");
        const vars = Array.isArray(this.variants) ? this.variants : [];
        if (countEl) countEl.textContent = String(vars.length);
        if (!grid) return;

        if (!vars.length) {
            grid.innerHTML = `<div style="font-size:11px;color:#9ca3af;">Aucune variante détectée (image principale utilisée).</div>`;
            return;
        }

        grid.innerHTML = vars.map((v, idx) => `
            <div class="dakpub-var">
                <img src="${escapeAttr(cleanImageUrl(v.image))}" alt="${escapeAttr(v.couleur || `Variante ${idx + 1}`)}" loading="lazy">
                <div style="margin-top:4px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(v.couleur || `Variante ${idx + 1}`)}</div>
                <div style="color:#FFD700;">${escapeHtml(formatCurrencyPrice(v.prix || 0, this.selectedCurrency, CONFIG.exchangeRate))} • Stock ${Number(v.stock || 0)}</div>
            </div>
        `).join("");
    }

    bindEvents() {
        const $ = s => this.container.querySelector(s);
        $("#dakpub-back-catalog")?.addEventListener("click", () => {
            this.goBackToImporter();
        });
        $("#dakpub-prev-prod")?.addEventListener("click", () => this.selectQueueIndex(this.activeIndex - 1));
        $("#dakpub-next-prod")?.addEventListener("click", () => this.selectQueueIndex(this.activeIndex + 1));
        $("#dakpub-cat")?.addEventListener("change", (e) => {
            manualCategoryOverride = e.target.value;
            productCategoryValue = e.target.value;
        });

        $("#dakpub-lang")?.addEventListener("change", async (e) => {
            this.selectedLang = e.target.value;
            const descEl = $("#dakpub-desc");
            if (descEl && this.translations[this.selectedLang]?.description) {
                descEl.value = this.translations[this.selectedLang].description;
            } else if (descEl) {
                descEl.value = await translateTextForLang(descEl.value, this.selectedLang);
            }
        });

        $("#dakpub-currency")?.addEventListener("change", (e) => {
            this.selectedCurrency = e.target.value;
            this.recalculatePricingAndCart();
            this.renderVariantsPreview();
        });

        ["#dakpub-cj-usd", "#dakpub-aff", "#dakpub-plat", "#dakpub-cart-qty", "#dakpub-prix"].forEach(sel => {
            $(sel)?.addEventListener("input", () => {
                this.recalculatePricingAndCart();
                this.renderVariantsPreview();
            });
        });

        $("#dakpub-translate-btn")?.addEventListener("click", async () => {
            const descEl = $("#dakpub-desc");
            const nomEl = $("#dakpub-nom");
            const catEl = $("#dakpub-cat");
            if (!descEl) return;
            this.setStatus("● TRADUCTION 7 LANGUES...");
            const verifiedDesc = verifyAndBuildDescription(this.product, descEl.value);
            this.translations = await buildTranslationsBundle(
                nomEl?.value || this.product?.name || "",
                verifiedDesc,
                catEl?.value || productCategoryValue
            );
            if (this.translations[this.selectedLang]?.description) {
                descEl.value = this.translations[this.selectedLang].description;
            }
            this.setStatus("● 7 LANGUES PRÊTES");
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
        this.translations = {};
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

    setActionsDisabled(disabled) {
        const ids = ["#dakpub-publish-one", "#dakpub-publish-bulk", "#dakpub-translate-btn"];
        ids.forEach(sel => {
            const btn = this.container?.querySelector(sel);
            if (btn) btn.disabled = Boolean(disabled);
        });
    }

    async fetchDetailsAndVariants() {
        const p = this.product;
        const affPct = Number(this.container?.querySelector("#dakpub-aff")?.value ?? CONFIG.commissions.affiliation);
        const platPct = Number(this.container?.querySelector("#dakpub-plat")?.value ?? CONFIG.commissions.plateforme);

        const verifiedDesc = verifyAndBuildDescription(p, "");
        if (verifiedDesc && !Object.keys(this.translations).length) {
            this.translations = await buildTranslationsBundle(p.name || "", verifiedDesc, productCategoryValue);
            const descEl = this.container?.querySelector("#dakpub-desc");
            if (descEl && this.translations[this.selectedLang]?.description) {
                descEl.value = this.translations[this.selectedLang].description;
            }
        }

        if (!p?.pid) return;
        const vars = Array.isArray(p.variants) && p.variants.length
            ? p.variants
            : await this.fetchVariantsForItem(p, affPct, platPct);
        this.variants = vars;
        variantsArray = vars;
        this.renderVariantsPreview();

        const baseUsd = Number(p.price || p.sellPrice || 0);
        const baseFcfa = Math.round(baseUsd * CONFIG.exchangeRate);
        wholesaleTiersArray = extractCJWholesaleTiers(p.rawDetail || {}, {}, p, baseFcfa, affPct + platPct);
        this.recalculatePricingAndCart();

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
            texteUrl = "",
            translationsKey = "",
            translationsUrl = ""
        } = options;

        const margeAppliquee = affPct + platPct;
        const prodId = forcedProdId || push(ref(this.db, CONFIG.FIREBASE_PATH)).key;
        const finalImage = cleanImageUrl(image);

        // Index Firebase RTDB allégé (les gros textes/traductions/variantes restent dans R2)
        const payload = {
            id: prodId,
            nom: String(nom || "").slice(0, 100),
            cat: String(categorie || "").slice(0, 60),
            prix,
            deviseBase: "XOF",
            devises: SUPPORTED_CURRENCIES.map(c => c.code),
            langues: SUPPORTED_LANGUAGES.map(l => l.code),
            img: finalImage,
            metaKey: metaKey || `${CONFIG.R2.path}${prodId}/meta.json`,
            metaUrl: metaUrl || "",
            txtKey: texteR2Key || "",
            txtUrl: texteUrl || "",
            i18nKey: translationsKey || "",
            i18nUrl: translationsUrl || "",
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
            vendeurUid,
            translations: providedTranslations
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
            txtUploaded: false,
            i18nUploaded: false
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

        const verifiedDescription = verifyAndBuildDescription(item, description);
        const texteR2Key = `${pubFolder}/contenu.txt`;
        let finalTexteUrl = "";
        let finalTexteKey = "";

        const translationsKey = `${pubFolder}/translations.json`;
        let finalTranslationsUrl = "";
        let finalTranslationsKey = "";

        const translationsBundle = providedTranslations && Object.keys(providedTranslations).length
            ? providedTranslations
            : await buildTranslationsBundle(nom, verifiedDescription, categorie);

        const preparedTiers = normalizeTiers(tiers, prixBase, affPct + platPct);

        const pricesByCurrency = {};
        for (const c of SUPPORTED_CURRENCIES) {
            pricesByCurrency[c.code] = {
                unit: convertCurrencyStable(prix, c.code, CONFIG.exchangeRate),
                promo: promoValue ? convertCurrencyStable(promoValue, c.code, CONFIG.exchangeRate) : null,
                tiers: preparedTiersPlaceholder(preparedTiers, prixBase, affPct + platPct, c.code)
            };
        }

        const metaKey = `${pubFolder}/meta.json`;
        let finalMetaUrl = "";
        let finalMetaKey = "";
        const gallery = Array.from(new Set([
            finalImageUrl,
            ...(Array.isArray(item.images) ? item.images.map(cleanImageUrl) : []),
            ...(Array.isArray(item.gallery) ? item.gallery.map(cleanImageUrl) : []),
            ...preparedVariants.map(v => v.image)
        ])).filter(Boolean);

        const txtPromise = verifiedDescription.length > 0
            ? uploadFileToR2({
                fileOrBlob: new Blob([verifiedDescription], { type: "text/plain;charset=utf-8" }),
                key: texteR2Key,
                contentType: "text/plain; charset=utf-8"
            }).then(up => {
                finalTexteUrl = up.url;
                finalTexteKey = up.key;
                stats.txtUploaded = true;
            }).catch(err => console.warn("Upload contenu.txt R2 ignoré :", err?.message || err))
            : Promise.resolve();

        const i18nPromise = uploadFileToR2({
            fileOrBlob: new Blob([JSON.stringify(translationsBundle)], { type: "application/json;charset=utf-8" }),
            key: translationsKey,
            contentType: "application/json; charset=utf-8"
        }).then(up => {
            finalTranslationsUrl = up.url;
            finalTranslationsKey = up.key;
            stats.i18nUploaded = true;
        }).catch(err => console.warn("Upload translations.json R2 ignoré :", err?.message || err));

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
            devise: "XOF",
            exchangeRateUSD: CONFIG.exchangeRate,
            pricesByCurrency,
            translationsUrl: finalTranslationsUrl,
            translations: translationsBundle,
            image: finalImageUrl,
            imageKey: finalImageKey,
            gallery,
            description: verifiedDescription,
            description_raw: parseDescription(item.description || ""),
            contenuUrl: finalTexteUrl,
            variantes: preparedVariants,
            wholesaleTiers: preparedTiers,
            stockTotal: Number(options.stockTotal ?? item.stock ?? 50),
            commissions: {
                seller: Math.max(0, 100 - (affPct + platPct)),
                affiliate: affPct,
                platform: platPct
            }
        };

        await Promise.all([txtPromise, i18nPromise]);
        metaBundle.contenuUrl = finalTexteUrl;
        metaBundle.translationsUrl = finalTranslationsUrl;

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
            texteUrl: finalTexteUrl,
            translationsKey: finalTranslationsKey || translationsKey,
            translationsUrl: finalTranslationsUrl
        });

        await set(ref(this.db, `${CONFIG.FIREBASE_PATH}/${prodId}`), payload);
        return { prodId, payload, metaUrl: finalMetaUrl, stats };
    }

    async publishCurrentProduct() {
        if (this.bulkPublishing) return;
        this.setActionsDisabled(true);

        const $ = s => this.container.querySelector(s);
        const item = this.product || {};
        const nom = ($("#dakpub-nom")?.value || item.name || "Produit CJ").trim();
        const categorie = manualCategoryOverride || $("#dakpub-cat")?.value || detectCategoryIntelligently(item);
        const prix = Math.max(1, Number($("#dakpub-prix")?.value || 0));
        const promoVal = Number($("#dakpub-promo")?.value || 0);
        const promoValue = promoVal > 0 ? promoVal : null;
        const affPct = Math.max(0, Number($("#dakpub-aff")?.value ?? CONFIG.commissions.affiliation));
        const platPct = Math.max(0, Number($("#dakpub-plat")?.value ?? CONFIG.commissions.plateforme));
        const stockTotal = Math.max(0, Number($("#dakpub-stock")?.value ?? item.stock ?? 50));
        const isFlash = Boolean($("#dakpub-flash")?.checked);
        const isRecommande = Boolean($("#dakpub-reco")?.checked);
        const description = verifyAndBuildDescription(item, $("#dakpub-desc")?.value || "");
        const usd = Number($("#dakpub-cj-usd")?.value ?? item.price ?? item.sellPrice ?? 0);
        const prixBase = Math.round(usd * CONFIG.exchangeRate);
        const user = this.auth?.currentUser;

        this.setStatus("● PUBLICATION R2...");
        this.setProgress("Vérification description, médias, 7 langues & métadonnées R2...", 35);

        try {
            const res = await this.publishSingleEntry(item, {
                nom,
                vendeurNom: user?.displayName || "DAKPRO ÉLITE",
                vendeurUid: user?.uid || "anonymous",
                prixBase,
                prix,
                promoValue,
                stockTotal,
                description,
                translations: this.translations,
                variantes: this.variants.length ? this.variants : variantsArray,
                tiers: wholesaleTiersArray,
                image: item.image,
                categorie,
                affPct,
                platPct,
                isFlash,
                isRecommande
            });

            this.clearQueueAfterPublish();
            this.setProgress(`✅ Publié avec succès (${res.prodId}) — Retour vers l'importateur...`, 100);
            this.setStatus("● PUBLIÉ");

            clearTimeout(this.redirectTimer);
            this.redirectTimer = setTimeout(() => {
                this.goBackToImporter();
            }, CONFIG.REDIRECT_DELAY_MS);

            return res;
        } catch (err) {
            this.setStatus("● ERREUR");
            this.setProgress(`Erreur de publication : ${err?.message || err}`, 0);
            this.setActionsDisabled(false);
            throw err;
        }
    }

    async publishQueueInBulk() {
        if (this.bulkPublishing || this.bulkCompleted) return;
        this.bulkPublishing = true;
        this.setActionsDisabled(true);
        this.setStatus("● LOT EN COURS...");

        const queueSnapshot = this.queue.slice();
        const total = queueSnapshot.length;
        let done = 0;

        try {
            await mapWithConcurrency(
                queueSnapshot,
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
                    const verifiedDesc = verifyAndBuildDescription(item, "");
                    const translations = await buildTranslationsBundle(item.name || "Produit CJ", verifiedDesc, categorie);
                    const user = this.auth?.currentUser;

                    await this.publishSingleEntry(item, {
                        nom: item.name || "Produit CJ",
                        vendeurNom: user?.displayName || "DAKPRO ÉLITE",
                        vendeurUid: user?.uid || "anonymous",
                        prixBase,
                        prix,
                        promoValue: null,
                        stockTotal: Number(item.stock || 50),
                        description: translations.fr?.description || verifiedDesc,
                        translations,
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

            this.bulkCompleted = true;
            this.clearQueueAfterPublish();
            this.setStatus(`● PUBLIÉ (${done}/${total})`);
            this.setProgress(`✅ Publié avec succès (${done}/${total}) — Retour vers l'importateur...`, 100);

            clearTimeout(this.redirectTimer);
            this.redirectTimer = setTimeout(() => {
                this.goBackToImporter();
            }, CONFIG.REDIRECT_DELAY_MS);
        } catch (err) {
            console.error("Erreur publication en masse:", err);
            this.setStatus("● ERREUR LOT");
            this.setProgress(`Erreur après ${done}/${total} : ${err?.message || err}`, (done / total) * 100);
            this.setActionsDisabled(false);
        } finally {
            this.bulkPublishing = false;
        }
    }
}

function preparedTiersPlaceholder(tiers, prixBase, marginPct, currencyCode) {
    return normalizeTiers(tiers, prixBase, marginPct).map(t => ({
        id: t.id,
        minQty: t.minQty,
        maxQty: t.maxQty,
        discountPct: t.discountPct,
        unitPriceXOF: t.unitPrice,
        unitPrice: convertCurrencyStable(t.unitPrice, currencyCode, CONFIG.exchangeRate),
        label: t.label
    }));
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
