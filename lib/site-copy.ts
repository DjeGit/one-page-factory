/**
 * Copie centralisée fr/es/uk pour le CHROME du site catalogue Tendpick
 * (header, footer, bannière hero, pages catalogue/catégorie,
 * page bio, métadonnées globales).
 *
 * Point d'entrée unique — les composants piochent ici plutôt que de
 * dupliquer des chaînes en dur. Complète lib/consent-copy.ts (cookies /
 * disclosure, déjà localisé séparément) sans le dupliquer.
 *
 * Hors périmètre volontairement (03/10, demande Jerome "traduis tous les
 * textes des 3 sites" scopée au catalogue après clarification) : les
 * one-pages produit générées par IA (app/[slug]/page.tsx et ses sections
 * HeroSection/ProductShowcase/Benefits/PainPoints/Testimonials/FAQ) sont un
 * système séparé avec son propre i18n partiel (CTA_I18N dans
 * app/[slug]/page.tsx) — à traiter à part si besoin.
 */

import type { Market } from '@/lib/market';

function plural(n: number, fr = 's'): string {
  return n > 1 ? fr : '';
}

interface SiteCopy {
  nav: {
    homeAria: string;
    buyingGuide: string;
    blog: string;
    seeAll: string;
    searchPlaceholder: string;
    searchAria: string;
    cartAria: (count: number) => string;
    cartTitle: string;
    menuAria: string;
    categoriesLabel: string;
    cartLabel: string;
    itemCount: (count: number) => string;
  };
  footer: {
    tagline: string;
    categoriesLabel: string;
    allCatalog: string;
    help: string;
    about: string;
    method: string;
    partners: string;
    legalMentions: string;
    privacy: string;
    contact: string;
    newsletter: string;
    newsletterSub: string;
    emailPlaceholder: string;
    newsletterButtonTitle: string;
    ok: string;
    copyrightPrefix: string;
    transparencyLink: string;
  };
  hero: {
    slides: { headlineLine1: string; headlineLine2: string; subtitle: string }[];
    slideAria: (i: number) => string;
  };
  common: {
    priceAtMerchant: string;
    freeShipping: string;
    seeArrow: string;
    /** Pastille du produit vedette de sa catégorie. */
    vedette: string;
  };
  home: {
    momentSelection: string;
    seeAllProducts: string;
    blogTeaserTitle: string;
    exploreCategoryDesc: string;
    ourAdvice: string;
    fromBlog: string;
    blogImageAlt: string;
    readArticle: string;
    seeAllBlog: string;
    howItWorks: string;
    steps: { emoji: string; title: string; desc: string }[];
    /** Texte d'introduction visible sur l'accueil (SEO + transparence éditoriale). */
    intro: { title: string; paragraphs: string[]; guideCta: string; blogCta: string };
  };
  category: {
    metaDescription: (name: string) => string;
    productCount: (n: number) => string;
    newSoon: string;
    preparing: string;
    comeBackDays: string;
  };
  products: {
    metaTitle: string;
    metaDescription: string;
    resultsFor: (q: string) => string;
    ourSelection: string;
    productCountUpdated: (n: number) => string;
    noResultsQuery: string;
    newSoon: string;
    backToCatalog: string;
    nothingFor: (q: string) => string;
    firstSelectionPreparing: string;
    comeBackHours: string;
  };
  blogPage: {
    metaTitle: string;
    metaDescription: string;
    all: string;
    noArticles: string;
  };
  // Guide d'achat (21/10) : section à part entière, entrée du menu.
  guidePage: {
    metaTitle: string;
    metaDescription: string;
    moreGuides: string;
    readGuide: string;
  };
  // Page produit (06/10, maquette A validée par Jerome). Remplace les
  // chaînes en dur de l'ancienne one-page (CTA_I18N dans app/[slug]).
  // Le CONTENU du produit (titre, description, points forts, FAQ) vient de
  // la DB dans la langue du marché du produit — seul le chrome est ici.
  product: {
    locale: string;
    breadcrumbAria: string;
    breadcrumbHome: string;
    availableOn: (source: string) => string;
    seeOffer: (source: string | null) => string;
    seeOfferShort: string;
    redirectNote: string;
    securePayment: string;
    deliveryMerchant: string;
    freeShippingSub: string;
    priceNote: (date: string) => string;
    tabDescription: string;
    tabPoints: string;
    tabFaq: string;
    whyChosen: string;
    inBrief: string;
    briefMarket: string;
    briefSoldBy: string;
    briefCategory: string;
    pointsTitle: string;
    faqTitle: string;
    videoTitle: string;
    videoPlay: string;
    videoOnYoutube: string;
    relatedTitle: string;
    photoAria: (n: number, total: number) => string;
    prevPhoto: string;
    nextPhoto: string;
    zoomHint: string;
    noPhoto: string;
    galleryAria: string;
  };
  bio: {
    title: string;
    productCount: (n: number) => string;
    noProduct: string;
    affiliateFooter: string;
  };
  // Fenêtres surgissantes de la fiche produit (sortie de page, e-mail).
  popups: {
    close: string;
    exit: { title: string; leaving: (name: string) => [string, string, string]; cta: string; decline: string };
    email: {
      success: string;
      useCode: (code: string) => [string, string, string];
      checkMailbox: string;
      closeButton: string;
      title: (discount: number) => string;
      subtitle: string;
      placeholder: string;
      invalid: string;
      sending: string;
      submit: string;
      noSpam: string;
    };
  };
  global: {
    siteTitleDefault: string;
    siteDescription: string;
  };
}

