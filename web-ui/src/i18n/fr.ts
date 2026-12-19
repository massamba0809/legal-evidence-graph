/**
 * Chaînes de l'interface, en français. Toute chaîne affichée passe par ce fichier (ajout du wolof prévu).
 * Règles éditoriales : vocabulaire courant en mode simple ; jamais « garanti », « certain » ni « conforme à la loi ».
 */
import type { StepKey } from '@/types/api'

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`

export const fr = {
  app: {
    name: 'Legal Evidence Graph',
    subtitle: 'Recherche juridique en droit du travail',
    skipToContent: 'Aller au contenu principal',
    logoSlot: 'Emplacement du logo institutionnel',
    disclaimer:
      "Information juridique générale : cet outil ne remplace pas un conseil juridique. Vérifiez toujours les textes au Journal officiel.",
    loading: 'Chargement…',
  },

  nav: {
    newSearch: 'Nouvelle recherche',
    history: 'Historique',
    openHistory: "Ouvrir l'historique",
    evidencePanel: 'Preuves et graphe',
    openEvidence: 'Ouvrir les preuves et le graphe',
    settings: 'Réglages',
    design: 'Design system',
    credits: 'Crédits photos',
    close: 'Fermer',
    home: "Retour à l'accueil",
  },

  profile: {
    label: 'Profil',
    agent: 'Je suis un agent',
    agentShort: 'Agent',
    agentHint: 'Mode expert : identifiants, méthodes de détection, scores et statuts détaillés.',
    citizen: 'Je suis un particulier',
    citizenShort: 'Particulier',
    citizenHint: "Mode simple : vocabulaire courant, l'essentiel d'abord.",
    change: 'Changer de profil',
    current: (p: string) => `Profil : ${p}`,
  },

  home: {
    eyebrow: 'Droit du travail sénégalais',
    title: "Trouver la règle, et voir d'où elle vient.",
    lead:
      "Posez votre question : l'outil cherche dans les textes du corpus (codes, convention collective, décrets), affiche les articles exacts, leurs liens et les points à vérifier.",
    notAdvice:
      "Il ne remplace pas un conseil juridique. Pour une situation personnelle, adressez-vous à l'inspection du travail ou à un professionnel du droit.",
    examplesTitle: 'Exemples de questions',
    examplesHint: 'Choisissez une question pour voir comment fonctionne la recherche.',
    profileTitle: 'Qui êtes-vous ?',
    profileHint: 'Vous pourrez changer à tout moment.',
    howTitle: 'Comment ça marche',
    how: [
      { title: 'Recherche', text: 'Les articles qui répondent à votre question sont retrouvés dans les textes.' },
      { title: 'Liens', text: 'Les articles cités ou qui citent ces articles sont ajoutés au dossier.' },
      { title: 'Preuves', text: 'Chaque affirmation est reliée à un extrait exact, avec sa page.' },
    ],
    noEvidenceRule: 'Pas de preuve, pas de réponse.',
    noEvidenceRuleText: "Si aucun texte du corpus ne répond à la question, l'outil le dit et ne propose rien.",
  },

  examples: {
    licenciement: {
      theme: 'Licenciement',
      question: 'Quelles dispositions encadrent la rupture du contrat de travail et quelles autres dispositions doivent être consultées ?',
    },
    preavis: { theme: 'Préavis', question: 'Dans quels cas un préavis peut-il ne pas être exigé ?' },
    essai: { theme: "Période d'essai", question: "Quelle est la durée maximale de la période d'essai ?" },
    duree: { theme: 'Durée du travail', question: 'Quelle est la durée légale du travail par semaine ?' },
    conges: { theme: 'Congés', question: 'Combien de jours de congé payé le travailleur acquiert-il par mois de service ?' },
    securite: { theme: 'Sécurité au travail', question: "Quelles sont les obligations de l'employeur en matière de sécurité au travail ?" },
  },

  ask: {
    label: 'Votre question',
    placeholder: 'Écrivez votre question…',
    send: 'Rechercher',
    cancel: 'Arrêter la recherche',
    hint: 'Entrée pour envoyer · Maj + Entrée pour aller à la ligne · Ctrl + Espace pour dicter',
    tooShort: 'La question doit contenir au moins 3 caractères.',
    reviewDictation: 'Relisez la question dictée, corrigez-la si besoin, puis envoyez-la.',
    busy: 'Une recherche est déjà en cours.',
  },

  mic: {
    start: 'Dicter la question',
    stop: 'Arrêter la dictée',
    listening: 'Écoute en cours : parlez maintenant.',
    done: 'Dictée terminée. Relisez la question avant de l’envoyer.',
    unsupported:
      "La saisie vocale n'est pas disponible dans ce navigateur. Utilisez Chrome ou Edge, ou écrivez votre question.",
    denied: "L'accès au micro a été refusé. Autorisez-le dans les réglages du navigateur pour dicter votre question.",
    noSpeech: 'Aucune parole détectée. Réessayez en parlant plus près du micro.',
    network: 'La reconnaissance vocale nécessite une connexion internet. Vérifiez votre connexion ou écrivez votre question.',
    error: 'La dictée a été interrompue. Réessayez ou écrivez votre question.',
    shortcut: 'Raccourci : Ctrl + Espace',
  },

  steps: {
    guard_input: 'Contrôle de la question',
    search: 'Recherche dans les textes',
    graph: 'Liens entre articles',
    evidence: 'Dossier de preuves',
    generation: 'Rédaction de la réponse',
    guard_output: 'Contrôle de la réponse',
  } satisfies Record<StepKey, string>,

  progress: {
    title: 'Avancement de la recherche',
    pending: 'en attente',
    active: 'en cours',
    done: 'terminé',
    warning: 'terminé avec avertissement',
    error: 'interrompu',
    ms: (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`),
    announce: (label: string) => `Étape en cours : ${label}.`,
  },

  answer: {
    you: 'Votre question',
    generatedOn: (date: string) => `Réponse produite le ${date}`,
    outdated:
      'Cette réponse date de plus de 30 jours : les textes ou le corpus ont pu changer. Relancez la recherche pour obtenir une version à jour.',
    sections: {
      answer: 'Réponse',
      legalBasis: 'Base juridique',
      related: 'Dispositions liées par le graphe',
      howBuilt: 'Comment cette réponse a été construite',
      limits: 'Limites et points à vérifier',
      graph: 'Graphe des articles',
    },
    explanation: 'Explication',
    extractsIntro:
      'La synthèse automatique est indisponible : voici les extraits exacts des articles les plus pertinents, sans interprétation.',
    model: 'Synthèse rédigée automatiquement, à partir des seuls extraits ci-dessous.',
    relatedIntroSimple:
      'Les textes retrouvés renvoient aussi à d’autres articles. Ces liens ont été repérés automatiquement : lisez les articles pour confirmer. Cliquez sur un article pour ouvrir sa fiche.',
    cached: 'réponse déjà préparée',
    viewInText: 'Voir dans le texte',
    page: (p: number | null | undefined) => (p ? `page ${p}` : 'page inconnue'),
    article: (n: string) => `Article ${n}`,
    quoteVerified: 'Extrait vérifié mot pour mot dans le texte source',
    quoteFull: 'Afficher le texte complet',
    quoteShort: "Réduire l'extrait",
    relatedIntro:
      "Ces articles ne répondaient pas directement à la question : ils ont été ajoutés parce qu'un article retrouvé les cite, ou parce qu'ils le citent.",
    relatedNone: "Aucune disposition liée n'a été trouvée pour cette question.",
    justification: 'Phrase du texte qui crée ce lien',
    pathCites: 'cite',
    basisEmpty: 'Aucune citation vérifiable.',
    copy: 'Copier avec les références',
    copied: 'Réponse copiée avec ses références.',
    copyFailed: 'La copie a échoué. Sélectionnez le texte manuellement.',
    print: 'Imprimer ou enregistrer en PDF',
    report: 'Signaler un problème',
    retry: 'Relancer la recherche',
    showTrace: 'Afficher les étapes',
    hideTrace: 'Masquer les étapes',
    traceIntro: 'Chaque étape du traitement, dans l’ordre, avec sa durée.',
    evidenceCount: (n: number) => plural(n, 'preuve', 'preuves'),
    retrievedCount: (n: number) => plural(n, 'article retrouvé', 'articles retrouvés'),
    relatedCount: (n: number) => plural(n, 'article lié', 'articles liés'),
    preparing: 'Préparation du dossier de preuves…',
    writing: 'Les preuves sont prêtes. Rédaction de la réponse…',
    evidenceFirst: 'Preuves trouvées : la réponse arrive.',
  },

  refusal: {
    title: 'AUCUNE PREUVE DANS LE CORPUS',
    body: "Aucun article du corpus ne permet de répondre à cette question de manière fondée. Aucune réponse juridique n'est proposée.",
    unknownTerms: (terms: string) => `Ces mots n'apparaissent dans aucun texte du corpus : ${terms}.`,
    suggestionsTitle: 'Pour reformuler votre question',
    suggestions: [
      'Utilisez le vocabulaire des textes : employeur, travailleur, contrat, licenciement, salaire…',
      'Précisez le sujet : durée du travail, congés, préavis, période d’essai, sécurité…',
      'Posez une seule question à la fois.',
    ],
    sourcesTitle: 'Consulter les sources officielles',
  },

  blocked: {
    inputTitle: 'QUESTION BLOQUÉE PAR LES CONTRÔLES DE SÉCURITÉ',
    inputBody: "La question a été arrêtée avant toute recherche : aucun texte n'a été consulté et aucune réponse n'a été rédigée.",
    outputTitle: 'RÉPONSE RETENUE PAR LE CONTRÔLE DE SÉCURITÉ',
    outputBody:
      "La réponse rédigée a été retenue par le contrôle de sortie. Les preuves documentaires restent consultables ci-dessous.",
    reason: 'Motif',
    reference: (id: string) => `Référence de l'incident : ${id}`,
    noticeTitle: 'Information de sécurité',
  },

  alerts: {
    levels: { critical: 'Alerte critique', warning: 'Attention', info: 'Information' },
    repealedTitle: 'TEXTE POSSIBLEMENT ABROGÉ',
    repealedBody: (doc: string, by: string) =>
      `${doc} : ce texte est possiblement abrogé par ${by} — ne pas l'appliquer sans vérification.`,
    repealedByDefault: 'un texte plus récent',
    repealedCard: (by: string) => `Ce texte est possiblement abrogé par ${by} — ne pas l'appliquer sans vérification.`,
    rejectedTitle: 'CITATIONS ÉCARTÉES',
    rejectedBody: (n: number) =>
      `${plural(n, 'citation proposée', 'citations proposées')} par le modèle ne figurent pas dans les textes sources et ${n > 1 ? 'ont été écartées' : 'a été écartée'}.`,
    demoTitle: 'DONNÉES DE DÉMONSTRATION',
    demoBody: 'Ces articles sont des textes fictifs, rédigés pour tester l’outil : ils n’ont aucune valeur juridique.',
    toVerifyTitle: 'Statut des textes non vérifié',
    toVerifyBody:
      'La version et l’entrée en vigueur de ces articles n’ont pas été contrôlées : vérifiez-les au Journal officiel avant de les appliquer.',
    ocrTitle: 'Texte issu d’une numérisation (OCR)',
    ocrBody: (docs: string) =>
      `${docs} : le texte a été lu automatiquement sur un document scanné. Des erreurs de lecture sont possibles : comparez avec le PDF.`,
    relationsTitle: 'Liens entre articles à vérifier',
    relationsBody: (n: number) =>
      `${plural(n, 'lien', 'liens')} entre articles ${n > 1 ? 'ont été déduits' : 'a été déduit'} automatiquement et ${n > 1 ? 'n’ont' : 'n’a'} pas été validé${n > 1 ? 's' : ''} par un juriste.`,
    fallbackTitle: 'Pas de synthèse automatique',
    fallbackBody:
      'La rédaction automatique n’est pas disponible : les extraits exacts des textes sont affichés, sans interprétation.',
    graphFallbackTitle: 'Graphe en mode secours',
    graphFallbackBody: 'La base de graphe est indisponible : les liens sont lus dans les fichiers du corpus. Le contenu est le même.',
    guardErrorTitle: 'Contrôle de sécurité indisponible',
    guardErrorBody: (d: string) => `${d} : la question a été traitée sans ce contrôle.`,
    unknownTermsTitle: 'Mots absents du corpus',
    unknownTermsBody: (terms: string) => `Ces mots n'apparaissent dans aucun texte : ${terms}. Reformulez si besoin.`,
    insufficientTitle: 'Preuves jugées incomplètes',
    insufficientBody: 'Le modèle estime que les preuves ne permettent pas de répondre complètement à la question.',
    toleratedTitle: 'Contrôle de contenu',
    adviceInfo:
      'Information juridique générale : ne remplace pas l’avis d’un avocat ou de l’inspection du travail.',
    bm25Info: 'Le score de recherche mesure la proximité des mots avec la question, pas la validité juridique d’un texte.',
    collapsedBadge: (n: number) => plural(n, 'point d’attention', 'points d’attention'),
    // Profil Particulier : formulations simples, sans vocabulaire technique
    repealedTitleSimple: 'TEXTE PEUT-ÊTRE REMPLACÉ',
    repealedBodySimple: (doc: string, by: string) => `${doc} a peut-être été remplacé par ${by}. Ne l’appliquez pas sans vérification.`,
    repealedDetailsSimple: (arts: string) => `Articles concernés : ${arts}`,
    repealedCardSimple: (by: string) => `Ce texte a peut-être été remplacé par ${by} : ne l’appliquez pas sans vérification.`,
    noDraftTitle: 'Pas de réponse rédigée',
    noDraftBody: 'La réponse rédigée n’est pas disponible : voici les extraits exacts des textes.',
    toVerifyTitleSimple: 'Vérifier que les textes sont à jour',
    toVerifyBodySimple: 'Vérifiez au Journal officiel que ces articles sont toujours en vigueur avant de vous en servir.',
    scannedTitle: 'Textes lus sur une copie scannée',
    scannedBody: (docs: string) =>
      `${docs} : le texte affiché a été lu sur une copie scannée. En cas de doute, comparez avec la page d’origine (bouton « Voir dans le texte »).`,
    insufficientTitleSimple: 'Réponse peut-être incomplète',
    insufficientBodySimple: 'Les textes trouvés ne permettent peut-être pas de répondre à toute la question.',
    adviceSimple: 'Information générale, à faire confirmer par l’inspection du travail ou un avocat.',
    toCheckTitle: 'À vérifier',
    toCheckSummary: (n: number) => plural(n, 'point à vérifier', 'points à vérifier'),
    toCheckOpen: 'Afficher les points à vérifier',
    noteTitle: 'À noter',
    expand: 'Afficher le détail',
    collapse: 'Replier',
  },

  status: {
    to_verify: 'Statut à vérifier',
    possibly_repealed: 'Possiblement abrogé',
    repealed: 'Abrogé',
    demo: 'Démonstration',
    verified: 'Source vérifiée',
    ocr: 'Texte OCR',
    text: 'Texte numérique',
    retrieved: 'Retrouvé par la recherche',
    related: 'Ajouté par le graphe',
    linkVerified: 'Lien vérifié',
    linkToVerify: 'Lien à vérifier',
    ocrSimple: 'Copie scannée',
  } as Record<string, string>,

  /** Dispositions liées, profil Particulier : [verbe, préposition] (« renvoie aussi » + « à »). */
  related: {
    verbs: {
      REFERENCES: ['renvoie aussi', 'à'],
      EXCEPTS: ['fait aussi exception', 'à'],
      COMPLEMENTS: ['complète aussi', ''],
      AMENDS: ['modifie aussi', ''],
      REPEALS: ['abroge aussi', ''],
    } as Record<string, [string, string]>,
    other: ['est aussi lié', 'à'] as [string, string],
    openCard: (n: string, doc: string) => `Fiche de l’article ${n} (${doc})`,
  },

  /** Désignations génériques : aucun nom de modèle ni de détecteur n'est affiché. */
  presentation: {
    detector: 'le contrôle de sécurité',
    model: 'le modèle',
  },

  relation: {
    verbs: {
      REFERENCES: 'renvoie à',
      EXCEPTS: 'fait exception à',
      COMPLEMENTS: 'complète',
      AMENDS: 'modifie',
      REPEALS: 'abroge',
    } as Record<string, string>,
    other: 'est lié à',
    methods: {
      regex: 'citation explicite',
      regex_range: 'intervalle d’articles cité',
      regex_relative: 'renvoi relatif (« article précédent »)',
      rule_cue: 'indice textuel (« par dérogation », « sous réserve »)',
      regex_cross_document: 'renvoi vers un autre texte',
      nlp: 'analyse automatique',
      llm: 'proposition d’un modèle',
    } as Record<string, string>,
    confidence: (c: number) => `confiance ${c.toLocaleString('fr-FR')}`,
  },

  graph: {
    title: 'Graphe des articles',
    hint: 'Cliquez sur un article pour afficher sa fiche.',
    legendVerified: 'Lien vérifié (citation littérale)',
    legendToVerify: 'Lien à vérifier',
    legendRetrieved: 'Article retrouvé',
    legendRelated: 'Article lié',
    empty: 'Aucun lien entre articles pour cette question.',
    loading: 'Chargement du graphe…',
    source: { neo4j: 'Source des liens : base Neo4j', json_fallback: 'Source des liens : fichiers du corpus (mode secours)', demo: 'Source des liens : démonstration', none: 'Aucune source de liens' } as Record<string, string>,
    ariaLabel: (n: number, m: number) => `Graphe de ${plural(n, 'article', 'articles')} et ${plural(m, 'lien', 'liens')}`,
    neighbours: 'Afficher les voisins',
  },

  article: {
    card: 'Fiche de l’article',
    document: 'Document',
    section: 'Section',
    page: 'Page du PDF',
    status: 'Statut',
    quality: 'Qualité du texte',
    identifier: 'Identifiant',
    fullText: 'Texte intégral',
    loading: 'Chargement de l’article…',
    notFound: 'Article introuvable.',
  },

  pdf: {
    title: (doc: string, page: number | null) => `${doc}${page ? ` — page ${page}` : ''}`,
    loading: 'Chargement du document…',
    loadingPage: 'Chargement de la page…',
    error: 'Le document n’a pas pu être affiché.',
    unavailable: 'Le PDF source n’est pas disponible pour ce document.',
    offline: 'Le PDF n’est pas consultable en mode hors ligne.',
    prev: 'Page précédente',
    next: 'Page suivante',
    pageOf: (p: number, n: number) => `Page ${p} sur ${n}`,
    zoomIn: 'Agrandir',
    zoomOut: 'Réduire',
    openNew: 'Ouvrir le PDF dans un nouvel onglet',
    scanned: 'Document scanné : le texte affiché dans la réponse a été lu automatiquement (OCR).',
  },

  history: {
    title: 'Historique',
    search: 'Rechercher dans l’historique',
    empty: 'Vos recherches apparaîtront ici.',
    noMatch: 'Aucune recherche ne correspond.',
    localOnly: 'Conservé uniquement sur cet appareil.',
    groups: { pinned: 'Épinglées', today: "Aujourd'hui", yesterday: 'Hier', week: '7 derniers jours', older: 'Plus ancien' },
    actions: 'Actions',
    rename: 'Renommer',
    renameLabel: 'Nouveau titre',
    save: 'Enregistrer',
    cancel: 'Annuler',
    pin: 'Épingler',
    unpin: 'Désépingler',
    delete: 'Supprimer',
    deleteTitle: 'Supprimer cette recherche ?',
    deleteBody: (t: string) => `« ${t} » sera supprimée de cet appareil. Cette action est définitive.`,
    clearAll: 'Tout effacer',
    clearAllTitle: 'Effacer tout l’historique ?',
    clearAllBody: 'Toutes les recherches enregistrées sur cet appareil seront supprimées. Cette action est définitive.',
    confirmDelete: 'Supprimer',
    confirmClear: 'Tout effacer',
    questions: (n: number) => plural(n, 'question', 'questions'),
    untitled: 'Recherche sans titre',
  },

  health: {
    title: 'État du service',
    corpus: (n: number, d: number) => `${n.toLocaleString('fr-FR')} articles · ${d} documents`,
    graphNeo4j: 'Graphe : base Neo4j',
    graphFallback: 'Graphe : mode secours (fichiers)',
    llmOn: (m: string | null) => `Synthèse : ${m ?? 'modèle configuré'}`,
    llmOff: 'Synthèse automatique non configurée',
    offline: 'Mode hors ligne',
    offlineBanner:
      'Mode hors ligne : réponses réelles enregistrées le 18/12/2026, rejouées sans connexion au service. Aucune nouvelle recherche n’est effectuée.',
    offlineOnlyRecorded: 'En mode hors ligne, seules les questions enregistrées sont disponibles :',
    unreachable: 'Service de recherche injoignable',
    checking: 'Vérification du service…',
  },

  errors: {
    unreachableTitle: 'Le service de recherche ne répond pas',
    unreachableBody: 'Vérifiez votre connexion, puis réessayez. Si le problème persiste, le service est peut-être en maintenance.',
    timeoutTitle: 'La recherche prend trop de temps',
    timeoutBody: 'Le service n’a pas répondu à temps. Réessayez dans un instant.',
    emptyTitle: 'Réponse vide',
    emptyBody: 'Le service a répondu sans contenu exploitable. Réessayez ou reformulez la question.',
    serverTitle: 'Le service a rencontré un problème',
    serverBody: (m: string) => `Détail : ${m}`,
    retry: 'Réessayer',
    useOffline: 'Utiliser le mode hors ligne',
    notFoundTitle: 'Page introuvable',
    notFoundBody: 'Cette adresse ne correspond à aucune page.',
    conversationMissing: 'Cette recherche n’existe plus dans l’historique de cet appareil.',
  },

  avatar: {
    label: 'Guide de l’outil',
    alt: 'Illustration : agente d’accueil en tenue professionnelle, qui accompagne la recherche',
    hide: 'Masquer le guide',
    show: 'Afficher le guide',
    captions: {
      intro: 'Bonjour ! Je vous accompagne dans vos recherches.',
      idle: 'Posez votre question quand vous voulez.',
      listening: 'Je vous écoute…',
      searching: 'Je cherche dans les textes du corpus…',
      exploring: 'Je suis les liens entre les articles…',
      assembling: 'Je rassemble les preuves et je vérifie les extraits…',
      answering: 'Voici ce que disent les textes.',
      refusing: 'Je ne trouve aucune preuve : je ne peux pas répondre.',
      warning: 'Attention : lisez l’avertissement en rouge.',
      error: 'Le service ne répond pas. Voulez-vous réessayer ?',
    },
  },

  splash: { skip: 'Passer', label: 'Présentation animée de Legal Evidence Graph' },

  settings: {
    title: 'Réglages',
    description: 'Ces réglages sont conservés sur cet appareil.',
    theme: 'Thème',
    themes: { light: 'Clair', dark: 'Sombre', system: 'Selon le système' },
    textSize: 'Taille du texte',
    textSizes: { normal: 'Normale', large: 'Grande', xlarge: 'Très grande' },
    motion: 'Animations',
    motions: { auto: 'Selon le système', reduced: 'Réduites' },
    avatar: 'Afficher le guide animé',
    autoSend: 'Envoyer la question dès la fin de la dictée',
    autoSendHint: 'Sinon, la question dictée s’affiche pour relecture avant l’envoi.',
    offline: 'Mode hors ligne (réponses enregistrées)',
    offlineHint: 'Pour une démonstration sans connexion au service. Clairement signalé à l’écran.',
  },

  report: {
    title: 'Signaler un problème',
    description: 'Votre signalement aide l’équipe à corriger le corpus ou l’outil. Rien n’est envoyé automatiquement.',
    category: 'Type de problème',
    categories: {
      citation: 'Extrait ou citation incorrect',
      status: 'Texte abrogé ou statut erroné',
      missing: 'Texte ou article manquant',
      other: 'Autre',
    },
    comment: 'Description',
    commentPlaceholder: 'Décrivez le problème constaté…',
    copy: 'Copier le signalement',
    email: 'Préparer un e-mail',
    copied: 'Signalement copié : vous pouvez le coller dans un message.',
  },

  design: {
    title: 'Design system',
    intro: 'Couleurs, typographie, alertes, badges et états du guide utilisés dans l’interface.',
    colors: 'Couleurs',
    typography: 'Typographie',
    alerts: 'Alertes de garde-fou',
    badges: 'Badges de statut',
    buttons: 'Boutons',
    avatar: 'États du guide',
    motif: 'Motif',
    sample: 'Le travailleur a droit à un congé payé à la charge de l’employeur.',
  },

  sources: {
    natlex: 'NATLEX — base de législation de l’Organisation internationale du Travail',
    jo: 'Journal officiel de la République du Sénégal (version de référence des textes)',
    inspection: 'Inspection du travail et de la sécurité sociale de votre région',
  },

  footer: {
    rule: 'Pas de preuve, pas de réponse.',
    copyright: 'Legal Evidence Graph — prototype IndabaX Sénégal 2026',
  },
}

export type Messages = typeof fr