export const SITE_COPY: Record<Market, SiteCopy> = {
  fr: {
    nav: {
      homeAria: 'Tendpick, accueil',
      buyingGuide: "Guide d'achat",
      blog: 'Blog',
      seeAll: 'Tout voir',
      searchPlaceholder: 'Rechercher un produit…',
      searchAria: 'Rechercher',
      cartAria: (n) => `Panier, ${n} article${plural(n)}`,
      cartTitle: 'Panier — bientôt disponible',
      menuAria: 'Menu',
      categoriesLabel: 'Catégories',
      cartLabel: 'Panier',
      itemCount: (n) => `${n} article${plural(n)}`,
    },
    footer: {
      tagline: 'Six catégories tech, un coup de cœur par catégorie.',
      categoriesLabel: 'Catégories',
      allCatalog: 'Tout le catalogue',
      help: 'Aide',
      about: 'À propos',
      method: 'Notre méthode',
      partners: 'Partenariats',
      legalMentions: 'Mentions légales',
      privacy: 'Confidentialité',
      contact: 'Contact',
      newsletter: 'Newsletter',
      newsletterSub: 'Les meilleures trouvailles, une fois par semaine',
      emailPlaceholder: 'votre@email.com',
      newsletterButtonTitle: 'Newsletter — bientôt disponible',
      ok: 'OK',
      copyrightPrefix: 'Sélection affiliée,',
      transparencyLink: 'voir notre politique de transparence',
    },
    hero: {
      slides: [
        {
          headlineLine1: 'Le meilleur de la tech,',
          headlineLine2: 'choisi pour vous',
          subtitle:
            "Ordinateurs, instruments de musique, son, image, drones et impression 3D : on choisit les produits, on les présente et on vous explique pourquoi. Chaque fiche résume l'essentiel pour décider vite.",
        },
        {
          headlineLine1: 'Une sélection pensée,',
          headlineLine2: 'pas improvisée',
          subtitle:
            "Chaque produit référencé passe par une grille de critères avant d'apparaître ici. On privilégie la pertinence à la quantité.",
        },
        {
          headlineLine1: 'Un coup de cœur',
          headlineLine2: 'par catégorie',
          subtitle:
            'Dans chaque catégorie, un produit est mis en avant : celui qui offre le meilleur rapport entre ce qu’il propose et son prix. Nous expliquons pourquoi nous l’avons choisi.',
        },
        {
          headlineLine1: 'Une sélection vérifiée,',
          headlineLine2: 'en toute confiance',
          subtitle: 'Chaque produit référencé est vérifié avant publication. Pas de fausses promesses, juste une information fiable.',
        },
      ],
      slideAria: (i) => `Aller à la bannière ${i}`,
    },
    common: {
      priceAtMerchant: 'Prix chez le marchand',
      freeShipping: 'Livraison gratuite',
      seeArrow: 'Voir →',
      vedette: 'Notre coup de cœur',
    },
    home: {
      momentSelection: 'Nos coups de cœur',
      seeAllProducts: 'Voir tous les produits →',
      blogTeaserTitle: 'Visiter notre blog',
      exploreCategoryDesc: 'Nos articles dans cette catégorie',
      ourAdvice: 'Nos conseils',
      fromBlog: 'Depuis le blog',
      blogImageAlt: 'Image article',
      readArticle: "Lire l'article →",
      seeAllBlog: 'Voir tous les articles →',
      howItWorks: 'Comment ça marche',
      steps: [
        { emoji: '🔍', title: 'On analyse', desc: 'Dans six catégories, nous comparons des produits très bien notés et repérons ceux dont le prix est le plus intéressant.' },
        { emoji: '✍️', title: 'On rédige', desc: "Pour chaque produit, nous créons une fiche complète : avantages clés, FAQ, avis clients et conseils d'achat pour vous aider à décider." },
        { emoji: '🛒', title: 'Vous achetez', desc: 'Un clic sur le bouton vous emmène directement chez le marchand, en toute sécurité, sur la page du marchand.' },
      ],
      intro: {
        title: "Acheter en ligne en confiance",
        paragraphs: [
          "Tendpick est un site éditorial qui sélectionne des produits tech dans six catégories (ordinateur, instruments de musique, son, image, drone, imprimante 3D), issus de sources publiées, dans des fiches claires : points forts, limites et profil de l'acheteur à qui le produit convient. Nous ne testons pas les produits nous-mêmes : nos fiches sont rédigées avec l'aide de l'IA, puis relues.",
          "Avant d'acheter, lisez notre guide d'achat pour repérer les offres douteuses et les pièges courants, ou parcourez le blog pour des conseils par thème. Certains liens sont affiliés : si vous achetez via l'un d'eux, nous touchons une commission, sans supplément de prix pour vous.",
        ],
        guideCta: "Lire le guide d'achat",
        blogCta: 'Voir le blog',
      },
    },
    category: {
      metaDescription: (name) =>
        `${name} : notre sélection du moment, avec ce qui justifie chaque produit. Mise à jour en continu.`,
      productCount: (n) => `${n} produit${plural(n)} sélectionné${plural(n)}`,
      newSoon: 'Nouveaux produits bientôt disponibles dans cette catégorie',
      preparing: 'Sélection en cours de préparation…',
      comeBackDays: 'Revenez dans quelques jours !',
    },
    products: {
      metaTitle: 'Catalogue produits',
      metaDescription: 'Découvrez tous les produits sélectionnés par Tendpick : les meilleures ventes en ligne avec des fiches détaillées.',
      resultsFor: (q) => `Résultats pour « ${q} »`,
      ourSelection: 'Notre sélection',
      productCountUpdated: (n) => `${n} produit${plural(n)} sélectionné${plural(n)} — mis à jour chaque semaine`,
      noResultsQuery: 'Aucun produit ne correspond à cette recherche',
      newSoon: 'Nouveaux produits bientôt disponibles',
      backToCatalog: '← Voir tout le catalogue',
      nothingFor: (q) => `Rien ne correspond à « ${q} ».`,
      firstSelectionPreparing: 'Première sélection en cours de préparation…',
      comeBackHours: 'Revenez dans quelques heures !',
    },
    blogPage: {
      metaTitle: 'Blog : guides d\'achat et produits du moment',
      metaDescription:
        "Guides d'achat, comparatifs et tendances : nos articles expliquent quoi acheter, pour qui, et quand s'abstenir. Sources citées, aucun produit testé.",
      all: 'Tout',
      noArticles: 'Aucun article pour le moment — revenez bientôt !',
    },
    guidePage: {
      metaTitle: "Guide d'achat : acheter en ligne en toute sécurité",
      metaDescription:
        "Vérifier un site, repérer les faux avis, payer en sécurité, droits de rétractation et de garantie : notre guide d'achat pour acheter en ligne sans se tromper.",
      moreGuides: "Autres guides d'achat",
      readGuide: 'Lire le guide',
    },
    product: {
      locale: 'fr-FR',
      breadcrumbAria: "Fil d'Ariane",
      breadcrumbHome: 'Accueil',
      availableOn: (s) => `Disponible sur ${s}`,
      seeOffer: (s) => (s ? `Voir l'offre sur ${s}` : "Voir l'offre"),
      seeOfferShort: "Voir l'offre",
      redirectNote:
        "Vous serez redirigé vers le site du marchand. Tendpick peut percevoir une commission, sans surcoût pour vous.",
      securePayment: 'Paiement sécurisé par le marchand',
      deliveryMerchant: 'Livraison par le marchand',
      freeShippingSub: 'Frais de port offerts sur cette offre',
      priceNote: (date) => `* Prix affiché par le marchand le ${date}. Prix à confirmer avec le revendeur.`,
      tabDescription: 'Description',
      tabPoints: 'Points forts',
      tabFaq: 'Questions fréquentes',
      whyChosen: "Pourquoi on l'a retenu",
      inBrief: 'En bref',
      briefMarket: 'Marché',
      briefSoldBy: 'Vendu par',
      briefCategory: 'Catégorie',
      pointsTitle: 'Points forts',
      faqTitle: 'Questions fréquentes',
      videoTitle: 'En vidéo',
      videoPlay: 'Lire la vidéo',
      videoOnYoutube: 'Regarder sur YouTube',
      relatedTitle: 'Vous aimerez aussi',
      photoAria: (n, total) => `Afficher la photo ${n} sur ${total}`,
      prevPhoto: 'Photo précédente',
      nextPhoto: 'Photo suivante',
      zoomHint: 'Survolez pour zoomer',
      noPhoto: 'Photo à venir',
      galleryAria: 'Photos du produit',
    },
    bio: {
      title: 'Nos sélections',
      productCount: (n) => `${n} produit${n !== 1 ? 's' : ''} soigneusement sélectionnés`,
      noProduct: 'Aucun produit disponible pour le moment.',
      affiliateFooter: "Liens d'affiliation ·",
    },
    popups: {
      close: 'Fermer',
      exit: {
        title: 'Attendez !',
        leaving: (name) => ['Vous partez sans votre', name, ' ?'],
        cta: "Je profite de l'offre maintenant",
        decline: 'Non merci',
      },
      email: {
        success: 'Code envoyé !',
        useCode: (code) => ['Utilisez', code, 'à la caisse'],
        checkMailbox: 'Vérifiez votre boîte mail pour les détails.',
        closeButton: 'Fermer',
        title: (d) => `Obtenez -${d}% sur votre commande`,
        subtitle: 'Entrez votre email pour recevoir votre code promo exclusif',
        placeholder: 'votre@email.com',
        invalid: 'Veuillez entrer une adresse email valide.',
        sending: 'Envoi en cours...',
        submit: 'Recevoir mon code',
        noSpam: 'Pas de spam. Désabonnement en 1 clic.',
      },
    },
    global: {
      siteTitleDefault: "Tendpick — Notre sélection tech : ordinateur, son, image, drone, impression 3D",
      siteDescription: "Un coup de cœur par catégorie (ordinateur, instruments, son, image, drone, imprimante 3D), issu de sources publiées, fiches détaillées et guides d'achat pour acheter en ligne en toute confiance.",
    },
  },

  es: {
    nav: {
      homeAria: 'Tendpick, inicio',
      buyingGuide: "Guía de compra",
      blog: 'Blog',
      seeAll: 'Ver todo',
      searchPlaceholder: 'Buscar un producto…',
      searchAria: 'Buscar',
      cartAria: (n) => `Carrito, ${n} artículo${plural(n)}`,
      cartTitle: 'Carrito — próximamente disponible',
      menuAria: 'Menú',
      categoriesLabel: 'Categorías',
      cartLabel: 'Carrito',
      itemCount: (n) => `${n} artículo${plural(n)}`,
    },
    footer: {
      tagline: 'Seis categorías tech, una favorita por categoría.',
      categoriesLabel: 'Categorías',
      allCatalog: 'Todo el catálogo',
      help: 'Ayuda',
      about: 'Sobre nosotros',
      method: 'Nuestro método',
      partners: 'Colaboraciones',
      legalMentions: 'Aviso legal',
      privacy: 'Privacidad',
      contact: 'Contacto',
      newsletter: 'Newsletter',
      newsletterSub: 'Los mejores hallazgos, una vez por semana',
      emailPlaceholder: 'tu@email.com',
      newsletterButtonTitle: 'Newsletter — próximamente disponible',
      ok: 'OK',
      copyrightPrefix: 'Selección de afiliados,',
      transparencyLink: 'ver nuestra política de transparencia',
    },
    hero: {
      slides: [
        {
          headlineLine1: 'Lo mejor de la tecnología,',
          headlineLine2: 'elegido para ti',
          subtitle:
            'Ordenadores, instrumentos musicales, sonido, imagen, drones e impresión 3D: elegimos los productos, los presentamos y te explicamos por qué. Cada ficha resume lo esencial para decidir rápido.',
        },
        {
          headlineLine1: 'Una selección pensada,',
          headlineLine2: 'no improvisada',
          subtitle:
            'Cada producto referenciado pasa por una serie de criterios antes de aparecer aquí. Priorizamos la relevancia sobre la cantidad.',
        },
        {
          headlineLine1: 'Una favorita',
          headlineLine2: 'por categoría',
          subtitle:
            'En cada categoría destacamos un producto: el que ofrece la mejor relación entre lo que ofrece y su precio. Te explicamos por qué lo hemos elegido.',
        },
        {
          headlineLine1: 'Una selección verificada,',
          headlineLine2: 'con toda confianza',
          subtitle: 'Cada producto referenciado se verifica antes de su publicación. Sin falsas promesas, solo información fiable.',
        },
      ],
      slideAria: (i) => `Ir al banner ${i}`,
    },
    common: {
      priceAtMerchant: 'Precio en la tienda',
      freeShipping: 'Envío gratis',
      seeArrow: 'Ver →',
      vedette: 'Nuestra favorita',
    },
    home: {
      momentSelection: 'Nuestras favoritas',
      seeAllProducts: 'Ver todos los productos →',
      blogTeaserTitle: 'Visita nuestro blog',
      exploreCategoryDesc: 'Nuestros artículos en esta categoría',
      ourAdvice: 'Nuestros consejos',
      fromBlog: 'Desde el blog',
      blogImageAlt: 'Imagen del artículo',
      readArticle: 'Leer el artículo →',
      seeAllBlog: 'Ver todos los artículos →',
      howItWorks: 'Cómo funciona',
      steps: [
        { emoji: '🔍', title: 'Analizamos', desc: 'En seis categorías comparamos productos muy bien valorados y detectamos los de precio más interesante.' },
        { emoji: '✍️', title: 'Redactamos', desc: 'Para cada producto creamos una ficha completa: ventajas clave, preguntas frecuentes, opiniones de clientes y consejos de compra para ayudarte a decidir.' },
        { emoji: '🛒', title: 'Tú compras', desc: 'Un clic en el botón te lleva directamente a la tienda, de forma segura, a la página de la tienda.' },
      ],
      intro: {
        title: 'Comprar online con confianza',
        paragraphs: [
          'Tendpick es un sitio editorial que selecciona productos tech en seis categorías (ordenador, instrumentos musicales, sonido, imagen, dron, impresora 3D), procedentes de fuentes publicadas, en fichas claras: puntos fuertes, limitaciones y a qué tipo de comprador le conviene cada producto. No probamos los productos nosotros mismos: nuestras fichas se redactan con ayuda de la IA y después se revisan.',
          'Antes de comprar, lee nuestra guía de compra para detectar ofertas dudosas y trampas habituales, o explora el blog para ver consejos por temas. Algunos enlaces son de afiliados: si compras a través de uno de ellos, recibimos una comisión, sin coste adicional para ti.',
        ],
        guideCta: 'Leer la guía de compra',
        blogCta: 'Ver el blog',
      },
    },
    category: {
      metaDescription: (name) =>
        `${name}: nuestra selección del momento, con lo que justifica cada producto. Actualizada de forma continua.`,
      productCount: (n) => `${n} producto${plural(n)} seleccionado${plural(n)}`,
      newSoon: 'Nuevos productos disponibles próximamente en esta categoría',
      preparing: 'Selección en preparación…',
      comeBackDays: '¡Vuelve en unos días!',
    },
    products: {
      metaTitle: 'Catálogo de productos',
      metaDescription: 'Descubre todos los productos seleccionados por Tendpick: los más vendidos online con fichas detalladas.',
      resultsFor: (q) => `Resultados para «${q}»`,
      ourSelection: 'Nuestra selección',
      productCountUpdated: (n) => `${n} producto${plural(n)} seleccionado${plural(n)} — actualizado cada semana`,
      noResultsQuery: 'Ningún producto coincide con esta búsqueda',
      newSoon: 'Nuevos productos disponibles próximamente',
      backToCatalog: '← Ver todo el catálogo',
      nothingFor: (q) => `Nada coincide con «${q}».`,
      firstSelectionPreparing: 'Primera selección en preparación…',
      comeBackHours: '¡Vuelve en unas horas!',
    },
    blogPage: {
      metaTitle: 'Blog: guías de compra y productos del momento',
      metaDescription:
        'Guías de compra, comparativas y tendencias: nuestros artículos explican qué comprar, para quién y cuándo no hace falta. Con fuentes citadas.',
      all: 'Todo',
      noArticles: 'Ningún artículo por ahora — ¡vuelve pronto!',
    },
    guidePage: {
      metaTitle: 'Guía de compra: comprar online con seguridad',
      metaDescription:
        'Cómo saber si una tienda es fiable, detectar reseñas falsas, pagar con seguridad y conocer tus derechos: nuestra guía de compra para comprar online sin sustos.',
      moreGuides: 'Más guías de compra',
      readGuide: 'Leer la guía',
    },
    product: {
      locale: 'es-ES',
      breadcrumbAria: 'Ruta de navegación',
      breadcrumbHome: 'Inicio',
      availableOn: (s) => `Disponible en ${s}`,
      seeOffer: (s) => (s ? `Ver la oferta en ${s}` : 'Ver la oferta'),
      seeOfferShort: 'Ver la oferta',
      redirectNote:
        'Serás redirigido al sitio del vendedor. Tendpick puede recibir una comisión, sin coste adicional para ti.',
      securePayment: 'Pago seguro gestionado por el vendedor',
      deliveryMerchant: 'Envío gestionado por el vendedor',
      freeShippingSub: 'Gastos de envío incluidos en esta oferta',
      priceNote: (date) => `* Precio mostrado por el vendedor el ${date}. Precio por confirmar con el vendedor.`,
      tabDescription: 'Descripción',
      tabPoints: 'Puntos fuertes',
      tabFaq: 'Preguntas frecuentes',
      whyChosen: 'Por qué lo hemos elegido',
      inBrief: 'En resumen',
      briefMarket: 'Mercado',
      briefSoldBy: 'Vendido por',
      briefCategory: 'Categoría',
      pointsTitle: 'Puntos fuertes',
      faqTitle: 'Preguntas frecuentes',
      videoTitle: 'En vídeo',
      videoPlay: 'Reproducir el vídeo',
      videoOnYoutube: 'Ver en YouTube',
      relatedTitle: 'También te puede gustar',
      photoAria: (n, total) => `Mostrar la foto ${n} de ${total}`,
      prevPhoto: 'Foto anterior',
      nextPhoto: 'Foto siguiente',
      zoomHint: 'Pasa el ratón para ampliar',
      noPhoto: 'Foto próximamente',
      galleryAria: 'Fotos del producto',
    },
    bio: {
      title: 'Nuestras selecciones',
      productCount: (n) => `${n} producto${n !== 1 ? 's' : ''} cuidadosamente seleccionados`,
      noProduct: 'Ningún producto disponible por el momento.',
      affiliateFooter: 'Enlaces de afiliados ·',
    },
    popups: {
      close: 'Cerrar',
      exit: {
        title: '¡Espera!',
        leaving: (name) => ['¿Te vas sin tu', name, '?'],
        cta: 'Aprovechar la oferta ahora',
        decline: 'No, gracias',
      },
      email: {
        success: '¡Código enviado!',
        useCode: (code) => ['Usa', code, 'al pagar'],
        checkMailbox: 'Revisa tu correo para ver los detalles.',
        closeButton: 'Cerrar',
        title: (d) => `Consigue un ${d}% de descuento en tu pedido`,
        subtitle: 'Introduce tu correo para recibir tu código promocional exclusivo',
        placeholder: 'tu@correo.com',
        invalid: 'Introduce una dirección de correo válida.',
        sending: 'Enviando...',
        submit: 'Recibir mi código',
        noSpam: 'Sin spam. Cancela la suscripción con un clic.',
      },
    },
    global: {
      siteTitleDefault: 'Tendpick — Nuestra selección tech: ordenador, sonido, imagen, dron, impresión 3D',
      siteDescription: 'Una favorita por categoría (ordenador, instrumentos, sonido, imagen, dron, impresora 3D), a partir de fuentes publicadas, fichas detalladas y guías de compra para comprar online con confianza.',
    },
  },

  uk: {
    nav: {
      homeAria: 'Tendpick, home',
      buyingGuide: "Buying guide",
      blog: 'Blog',
      seeAll: 'See all',
      searchPlaceholder: 'Search for a product…',
      searchAria: 'Search',
      cartAria: (n) => `Cart, ${n} item${plural(n)}`,
      cartTitle: 'Cart — coming soon',
      menuAria: 'Menu',
      categoriesLabel: 'Categories',
      cartLabel: 'Cart',
      itemCount: (n) => `${n} item${plural(n)}`,
    },
    footer: {
      tagline: 'Six tech categories, one top pick in each.',
      categoriesLabel: 'Categories',
      allCatalog: 'Full catalogue',
      help: 'Help',
      about: 'About',
      method: 'Our method',
      partners: 'Partnerships',
      legalMentions: 'Legal notice',
      privacy: 'Privacy',
      contact: 'Contact',
      newsletter: 'Newsletter',
      newsletterSub: 'The best finds, once a week',
      emailPlaceholder: 'you@email.com',
      newsletterButtonTitle: 'Newsletter — coming soon',
      ok: 'OK',
      copyrightPrefix: 'Affiliate selection,',
      transparencyLink: 'see our transparency policy',
    },
    hero: {
      slides: [
        {
          headlineLine1: 'The best of tech,',
          headlineLine2: 'picked for you',
          subtitle:
            'Computers, musical instruments, audio, imaging, drones and 3D printing: we choose the products, present them and explain why. Each listing sums up what matters so you can decide fast.',
        },
        {
          headlineLine1: "A selection that's considered,",
          headlineLine2: 'never improvised',
          subtitle:
            "Every product listed here goes through a set of criteria before it's added. We prioritise relevance over quantity.",
        },
        {
          headlineLine1: 'One top pick',
          headlineLine2: 'in every category',
          subtitle:
            'In each category we feature one product: the one offering the best balance between what it delivers and its price. We explain why we chose it.',
        },
        {
          headlineLine1: 'A verified selection,',
          headlineLine2: 'you can trust',
          subtitle: 'Every product listed is checked before publishing. No false promises — just reliable information.',
        },
      ],
      slideAria: (i) => `Go to banner ${i}`,
    },
    common: {
      priceAtMerchant: 'Price at merchant',
      freeShipping: 'Free delivery',
      seeArrow: 'View →',
      vedette: 'Our top pick',
    },
    home: {
      momentSelection: 'Our top picks',
      seeAllProducts: 'See all products →',
      blogTeaserTitle: 'Visit our blog',
      exploreCategoryDesc: 'Our articles in this category',
      ourAdvice: 'Our advice',
      fromBlog: 'From the blog',
      blogImageAlt: 'Article image',
      readArticle: 'Read the article →',
      seeAllBlog: 'See all articles →',
      howItWorks: 'How it works',
      steps: [
        { emoji: '🔍', title: 'We research', desc: 'In six categories we compare highly rated products and spot the ones with the most attractive price.' },
        { emoji: '✍️', title: 'We write it up', desc: 'For every product we build a full listing: key benefits, FAQ, customer reviews and buying advice to help you decide.' },
        { emoji: '🛒', title: 'You buy', desc: 'One click takes you straight to the retailer page, safely.' },
      ],
      intro: {
        title: 'Shop online with confidence',
        paragraphs: [
          "Tendpick is an editorial site that selects tech products in six categories (computers, musical instruments, audio, imaging, drones, 3D printers), drawn from published sources, into clear listings: strengths, limitations and the kind of buyer each product suits. We do not test products ourselves: our listings are written with the help of AI and then reviewed.",
          'Before you buy, read our buying guide to spot dubious offers and common traps, or browse the blog for advice by topic. Some links are affiliate links: if you buy through one, we earn a commission at no extra cost to you.',
        ],
        guideCta: 'Read the buying guide',
        blogCta: 'Browse the blog',
      },
    },
    category: {
      metaDescription: (name) =>
        `${name}: our current pick, with what justifies each product. Kept up to date.`,
      productCount: (n) => `${n} product${plural(n)} selected`,
      newSoon: 'New products coming soon to this category',
      preparing: 'Selection coming together…',
      comeBackDays: 'Check back in a few days!',
    },
    products: {
      metaTitle: 'Product catalogue',
      metaDescription: 'Discover every product selected by Tendpick: the best online sellers with detailed listings.',
      resultsFor: (q) => `Results for "${q}"`,
      ourSelection: 'Our selection',
      productCountUpdated: (n) => `${n} product${plural(n)} selected — updated weekly`,
      noResultsQuery: 'No products match this search',
      newSoon: 'New products coming soon',
      backToCatalog: '← See the full catalogue',
      nothingFor: (q) => `Nothing matches "${q}".`,
      firstSelectionPreparing: 'Our first selection is coming together…',
      comeBackHours: 'Check back in a few hours!',
    },
    blogPage: {
      metaTitle: 'Blog: buying guides and what is trending',
      metaDescription:
        'Buying guides, comparisons and trends: our articles explain what to buy, who it suits and when to skip it. Sources cited, no products tested.',
      all: 'All',
      noArticles: 'No articles yet — check back soon!',
    },
    guidePage: {
      metaTitle: 'Buying guide: how to shop online safely',
      metaDescription:
        'Spot fake websites and reviews, pay safely and know your rights: our buying guide for shopping online with confidence.',
      moreGuides: 'More buying guides',
      readGuide: 'Read the guide',
    },
    product: {
      locale: 'en-GB',
      breadcrumbAria: 'Breadcrumb',
      breadcrumbHome: 'Home',
      availableOn: (s) => `Available on ${s}`,
      seeOffer: (s) => (s ? `See the offer on ${s}` : 'See the offer'),
      seeOfferShort: 'See the offer',
      redirectNote:
        "You'll be redirected to the merchant's site. Tendpick may earn a commission at no extra cost to you.",
      securePayment: 'Secure payment handled by the merchant',
      deliveryMerchant: 'Delivery by the merchant',
      freeShippingSub: 'Shipping costs included in this offer',
      priceNote: (date) => `* Price shown by the merchant on ${date}. Price to be confirmed with the seller.`,
      tabDescription: 'Description',
      tabPoints: 'Key features',
      tabFaq: 'FAQ',
      whyChosen: 'Why we picked it',
      inBrief: 'At a glance',
      briefMarket: 'Market',
      briefSoldBy: 'Sold by',
      briefCategory: 'Category',
      pointsTitle: 'Key features',
      faqTitle: 'Frequently asked questions',
      videoTitle: 'Video',
      videoPlay: 'Play the video',
      videoOnYoutube: 'Watch on YouTube',
      relatedTitle: 'You might also like',
      photoAria: (n, total) => `Show photo ${n} of ${total}`,
      prevPhoto: 'Previous photo',
      nextPhoto: 'Next photo',
      zoomHint: 'Hover to zoom',
      noPhoto: 'Photo coming soon',
      galleryAria: 'Product photos',
    },
    bio: {
      title: 'Our picks',
      productCount: (n) => `${n} carefully selected product${n !== 1 ? 's' : ''}`,
      noProduct: 'No products available right now.',
      affiliateFooter: 'Affiliate links ·',
    },
    popups: {
      close: 'Close',
      exit: {
        title: 'Wait!',
        leaving: (name) => ['Leaving without your', name, '?'],
        cta: 'Get the offer now',
        decline: 'No thanks',
      },
      email: {
        success: 'Code sent!',
        useCode: (code) => ['Use', code, 'at checkout'],
        checkMailbox: 'Check your inbox for the details.',
        closeButton: 'Close',
        title: (d) => `Get ${d}% off your order`,
        subtitle: 'Enter your email to receive your exclusive promo code',
        placeholder: 'you@email.com',
        invalid: 'Please enter a valid email address.',
        sending: 'Sending...',
        submit: 'Get my code',
        noSpam: 'No spam. Unsubscribe in one click.',
      },
    },
    global: {
      siteTitleDefault: 'Tendpick — Our tech picks: computers, audio, imaging, drones, 3D printing',
      siteDescription: 'One top pick per category (computers, instruments, audio, imaging, drones, 3D printers) drawn from published sources, with detailed listings and buying guides to help you shop online with confidence.',
    },
  },
};
