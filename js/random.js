/* ============================================================
   PERSONNAGE ALÉATOIRE
   Tire un personnage complet et légal : profil, caractéristiques,
   compétences, avantages/défauts, événements de vie, achats,
   et remplissage de la feuille (identité, relations, casier).
   ============================================================ */
'use strict';

/* ---------- Réservoirs de noms et de détails ---------- */
const RND_PRENOMS = [
  'Alex', 'Mika', 'Dario', 'Nadia', 'Yuki', 'Ivan', 'Selma', 'Kwan', 'Rosa', 'Tomas',
  'Lina', 'Ezra', 'Kenji', 'Marisol', 'Otto', 'Zeta', 'Camille', 'Bo', 'Anouk', 'Rafael',
  'Suki', 'Dimitri', 'Neve', 'Malik', 'Iris', 'Gustavo', 'Hana', 'Théo', 'Vera', 'Nils',
  'Jun', 'Alma', 'Rachid', 'Wanda', 'Cyrus', 'Lou', 'Diego', 'Freya', 'Sami', 'Noor',
  'Viktor', 'Elsa', 'Tariq', 'Maya', 'Pablo', 'Ines', 'Bruno', 'Kira', 'Adam', 'Solveig',
  'Nathan', 'Lucia', 'Jonas', 'Rania', 'Émile', 'Sonia', 'Hugo', 'Talia', 'Karim', 'Juno',
  'Oksana', 'Mateo', 'Shiori', 'Idris', 'Perla', 'Bastien', 'Ngozi', 'Dounia', 'Leandro',
  'Astrid', 'Hamza', 'Clio', 'Ruben', 'Thanh', 'Magda', 'Ayo', 'Esteban', 'Lior', 'Nina',
  'Samuel', 'Kaya', 'Octave', 'Zainab', 'Milos', 'Fernanda', 'Arto', 'Chiara', 'Oumar',
  'Greta', 'Rémi', 'Amira', 'Kostas', 'Paloma', 'Sven', 'Yasmine', 'Donato', 'Mei',
  'Aurel', 'Fatou', 'Tibor', 'Lise', 'Omar', 'Sacha', 'Bianca', 'Hendrik', 'Leïla',
  'Casimir', 'Dalia', 'Youssef', 'Signe', 'Enzo', 'Priya', 'Lars', 'Nour', 'Matias',
  'Rosalie', 'Arman', 'Keiko', 'Faust', 'Carla', 'Boris', 'Amal', 'Soren', 'Jade',
  'Ilan', 'Marta', 'Tenzin', 'Félix', 'Oona', 'Zaid', 'Clémence', 'Nikolaï', 'Abena',
  'Lucas', 'Yara', 'Gaspard', 'Siri', 'Adil', 'Romane', 'Kaleb', 'Anya', 'Dieudonné',
  'Thelma', 'Raoul', 'Sanaa', 'Edvin', 'Lupe', 'Hyun', 'Odile', 'Massimo', 'Wren',
  'Benedikt', 'Soledad', 'Timur', 'Flore', 'Jonah', 'Aïcha', 'Pierrick', 'Dasha',
  'Noé', 'Samira', 'Orhan', 'Linnea', 'Cassio', 'Mina', 'Ferdinand', 'Taina', 'Zoltan'
];
const RND_NOMS = [
  'Vasquez', 'Okonkwo', 'Lindqvist', 'Moreau', 'Tanaka', 'Delacroix', 'Bianchi', 'Ferreira',
  'Novak', 'Haddad', 'Kowalski', 'Ruiz', 'Zhang', 'Ostrowski', 'Bakker', 'Silva', 'Petrov',
  'Nguyen', 'Almeida', 'Kaminski', 'Rossi', 'Fontaine', 'Weiss', 'Bourgeois', 'Kim',
  'Marchetti', 'Ibarra', 'Sorensen', 'Mbeki', 'Castellanos', 'Vidal', 'Reyes', 'Achebe',
  'Kuroda', 'Lambert', 'Sokolov', 'Duarte', 'Halloran', 'Benali', 'Vollmer', 'Cardoso',
  'Vance', 'Mercier', 'Osei', 'Lazar', 'Pham', 'Sandoval', 'Krieger', 'Dumont', 'Baros',
  'Adeyemi', 'Lindgren', 'Carvalho', 'Maalouf', 'Takahashi', 'Oyelaran', 'Brandt',
  'Vukovic', 'Esposito', 'Mwangi', 'Jørgensen', 'Salgado', 'Dubois', 'Haverkamp',
  'Rahimi', 'Beaulieu', 'Konaté', 'Stavros', 'Yilmaz', 'Larsen', 'Moretti', 'Thibault',
  'Okafor', 'Navarro', 'Kovač', 'Boucher', 'Hirano', 'Dziedzic', 'Aguilar', 'Nakamura',
  'Gauthier', 'Traoré', 'Bergman', 'Palomino', 'Vranken', 'Delgado', 'Szabó', 'Keita',
  'Rousseau', 'Chalhoub', 'Vargas', 'Hofmann', 'Diallo', 'Costa', 'Petit', 'Barros',
  'Lindholm', 'Serrano', 'Toussaint', 'Okeke', 'Rinaldi', 'Girard', 'Baptiste', 'Marin',
  'Zielinski', 'Hamdan', 'Fournier', 'Correia', 'Vlad', 'Bousquet', 'Nakashima',
  'Mendoza', 'Lehmann', 'Sarr', 'Caruso', 'Hollander', 'Rocha', 'Tremblay', 'Younes',
  'Kaur', 'Leclerc', 'Abiodun', 'Stenberg', 'Pires', 'Rochefort', 'Dauphin', 'Oswald',
  'Mazur', 'Figueroa', 'Beaumont', 'Harkonnen', 'Tadesse', 'Villeneuve', 'Sant’Anna',
  'Olszewski', 'Berthier', 'Nakagawa', 'Ferrand', 'Idrissi', 'Vignaud', 'Soares'
];
const RND_ALIAS = [
  'Static', 'Cendre', 'Halo', 'Verrou', 'Kilomètre', 'Sixième', 'Nickel', 'Tempo', 'Crash',
  'Vermeil', 'Cobalt', 'Rouille', 'Papier', 'Zéro', 'Sourdine', 'Quinze', 'Balafre', 'Écho',
  'Vitrine', 'Aiguille', 'Fusible', 'Mistral', 'Poussière', 'Grésil', 'Bitume', 'Cierge',
  'Fil-de-Fer', 'Boucle', 'Doublure', 'Trente-Trois', 'Néon', 'Faille', 'Cran', 'Silice',
  'Braise', 'Ruban', 'Onyx', 'Chalumeau', 'Loupe', 'Ancre', 'Verre-Pilé', 'Cadran',
  'Sirène', 'Manivelle', 'Cendrier', 'Vapeur', 'Ergot', 'Croupier', 'Cheville', 'Ourlet',
  'Bougie', 'Pylône', 'Serrure', 'Mégohm', 'Clé-à-Molette', 'Minuit', 'Dix-Huit', 'Tesson',
  'Pigment', 'Caillou', 'Ferraille', 'Souffle', 'Agrafe', 'Gouttière', 'Réverbère',
  'Lacet', 'Carbone', 'Mâchefer', 'Sulfure', 'Glaçon', 'Suie', 'Barbelé', 'Bémol',
  'Rivet', 'Chrome', 'Astic', 'Flaque', 'Charbon', 'Étincelle', 'Mortaise', 'Tungstène',
  'Chape', 'Clapet', 'Ressac', 'Sablier', 'Peltier', 'Goudron', 'Zinc', 'Bouchon',
  'Écrou', 'Molleton', 'Virgule', 'Trémolo', 'Mastic', 'Tourniquet', 'Pivot', 'Lanterne',
  'Antenne', 'Dédale', 'Opale', 'Litanie', 'Marteau', 'Galet', 'Fuseau', 'Crampon',
  'Soudure', 'Pendule', 'Pervenche', 'Pastille', 'Bougeoir', 'Sillon', 'Brouillard',
  'Résine', 'Croche', 'Enclume', 'Girouette', 'Plomb', 'Trèfle', 'Vigie', 'Bobine',
  'Bruine', 'Ambre', 'Patine', 'Stuc', 'Cuivre', 'Tarlatane', 'Loquet', 'Carrelet',
  'Sous-Titre', 'Décimale', 'Papier-Calque', 'Sans-Nom', 'Dernier-Métro', 'Point-Mort',
  'Blanc-Seing', 'Deux-Temps', 'Hors-Champ', 'Fin-de-Course', 'Mauvais-Œil'
];
const RND_QUARTIERS = [
  'le Combat Zone', 'Little China', 'Japantown', 'Charter Hill', 'North Oak', 'Heywood',
  'The Glen', 'Rancho Coronado', 'Old Downtown', 'Upper Marina', 'South Night City',
  'Del Coronado Bay', 'Pacifica', 'Watson', 'le quartier corporatiste', 'les docks',
  'la périphérie nord', 'un bloc-tour de Westbrook', 'une arcologie d’Arasaka',
  'la zone portuaire', 'Kabuki', 'Arroyo', 'Vista del Rey', 'Santo Domingo',
  'les friches industrielles de l’est', 'un camp nomade de la Route 5', 'Little Europe',
  'les sous-sols du Métro abandonné', 'une barge-logement de la baie', 'Corpo Plaza',
  'un village de containers sous l’autoroute', 'la zone franche de l’aéroport',
  'les tours Megabuilding H4', 'un quartier flottant de Del Coronado',
  'la ceinture d’entrepôts de Watson', 'Laguna Bend, avant la montée des eaux',
  'une ville-champignon du désert', 'Atlanta, puis Night City à douze ans',
  'une station orbitale basse', 'Marseille, avant la quarantaine', 'Osaka',
  'une colonie agricole du Midwest', 'Chicago sous couvre-feu', 'la zone rouge de Berlin',
  'un dortoir de filiale à Hong-Kong', 'les champs pétroliers du Texas'
];
const RND_YEUX = [
  'bruns', 'noirs', 'gris', 'verts', 'bleus', 'noisette', 'ambre (optiques)',
  'argentés (optiques)', 'dépareillés', 'violets (optiques)', 'dorés (optiques)',
  'sans iris visible', 'rouges au flash', 'un œil opaque', 'très clairs, presque blancs',
  'optiques à diaphragme visible', 'bleu délavé', 'noirs laqués (optiques)'
];
const RND_CHEVEUX = [
  'noirs', 'blond platine', 'rasés', 'rouges', 'bleu électrique', 'châtains', 'blancs',
  'tressés', 'verts', 'décolorés', 'crâne tatoué', 'rasés sur les côtés', 'gris acier',
  'dreadlocks', 'coupe militaire', 'longs et mal coupés', 'orange vif', 'bicolores',
  'noirs à reflets violets', 'crête haute', 'chignon serré', 'nattes courtes',
  'cheveux synthétiques', 'rasés sauf une mèche'
];
const RND_SIGNES = [
  'cicatrice à la mâchoire', 'tatouage de gang effacé au laser', 'prothèse visible à l’avant-bras',
  'brûlure chimique dans le cou', 'pupilles qui reflètent la lumière', 'accent d’Europe de l’Est',
  'dents en céramique noire', 'main gauche entièrement chromée', 'boiterie discrète',
  'code-barres corporatiste sur la nuque', 'voix cassée', 'trois anneaux d’interface derrière l’oreille',
  'ongles en acier', 'traces de vieilles perfusions', 'sourire refait de travers',
  'deux doigts manquants à la main droite', 'ligne de sutures le long du crâne',
  'tatouage de prison entre le pouce et l’index', 'implant qui siffle quand il est fatigué',
  'peau dermsynth qui change de teinte', 'marque de brûlure d’un canon surchauffé',
  'un œil qui ne bouge jamais tout à fait avec l’autre', 'bégaiement sous pression',
  'tic de la paupière gauche', 'cheveux brûlés d’un côté', 'parle en regardant ailleurs',
  'odeur d’antiseptique qui ne part pas', 'plaque corporatiste rivetée à la clavicule',
  'rire trop fort, trop vite', 'ne retire jamais ses gants', 'tatouage de date sur l’avant-bras',
  'nez cassé deux fois', 'marche toujours près des murs', 'ongle d’index remplacé par une lame',
  'ne s’assoit jamais dos à une porte', 'veines luminescentes au poignet',
  'mâchoire renforcée qui déforme le profil', 'bague trop grande d’un mort',
  'accent du Sud qu’il n’arrive pas à perdre', 'une main qui tremble au repos',
  'compte à voix basse quand il réfléchit', 'cicatrices de combats de cage sur les coudes',
  'porte toujours la même veste, trouée', 'tatouage religieux recouvert par un autre'
];
const RND_LANGUES = [
  'anglais, français', 'anglais, espagnol', 'anglais, japonais',
  'anglais, mandarin, argot des rues', 'français, russe', 'anglais, allemand, argot corpo',
  'anglais, portugais', 'anglais, arabe', 'anglais, coréen',
  'anglais, italien, langue des signes', 'anglais, polonais', 'anglais, vietnamien',
  'français, arabe, argot des rues', 'anglais, suédois', 'anglais, haoussa',
  'anglais, tagalog', 'espagnol, portugais, créole', 'anglais, hébreu, russe',
  'anglais, hindi', 'japonais, mandarin', 'anglais, turc', 'anglais, swahili',
  'français, wolof', 'anglais, grec, argot des docks', 'anglais, farsi',
  'anglais, néerlandais, allemand', 'anglais seulement, et mal'
];
const RND_STYLES = [
  'Gang de rue — cuir, chaînes, couleurs affichées', 'Corporatiste — costume sombre impeccable',
  'Néo-militariste — treillis, bottes, rangers', 'Bohème High-Tech — surplus et bricolage',
  'Nomade — poussière, cuir râpé, bijoux de famille', 'Fashion victime — vêtements hors de prix',
  'Générique — tout pour ne pas être remarqué', 'Chic urbain — coupes nettes, couleurs froides',
  'Rétro — vêtements du siècle dernier, entretenus',
  'Asia Pop — couleurs saturées, logos contrefaits', 'Gothique industriel — noir, métal, sangles',
  'Médical — blouse, gants, poches pleines', 'Sportif — technique, léger, lavable',
  'Militaire d’occasion — grades arrachés', 'Workwear — bleu de travail et outils à la ceinture',
  'Luxe discret — rien de voyant, tout coûte cher', 'Patchwork — récupéré, recousu, superposé',
  'Religieux détourné — soutane coupée, croix d’acier', 'Uniforme volé d’une société de sécurité',
  'Scène — tenue de concert portée en pleine rue', 'Blanc intégral, taché en fin de nuit',
  'Imperméable long par tous les temps', 'Costume trois pièces usé jusqu’à la corde',
  'Tout en cuir synthétique noir, été comme hiver'
];
const RND_TAILLES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'S (sur mesure)', 'M (sur mesure)',
  'L (coupe large)', 'M (coupe ajustée)', 'XL (épaules modifiées)', 'sur mesure, cher'];
const RND_REPUT = [
  'inconnu au bataillon', 'un nom qui circule dans deux ou trois bars', 'fiable, cher, discret',
  'quelqu’un qui a survécu à quelque chose', 'mauvaise réputation, bons résultats',
  'passe pour plus dangereux qu’il ne l’est', 'a rendu service à trop de gens',
  'grillé chez les corpos, apprécié dans la rue', 'personne ne sait pour qui il travaille vraiment',
  'une vieille affaire que tout le monde raconte de travers', 'trop vu, trop reconnu',
  'on le recommande à voix basse', 'réputé incapable de refuser un contrat',
  'un nom sur une liste chez la LEDiv', 'le genre qu’on appelle en dernier recours',
  'poli, ponctuel, et on ne sait rien d’autre', 'a changé de nom deux fois',
  'tout le monde croit le connaître', 'protégé par quelqu’un, personne ne sait qui',
  'laisse toujours un témoin', 'n’a jamais trahi, et ça se sait',
  'a trahi une fois, et ça se sait aussi', 'passe pour mort depuis deux ans',
  'une légende de quartier, taille réelle décevante'
];
const RND_PROFS = [
  'ripperdoc', 'barman', 'coursier', 'flic de la LEDiv', 'dealer', 'mécano', 'fixer',
  'infirmière de nuit', 'videur', 'journaliste', 'receleur', 'chauffeur', 'technicien réseau',
  'avocat commis d’office', 'prêteur sur gages', 'chef de gang', 'cadre corpo', 'tatoueur',
  'garagiste', 'passeur', 'concierge d’immeuble', 'informateur', 'armurier', 'croupier',
  'docker', 'serveuse de nuit', 'disquaire', 'cuisinier de rue', 'gardien de parking',
  'pilote d’AV', 'courtier en données', 'agent immobilier véreux', 'prêtre de quartier',
  'vétérinaire', 'photographe', 'traducteur', 'convoyeur de fonds', 'bookmaker',
  'chimiste clandestin', 'laveur de vitres de gratte-ciel', 'conducteur de métro',
  'brocanteur', 'maître-chien', 'standardiste de secours', 'prof de lycée',
  'ingénieur en disponibilité', 'danseuse de club', 'chauffeur de corbillard',
  'archiviste municipal', 'démonteur d’épaves', 'livreur de nuit', 'serrurier',
  'tenancier de salle de jeu', 'inspecteur des impôts', 'comptable de gang',
  'maquilleur de studio', 'éboueur', 'agent de sécurité d’arcologie'
];
const RND_LIENS = [
  'a grandi avec', 'lui doit la vie', 'ancien coéquipier', 'famille', 'ex', 'colocataire',
  'l’a sorti de garde à vue', 'partage un secret', 'même unité, autrefois',
  'créancier bienveillant', 'l’a recousu une fois', 'se sont rencontrés en cellule',
  'parrain de son gosse', 'a travaillé pour lui, puis contre lui', 'le loge quand ça tourne mal',
  'lui a appris le métier', 'était là la nuit en question', 'lui écrit encore',
  'client devenu ami', 'ne se voient qu’une fois par an, sans faute',
  'se sont sauvés mutuellement, à tour de rôle', 'frère ou sœur adoptive',
  'a payé sa première arme', 'ne lui a jamais rien demandé'
];
const RND_CONFLITS = [
  'contrat qui a mal tourné', 'dette impayée', 'témoignage', 'territoire', 'trahison',
  'un mort qu’on lui met sur le dos', 'une arme volée', 'jalousie professionnelle',
  'histoire de famille', 'un dossier qui aurait dû rester fermé', 'une femme, un homme, les deux',
  'un marché conclu derrière son dos', 'une opération qu’il a refusé de faire',
  'une dénonciation anonyme', 'un chargement perdu en mer', 'un brevet volé',
  'un cadavre jamais retrouvé', 'une promesse tenue à quelqu’un d’autre',
  'une humiliation en public', 'un partage de butin qui n’a jamais eu lieu',
  'un gosse pris entre deux feux', 'une erreur de ciblage'
];
const RND_VEUT = [
  'le récupérer vivant', 'récupérer son argent', 'le faire taire', 'l’humilier en public',
  'reprendre ce qui lui appartient', 'le voir tomber, sans se salir les mains',
  'une excuse pour frapper', 'qu’il quitte la ville', 'le faire travailler pour lui',
  'une confession enregistrée', 'qu’il souffre d’abord', 'le nom de celui qui l’a envoyé',
  'récupérer le corps', 'qu’il revienne, simplement', 'que ça s’arrête, quel qu’en soit le prix'
];
const RND_MOTIFS = [
  'rembourser ce qu’il doit avant la fin de l’année', 'retrouver quelqu’un qui a disparu',
  'monter assez haut pour ne plus jamais avoir peur', 'faire sortir un proche d’un contrat',
  'effacer un dossier qui existe encore quelque part', 'se payer l’implant qui change tout',
  'prouver qu’il valait mieux que ce qu’on a dit de lui', 'quitter Night City avec assez pour vivre',
  'venger une nuit dont il ne parle jamais', 'tenir en vie les quelques personnes qui restent',
  'racheter l’immeuble où il a grandi', 'faire tomber la filiale qui a licencié son père',
  'payer la cuve de régénération d’un ami', 'devenir assez connu pour être intouchable',
  'retrouver le nom sous lequel il est né', 'finir le travail que quelqu’un d’autre a commencé',
  'faire sortir sa sœur de l’arcologie', 'remonter jusqu’à celui qui a signé l’ordre',
  'se faire oublier, une bonne fois', 'rendre l’argent, à la personne près',
  'obtenir un passeport orbital', 'tenir encore un an sans retomber',
  'retrouver les enregistrements de sa première vie', 'protéger un gamin qui ne sait rien'
];
const RND_PEURS = [
  'de finir comme son prédécesseur', 'de perdre le peu d’humanité qui lui reste',
  'des espaces fermés depuis une intervention ratée', 'de devoir choisir entre deux fidélités',
  'de retourner en cellule', 'que l’on découvre son vrai nom', 'de ne plus rien ressentir',
  'des hôpitaux corpo', 'de manquer d’argent au mauvais moment',
  'de se réveiller sans se souvenir de la veille', 'd’être reconnu dans la rue',
  'de l’eau depuis la montée de la baie', 'des foules', 'du silence complet',
  'de décevoir la seule personne qui compte', 'de la braindance', 'de vieillir sans personne',
  'des chiens de garde cybernétiques', 'de perdre la main', 'd’être filmé',
  'que son implant le lâche en pleine action', 'de croiser quelqu’un qu’il croyait mort'
];
/* Icône du netrunner, pour la feuille de complément */
const RND_ICO_QUAL = ['grossière', 'correcte', 'soignée', 'remarquable', 'signature reconnaissable',
  'anonyme par choix', 'achetée toute faite', 'écrite à la main, ligne par ligne'];
const RND_ICONES = [
  'Une silhouette en fil de fer, sans visage, qui laisse une traînée de chiffres.',
  'Un corbeau de métal noir dont les plumes sont des fragments de code.',
  'Un homme en costume dont la tête est un écran de neige.',
  'Une méduse translucide qui pulse au rythme de la connexion.',
  'Un enfant en uniforme d’écolier, trop calme, qui regarde toujours vers le haut.',
  'Une statue de marbre fendue dont les fissures brillent en bleu.',
  'Un essaim de papillons blancs qui se reforme à chaque déplacement.',
  'Une combinaison de plongée vide, debout, qui marche toute seule.',
  'Un renard de verre, visible seulement par ses reflets.',
  'Un mannequin de vitrine au sourire peint, articulé comme un pantin.',
  'Une colonne de fumée qui prend brièvement forme humaine.',
  'Un chevalier d’échecs grandeur nature, en céramique ébréchée.',
  'Un néon publicitaire décroché, qui grésille en se déplaçant.',
  'Une main gantée, seule, grande comme un homme.',
  'Un squelette de métal recouvert d’affiches arrachées.',
  'Un moine encapuchonné dont la robe est un ciel de nuit.',
  'Une cabine téléphonique ambulante, porte entrouverte.',
  'Un reflet : la copie exacte de la personne qui regarde.',
  'Un chien errant en fourrure de câbles, qui précède toujours son maître.',
  'Une marée de sable noir qui se soulève en silhouette.',
  'Un vieux téléviseur sur deux pattes d’oiseau.',
  'Une poupée de porcelaine réparée à l’or, au regard fixe.',
  'Un essaim de lucioles rouges enfermé dans une forme humaine.',
  'Rien du tout : un trou dans l’image, de la taille d’un homme.'
];
/* Domaines d'expertise et armes d'escrime, pour les spécialisations */
const RND_EXPERTS = [
  'armement militaire', 'histoire des corporations', 'médecine légale', 'cyberware d’occasion',
  'contrefaçon d’art', 'routes du désert', 'réseaux de distribution', 'droit corporatiste',
  'braindance', 'musique du XXᵉ siècle', 'architecture des arcologies', 'poisons',
  'serrurerie ancienne', 'mécanique des AV', 'faune mutée', 'protocoles de sécurité bancaire',
  'gangs de Night City', 'orbitales et colonies', 'toxicologie', 'marchés noirs d’organes',
  'traçage de communications', 'explosifs industriels', 'cultes urbains', 'vins et alcools',
  'généalogie corporatiste', 'épaves et récupération', 'drones de surveillance'
];
const RND_ESCRIME = ['épée longue', 'katana', 'sabre', 'rapière', 'épée courte monofilament',
  'machette', 'bâton', 'couteau de combat', 'dague lestée', 'lame de cyberbras'];
const RND_LANGUE_SEULE = ['japonais', 'mandarin', 'espagnol', 'russe', 'allemand', 'français',
  'arabe', 'coréen', 'portugais', 'italien', 'polonais', 'vietnamien', 'swahili', 'hindi',
  'turc', 'farsi', 'hébreu', 'tagalog', 'grec', 'néerlandais', 'wolof', 'haoussa',
  'argot des rues', 'argot corpo', 'langue des signes', 'créole', 'suédois'];

/* Familles de cybernétique privilégiées par profil */
const RND_CYB = {
  solo: ['Neuromatériel', 'Cyberoptique', 'Implants cybernétiques', 'Biomatériel', 'Cybermembres', 'Cyberarmes'],
  netrunner: ['Neuromatériel', 'Cyberoptique', 'Implants cybernétiques', 'Senseurs'],
  techie: ['Cybermembres', 'Cyberoptique', 'Implants cybernétiques', 'Neuromatériel', 'Senseurs'],
  medtech: ['Biomatériel', 'Cyberoptique', 'Senseurs', 'Implants cybernétiques', 'Transplants'],
  media: ['Cyberoptique', 'Cyberaudio', 'Senseurs', 'Implants cybernétiques'],
  rockerboy: ['Accessoires de mode', 'Cyberaudio', 'Biomatériel', 'Implants cybernétiques'],
  fixer: ['Cyberaudio', 'Neuromatériel', 'Cyberoptique', 'Implants cybernétiques', 'Accessoires de mode'],
  lediv: ['Cyberoptique', 'Neuromatériel', 'Implants cybernétiques', 'Biomatériel', 'Senseurs'],
  corpo: ['Neuromatériel', 'Cyberoptique', 'Biomatériel', 'Accessoires de mode', 'Transplants'],
  nomade: ['Biomatériel', 'Cyberoptique', 'Implants cybernétiques', 'Cybermembres', 'Senseurs']
};

/* Ce que chaque profil se fait poser en premier, dans l'ordre : ce sont les pièces
   que le livre décrit comme le cœur de métier. Le tirage les suit avant de piocher
   dans les familles ci-dessus, pour qu'un personnage ait d'abord ce qui lui sert. */
const RND_WISH = {
  solo: ['CYBEROPTIQUE (UN OEIL)', 'Booster Kerenzikov I', 'Reflexes Implantés',
    'Renforcement Osseux Alpha', 'Muscles Gréffés I', 'Anti Douleur', 'Booster Kerenzikov II',
    'Treillissage des Muscles et des Os I', 'Booster d’Adrénaline', 'Cyberaudio',
    'Remplacement Osseux', 'Eventreurs (Rippers)', 'Cyberbras', 'Booster Sandevistan',
    'Cablage Neuromoteur Intégral I', 'Muscles Gréffés II', 'Pompes Artérielles',
    'Substitut Musculaire I', 'Processeur d’Ambidextrie I', 'Booster Kerenzikov III'],
  netrunner: ['Connexion CyberConsoles', 'Interface neurale directe', 'Neuromat (processeur)',
    'Support de Puces I', 'Mémoire Interne (Wetdrive)', 'Afficheur Neural',
    'CYBEROPTIQUE (UN OEIL)', 'Accélérateur Neural', 'Connexion WetDrive',
    'Cellulaire Implanté', 'Support de Puces II', 'Afficheur Rétinien',
    'Ordicorps Zetatech', 'Moniteur E Cyber-Sniffer', 'Uni-Link', 'Anti Douleur',
    'Liaison Satellite', 'LockDown'],
  techie: ['Cybermain indépendante', 'CYBEROPTIQUE (UN OEIL)', 'Moniteur E Cyber-Sniffer',
    'Neuromat (processeur)', 'Support de Puces I', 'Afficheur Rétinien',
    'Cyberbras capacitant', 'Connexion Véhicule', 'Analyseur Chimique', 'Cyberaudio',
    'Fleshmount', 'Détecteur de Radiation', 'Cybersenseur Normal', 'Cyberbras',
    'Gyrostabilisateur', 'Processeur d’Ambidextrie I'],
  medtech: ['CYBEROPTIQUE (UN OEIL)', 'Analyseur de Drogues', 'Analyseur Chimique',
    'Life Scan Monitor', 'Auto-Injecteur', 'Anticorps Améliorés', 'Cybersenseur Normal',
    'Support de Puces I', 'Néo-Poumons', 'Foie Amélioré', 'Anti-Epidémie',
    'Cyberaudio', 'Afficheur Rétinien', 'Reins Améliorés', 'Nanochirurgiens',
    'Cœur Auxiliaire', 'Unité de survie Cérébrale'],
  media: ['Magnétoscope Audio/Vidéo', 'CYBEROPTIQUE (UN OEIL)', 'Cyberaudio',
    'Commo Implanté', 'Magnétophone Digital', 'Oreille Omnidirectionnel',
    'Cellulaire Implanté', 'Afficheur Rétinien', 'Masquage Vocal', 'Timesquare Rétinien',
    'Oreille Externe', 'Implant «Sectrum»', 'Liaison Satellite', 'Empreintes Variables'],
  rockerboy: ['Sonorisation', 'Audiovox', 'Cyberaudio', 'New Throat', 'Mood skin',
    'Tatouage lumineux', 'DermSynth Luminescente', 'Phéromones Désir', 'Nano-cosmétiques',
    'DermTeinte Variable', 'Ongles Show-Off', 'CYBEROPTIQUE (UN OEIL)',
    'Techchev Fibres optiques avec éclairage', 'Transparent Skin', 'Beauté Accrue'],
  fixer: ['Cellulaire Implanté', 'Commo Implanté', 'CYBEROPTIQUE (UN OEIL)',
    'Masquage Vocal', 'Poche Sous-Dermique Petite', 'Empreintes Variables', 'Cyberaudio',
    'Magnétophone Digital', 'Phéromones Crédulité', 'Poche Sous-Dermique Kangourou',
    'Afficheur Rétinien', 'Neuromat (processeur)', 'Timesquare Rétinien', 'Audiovox'],
  lediv: ['CYBEROPTIQUE (UN OEIL)', 'Commo Implanté', 'Booster Kerenzikov I',
    'Reflexes Implantés', 'Cyberaudio', 'Détecteur de Mouvement (senseur)',
    'Sécurity Scanner (Base)', 'Anti Douleur', 'Magnétoscope Audio/Vidéo',
    'Renforcement Osseux Alpha', 'Afficheur Rétinien', 'Booster d’Adrénaline',
    'Cam-O-Skin', 'Muscles Gréffés I', 'Booster Kerenzikov II'],
  corpo: ['Commo Implanté', 'CYBEROPTIQUE (UN OEIL)', 'Cellulaire Implanté',
    'Neuromat (processeur)', 'Afficheur Rétinien', 'Nano-cosmétiques', 'Masquage Vocal',
    'Beauté Accrue', 'Timesquare Rétinien', 'Cyberaudio', 'Phéromones Crédulité',
    'Liaison Satellite', 'Cœur Amélioré Alpha', 'Résistance aux UV', 'Support de Puces I'],
  nomade: ['Connexion Véhicule', 'CYBEROPTIQUE (UN OEIL)', 'GPS', 'Filtres Nasaux',
    'Biocompas', 'Reflexes Implantés', 'Cyberaudio', 'Récupération d’eau',
    'Filtre Trachéal', 'Renforcement Osseux Alpha', 'Estomac Secondaire',
    'Remplacement Osseux', 'Détecteur de Radiation', 'Muscles Gréffés I',
    'Treillissage des Muscles et des Os I', 'Capteurs d’Azote']
};

/* Les options que chaque profil fait monter sur ses pièces : une optique de
   solo reçoit un réticule, pas un appareil photo. */
const RND_WISH_OPT = {
  solo: ['Réticule', 'Infrarouge', 'Amplificateur de Lumière', 'Anti-Eblouissement',
    'Thermographe', 'Blindage (cyberoptique)', 'Téléoptique', 'Vision Périph. Améliorée',
    'Armure', 'Structure renforcée', 'Myomère épaissi', 'Holster de bras (Quickdraw)',
    'Réseau de visée cybernétique D/Tek', 'Lame rétractable', 'Ecoute Amplifiée',
    'Bègue de Visée', 'Ambidextrie', 'Poussée d’Adrénaline et d’Endorphine'],
  netrunner: ['Prise d’interface (cyberoptique)', 'Liaison Numérique', 'Afficheur Time Square',
    'Imageur Vidéo', 'Micro-Optique', 'Cybermodem', 'Liaison Wifi', 'Liaison Cybercom',
    'Implant Téléphonique', 'Prise d’interface (doigt)', 'Crypto Puces', 'Programmables',
    'Photomémorielle', 'Option Assimil', 'Compartiment de stockage'],
  techie: ['Micro-Optique', 'Affineur d’image', 'Téléoptique', 'Main outils', 'Techscanner',
    'Espace de rangement', 'Torche Cutter', 'Ciseaux/pince coupante', 'Mini-torche',
    'Prise d’interface (doigt)', 'Smartplate', 'Boîte à gants', 'Reconnaissance Visuelle Tech',
    'Monture à changement rapide', 'Pointeur laser'],
  medtech: ['Micro-Optique', 'Affineur d’image', 'Main médicale', 'Air hypo',
    'Ciseaux/pince coupante', 'Compartiment de stockage', 'Thermographe', 'Vidcam',
    'Liaison Micro-Enregistreur', 'Coprocesseur Visuel', 'Anti-Stress'],
  media: ['Appareil Photo 24 Mega Pixels', 'Caméra Emettrice', 'Imageur Vidéo',
    'Optique Microvidéo', 'Téléoptique', 'Liaison Micro-Enregistreur', 'Liaison Magnéto Digital',
    'Ecoute Amplifiée', 'Détecteurs de Micros', 'Mini cam', 'Vidcam',
    'Scanner Radio Large Bande', 'Microphone parabolique'],
  rockerboy: ['Changement de Couleur', 'Projecteur Rétinien', 'Verbal Eyes', 'Editeur de Son',
    'Bande Passante Elargie', 'Wearman', 'Ecran LCD', 'Audiovox Imitateur',
    'New Throat – Volume', 'New Throat – Perroquet', 'Reconnaissance Auditive Rocker'],
  fixer: ['Liaison Cybercom', 'Implant Téléphonique', 'Brouilleur Anti-Ecoute',
    'Détecteurs de Micros', 'Pisteur', 'Compas Cyberoptique', 'Micro-Optique',
    'Holster caché', 'Compartiment de stockage', 'Reconnaissance Auditive Corporate',
    'Variateur de Fréquence', 'Digi-ton ID'],
  lediv: ['Réticule', 'Amplificateur de Lumière', 'Infrarouge', 'Thermographe',
    'Scanner Radio Large Bande', 'Liaison Cybercom', 'Reconnaissance Visuelle Police',
    'Caméra Emettrice', 'Pisteur', 'Prise Taser', 'Vision Périph. Améliorée', 'Wanted'],
  corpo: ['Afficheur Time Square', 'Liaison Numérique', 'Implant Téléphonique',
    'Liaison Cybercom', 'Changement de Couleur', 'Anti-Eblouissement',
    'Reconnaissance Auditive Corporate', 'Voyage d’Affaires', 'Stylo plume',
    'Agent Spécial', 'Anti-Stress'],
  nomade: ['Compas Cyberoptique', 'Amplificateur de Lumière', 'Anti-Eblouissement',
    'Pressurisation (cyberoptique)', 'Etanchéité', 'Structure renforcée', 'Main outils',
    'Mini-torche', 'Orientation / Navigation', 'Détecteur de Radar', 'Fusée de détresse',
    'Mains/pieds magnétiques']
};
/* Gadgets que le tirage ne pose jamais tout seul */
const RND_OPT_HORS = ['Bombe', 'Grenade autopropulsée', 'Briquet', 'Parapluie', 'Stylo bille',
  'Catalepsie', 'Fish’n Chips', 'Casanova', 'Personnalité Poser', 'Pied tentacule',
  'One-shot spécial', 'Inductrice de Sommeil «SomaMat»'];

/* Ce qu'un tirage ne propose jamais de lui-même : ce sont des choix de joueur,
   pas du matériel de métier. */
const RND_CYB_HORS = ['Chirurgie sexuelle', 'Déclencheurs'];
/* Pièces exotiques : réservées aux profils qui les assument, et rarement */
const RND_CYB_EXOT = ['Cyber-queue', 'Cyber-tentacule', 'Queue de Combat', 'Queue d’équilibrage',
  'CyberBar', 'Branchies (implant)', 'Néo-Appendice', 'Crocs (Vampire)', 'Canines améliorées',
  'Cobra Cracheur', 'Cobra Cracheur Rétractable', 'Cybercobra', 'Castration physique',
  'Castration neurale', 'Stérilisation', 'Neutralisation', 'Implant Contraceptif',
  'Cyber-Pillow', 'Safe Love', 'Mr Studd / Midnight Lady'];

/* Grades de qualité du livre : prix relatif et fréquence dans la rue */
const RND_QUALITE = [
  { g: 'E', mult: 0.7, poids: 24 }, { g: 'D', mult: 1, poids: 46 },
  { g: 'C', mult: 3, poids: 20 }, { g: 'B', mult: 7, poids: 8 },
  { g: 'A', mult: 10, poids: 2 }
];

/* Familles d'armes privilégiées par profil */
const RND_ARM = {
  solo: ["Fusils d'assaut (Armée)", 'Pistolets mitrailleurs lourds', 'Fusils à pompe', 'Pistolets automatiques lourds'],
  lediv: ['Pistolets automatiques lourds', 'Fusils à pompe', "Fusils d'assaut (Armée)"],
  nomade: ['Fusils de précision', 'Fusils à pompe', 'Pistolets automatiques lourds', 'Armes blanches'],
  techie: ['Pistolets automatiques légers', 'Armes blanches', 'Tasers'],
  netrunner: ['Pistolets automatiques légers', 'Tasers'],
  medtech: ['Pistolets automatiques légers', 'Tasers'],
  media: ['Pistolets automatiques légers', 'Tasers'],
  rockerboy: ['Pistolets automatiques légers', 'Armes blanches'],
  fixer: ['Pistolets automatiques légers', 'Pistolets automatiques lourds'],
  corpo: ['Pistolets automatiques légers', 'Tasers']
};
/* Catégories d'équipement privilégiées par profil */
const RND_EQ = {
  solo: ['Divers', 'Médical', 'Communication', 'Vêtements spéciaux et sacs'],
  netrunner: ['Électronique personnelle', 'Communication', 'Surveillance', 'Outils'],
  techie: ['Outils', 'Électronique personnelle', 'Divers', 'Transport'],
  medtech: ['Médical', 'Outils', 'Communication', 'Divers'],
  media: ['Optique', 'Surveillance', 'Communication', 'Électronique personnelle'],
  rockerboy: ['Divers', 'Vêtements spéciaux et sacs', 'Communication', 'Logement'],
  fixer: ['Communication', 'Logement', 'Surveillance', 'Divers'],
  lediv: ['Communication', 'Surveillance', 'Médical', 'Transport'],
  corpo: ['Logement', 'Communication', 'Électronique personnelle', 'Optique'],
  nomade: ['Transport', 'Outils', 'Divers', 'Médical']
};

/* ---------- Petits outils ---------- */
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuf = a => { const c = a.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
const pickN = (a, n) => shuf(a).slice(0, n);
const chance = p => Math.random() < p;

/** Âge tiré avec un poids réaliste : la plupart des personnages sont jeunes */
function rndAge() {
  const r = Math.random();
  if (r < 0.58) return ri(17, 27);
  if (r < 0.85) return ri(28, 36);
  return ri(37, 52);
}

/** Caractéristiques : le profil de l'archétype, bousculé de ±2 au maximum */
function rndCaracs(base, sacrifice) {
  const c = {}; RULES.STATS.forEach(s => c[s] = base[s]);
  for (let i = 0; i < 14; i++) {
    const a = pick(RULES.STATS), b = pick(RULES.STATS);
    if (a === b) continue;
    if (c[a] - 1 < Math.max(RULES.STAT_MIN, base[a] - 2)) continue;
    if (c[b] + 1 > Math.min(RULES.STAT_MAX, base[b] + 2)) continue;
    c[a]--; c[b]++;
  }
  let n = sacrifice, garde = 300;
  while (n > 0 && garde--) {
    const s = pick(RULES.STATS);
    if (c[s] > RULES.STAT_MIN) { c[s]--; n--; }
  }
  return c;
}

/* Vivier des compétences « de couleur » : ce qui s'attrape dans la rue,
   plus ce que portent les caractéristiques fortes du personnage. Un solo
   n'apprend pas la botanique parce que le tirage est tombé dessus. */
const RND_RUE = ['CONNAISSANCE DE LA RUE', 'PERCEPTION', 'ESQUIVE', 'ATHLETISME',
  'CONDUIRE AUTOMOBILE', 'CONDUIRE MOTO', 'DISCRETION', 'SE CACHER / SEMER',
  'BARATIN & PERSUASION', 'ENDURANCE', 'PISTOLET', 'BAGARRE', 'MÊLÉE', 'ESCALADE',
  'NATATION', 'JEU', 'SEDUCTION', 'INTIMIDATION', 'CROCHETER', 'LANGUES ETRANGÈRES',
  'HABILLEMENT ET STYLES', 'LOOK', 'MUSIQUE', 'DANSE', 'CONTREFACONS', 'PICKPOCKET',
  'SUIVRE / PISTER', 'SURVIE', 'PERCEPTION HUMAINE', 'ETIQUETTE', 'INTERFACE',
  'MEDTECH', 'FORCE', 'LANCER', 'PERFORMANCE', 'ELOQUENCE', 'CORRUPTION', 'COMÉDIE',
  'ARTS MARTIAUX', 'DEGUISEMENT', 'ELECTRONIQUE', 'EXPERT'];
/* Savoirs de salle de cours : réservés aux têtes bien faites */
const RND_ACADEM = ['ANTHROPOLOGIE', 'BIBLIOTHEQUE', 'BIOLOGIE', 'BOTANIQUE', 'CHIMIE',
  'GEOLOGIE', 'HISTOIRE', 'MATHEMATIQUES', 'PHYSIQUE', 'ZOOLOGIE', 'ENSEIGNEMENT',
  'GESTION', 'INVESTISSEMENT', 'EDUCATION', 'DIAGNOSTIC', 'CONNAISSANCE DES SYSTÈMES',
  'LANGAGE INFORMATIQUE', 'PROGRAMMATION'];

/** Les compétences que ce personnage-là pourrait plausiblement avoir ramassées */
function vivierCouleur(ch, deja) {
  const forts = RULES.STATS.slice()
    .sort((a, b) => (ch.caracs[b] || 0) - (ch.caracs[a] || 0)).slice(0, 3);
  const tete = (ch.caracs.INT || 0) >= 7;
  return (DB.skills || []).filter(s => {
    const n = noAcc(s.nom);
    if (n === 'adrenaline' || deja.has(n)) return false;
    if (RND_ACADEM.includes(s.nom)) return tete && chance(0.45);
    if (RND_RUE.includes(s.nom)) return true;
    return s.carac && forts.includes(s.carac) && chance(0.6);
  }).map(s => s.nom);
}

/** Les spécialisations des compétences à pointillés, sur la feuille et dans la fiche */
function rndSpecs(ch) {
  const sp = {};
  const t = n => (ch.competences || []).find(x => noAcc(x.nom) === noAcc(n));
  const pose = (comp, cle, val) => { if (comp && val) { comp.spec = val; sp[cle] = val; } };
  const styles = (DB.martial_arts && DB.martial_arts.styles) || [];
  pose(t('ARTS MARTIAUX'), 'Arts Martiaux', styles.length ? pick(styles).nom : null);
  pose(t('ESCRIME'), 'Escrime', pick(RND_ESCRIME));
  pose(t('EXPERT'), 'Expert', pick(RND_EXPERTS));
  pose(t('LANGUES ETRANGÈRES'), 'Langue 1', pick(RND_LANGUE_SEULE));
  return sp;
}

/** Compétences : le cœur de métier de l'archétype, puis quelques compétences de couleur */
function rndSkills(ch, arch, spec) {
  const budget = RULES.skillPoints(ch);
  const cap = RULES.ageRow(ch.age).max;
  const coeur = Math.round(budget * (0.80 + Math.random() * 0.14));
  const alloc = allocSkills(shapeTargets(arch.skills, spec), coeur, cap);
  const list = alloc.skills.map(s => ({ nom: s.nom, niv: s.niv, spec: '' }));
  let reste = budget - (coeur - alloc.reste);

  const deja = new Set(list.map(x => noAcc(x.nom)));
  const nb = 2 + (ch.age >= 30 ? 1 : 0) + (ch.age >= 42 ? 1 : 0)
    + (spec === 'poly' ? 2 : 0) + ri(0, 1);
  const couleur = pickN(vivierCouleur(ch, deja), nb);
  couleur.forEach(nom => {
    if (reste <= 0) return;
    const co = RULES.skillCoeff(nom);
    const vise = chance(0.55) ? 1 : (chance(0.7) ? 2 : 3);
    const niv = Math.min(vise, cap, Math.floor(reste / co));
    if (niv < 1) return;
    list.push({ nom, niv, spec: '' });
    reste -= niv * co;
  });
  /* les points qui traînent encore montent le cœur de métier */
  let garde = 60;
  while (reste > 0 && garde--) {
    const s = pick(list);
    const co = RULES.skillCoeff(s.nom);
    const lim = noAcc(s.nom) === 'adrenaline' ? 2 : cap;
    if (s.niv < lim && reste >= co) { s.niv++; reste -= co; }
  }
  ch.competences = list.sort((a, b) => b.niv - a.niv || a.nom.localeCompare(b.nom, 'fr'));
  ch.specs = rndSpecs(ch);
}

/** Avantages et défauts, dans les limites du livre (3 défauts, 15 points) */
function rndTraits(ch, arch) {
  const trouve = (src, n) => src.find(x => noAcc(x.nom) === noAcc(n));
  const traits = [];
  const nomPris = n => traits.some(t => noAcc(t.nom) === noAcc(n));

  const cible = ri(1, 3);
  let gagnes = 0;
  shuf(arch.df).concat(shuf(DB.defects.map(x => x.nom))).forEach(nom => {
    if (traits.filter(t => t.type === 'defaut').length >= cible) return;
    const def = trouve(DB.defects, nom);
    if (!def || nomPris(nom)) return;
    const couts = (def.couts || []).filter(c => c < 0);
    if (!couts.length) return;
    const c = pick(couts);
    if (gagnes + Math.abs(c) > RULES.DEF_MAX_POINTS) return;
    gagnes += Math.abs(c);
    traits.push({ nom: def.nom, type: 'defaut', cout: c, table: def.table || null });
  });

  let pa = RULES.PA_START + gagnes;
  shuf(arch.av).concat(shuf(DB.advantages.map(x => x.nom))).forEach(nom => {
    if (pa <= 0 || traits.filter(t => t.type !== 'defaut').length >= 6) return;
    const def = trouve(DB.advantages, nom);
    if (!def || nomPris(nom)) return;
    const couts = (def.couts || []).filter(c => c > 0 && c <= pa);
    if (!couts.length) return;
    const c = pick(couts);
    pa -= c;
    traits.push({ nom: def.nom, type: 'avantage', cout: c, table: def.table || null });
  });
  /* un effet court dans la colonne « Effet » de la feuille */
  traits.forEach(t => {
    const def = trouve(t.type === 'defaut' ? DB.defects : DB.advantages, t.nom);
    if (!def) return;
    const l = String(def.desc || '').replace(/\s+/g, ' ').split(/[.;:]/)[0].trim();
    if (l) t.note = l.length > 52 ? l.slice(0, 50) + '…' : l;
  });
  ch.traits = traits;
}

/* ---------- Achats ---------- */
const prixOk = x => x && x.prix !== null && x.prix !== undefined && x.prix > 0;

function rndAchats(ch, arch, niveauCyber) {
  const argent = RULES.money(ch);
  const sp = arch.split;
  const reste = () => argent - RULES.spent(ch);
  ch.inventaire = []; ch.cyber = [];

  /* Le réglage « cybernétique » pèse sur le partage du budget de départ :
     au niveau le plus haut, l'essentiel de l'argent part dans la chair, et
     c'est l'armure et les armes qui trinquent. */
  const n = clamp(niveauCyber, 0, 3);
  const partCyber = Math.min(82, sp.cyber * [0.4, 0.9, 1.45, 2.1][n]);
  const autres = Math.max(1, 100 - sp.cyber);
  const ech = Math.max(0.15, (100 - partCyber) / autres);
  const bud = {
    cyber: argent * partCyber / 100,
    armure: argent * sp.armure * ech / 100,
    armes: argent * sp.armes * ech / 100,
    divers: argent * sp.divers * ech / 100
  };

  /* Un netrunner paie sa console avant sa chair : on lui réserve sa part. */
  const inter = (ch.competences || []).find(x => noAcc(x.nom) === 'interface');
  const gros = inter && inter.niv >= 5;
  const budNet = !inter || inter.niv < 3 ? 0
    : Math.min(argent * 0.55, bud.divers * 0.9
      + argent * (gros ? 0.34 : 0.16));
  bud.cyber = Math.max(argent * 0.08, bud.cyber - budNet * 0.6);
  bud.divers = Math.max(0, bud.divers - budNet * 0.4);

  /* ---------- Matériel du Net, pour qui sait s'en servir ---------- */
  if (inter && inter.niv >= 3 && DB.net_hardware && DB.net_programs) {
    const consoles = DB.net_hardware.consoles.filter(c => c.prix && c.prix <= budNet * 0.75);
    if (consoles.length) {
      const c = pick(consoles.sort((a, b) => b.prix - a.prix).slice(0, 3));
      ch.inventaire.push({
        type: 'console', nom: c.nom, prix: c.prix, qte: 1, vitesse: c.vitesse,
        memoire: c.memoire, mur: c.mur, ports: c.ports,
        port_connexion: c.port_connexion, port_sortie: c.port_sortie, detail: c.detail
      });
      /* options branchées sur les ports de la console */
      const cap = Number(c.port_sortie || c.port_connexion || 0) || 0;
      let pris = 0, g = 14, no = ri(1, 4);
      while (no > 0 && g-- > 0 && cap > 0) {
        const place = cap - pris;
        const l = (DB.net_hardware.options || []).filter(o => prixOk(o)
          && (Number(o.port) || 0) <= place && o.prix <= reste() * 0.4
          && !ch.inventaire.some(x => x.type === 'option_net' && x.nom === o.nom));
        if (!l.length) break;
        const o = pick(l);
        pris += Number(o.port) || 0;
        ch.inventaire.push({
          type: 'option_net', nom: o.nom, prix: o.prix, qte: 1,
          categorie: o.type, port: o.port, notes: o.detail
        });
        no--;
      }
      /* des programmes, dans la limite de la mémoire de la console */
      let um = Number(c.memoire) || 10, g2 = 40;
      const utiles = ['Intrusion', 'Décryptage', 'Détection', 'Furtivité', 'Protection',
        'Anti-programme', 'Anti-système', 'Utilitaire'];
      while (g2-- > 0) {
        const l = DB.net_programs.filter(x => x.prix && x.um && x.um <= um
          && x.prix <= reste() * 0.5 && utiles.includes(x.classe)
          && !ch.inventaire.some(y => y.type === 'programme' && y.nom === x.nom));
        if (!l.length) break;
        const x = pick(l);
        ch.inventaire.push({
          type: 'programme', nom: x.nom, prix: x.prix, qte: 1, classe: x.classe,
          force: x.force, um: x.um, fonction: x.fonction, desc: x.desc
        });
        um -= x.um;
        if (um <= 0) break;
      }
    }
  }


  /* ---------- Cybernétique ---------- */
  const EMP = ch.caracs.EMP;
  const humMax = Math.max(0, (EMP - 2)) * 10 + 9;
  const facteur = [0.3, 0.55, 0.8, 1][n];
  const humCible = humMax * facteur;
  const fams = RND_CYB[arch.id] || ['Cyberoptique'];
  const bases = DB.cyberware.filter(c => c.role !== 'option' && prixOk(c)
    && !RND_CYB_HORS.includes(c.categorie) && !RND_CYB_EXOT.includes(c.nom));
  const possede = x => RULES.cyberFlat(ch).some(y => noAcc(y.nom) === noAcc(x));
  const maxPieces = [ri(1, 2), ri(2, 4), ri(4, 7), ri(6, 11)][n];
  let depCyber = 0;
  const margeCyber = () => Math.min(bud.cyber - depCyber, reste());

  /* Grade de la pièce, d'après la table de qualité du livre : le prix suit. */
  const qualite = (prix, marge) => {
    if (prix * 3 <= marge * 0.55 && chance(0.16)) return { g: 'C', prix: Math.round(prix * 3) };
    if (chance(0.22)) return { g: 'E', prix: Math.round(prix * 0.7) };
    return { g: 'D', prix };
  };

  const poseOptions = rig => {
    const max = RULES.slotsMax(rig);
    if (!max || !(rig.accepte || []).length) return;
    let k = ri(0, Math.min(3, max)), g = 12;
    while (k > 0 && g-- > 0) {
      const libre = RULES.slotsLeft(rig);
      const marge = margeCyber();
      if (marge <= 0) break;
      const opts = DB.cyberware.filter(o => o.role === 'option' && prixOk(o)
        && (rig.accepte || []).includes(o.hote)
        && !RND_CYB_EXOT.includes(o.nom) && !RND_OPT_HORS.includes(o.nom)
        && !(rig.options || []).some(x => noAcc(x.nom) === noAcc(o.nom))
        && ((o.cout_slot === null || o.cout_slot === undefined) ? 1 : Number(o.cout_slot)) <= libre
        && o.prix <= marge
        && RULES.humanityLost(ch) + (Number(o.humanite_moy) || 0) <= humCible);
      if (!opts.length) break;
      const vus = RND_WISH_OPT[arch.id] || [];
      const util = opts.filter(o => vus.includes(o.nom));
      const o = pick(util.length && chance(0.85) ? util : opts);
      depCyber += o.prix;
      rig.options.push({
        nom: o.nom, prix: o.prix || 0, humanite: o.humanite, humanite_moy: o.humanite_moy,
        cout_slot: (o.cout_slot === null || o.cout_slot === undefined) ? 1 : Number(o.cout_slot),
        hote: o.hote, effets: o.effets
      });
      k--;
    }
  };

  const poser = c => {
    const marge = margeCyber();
    const q = qualite(c.prix, marge);
    if (q.prix > marge) return false;
    if (RULES.humanityLost(ch) + (Number(c.humanite_moy) || 0) > humCible) return false;
    if (c.requiert && !possede(c.requiert)) return false;
    depCyber += q.prix;
    const rig = {
      type: 'cyber', nom: c.nom, prix: q.prix, qte: 1, humanite: c.humanite,
      humanite_moy: c.humanite_moy, categorie: c.categorie, effets: c.effets,
      qualite: q.g, slots: c.slots === undefined ? null : c.slots,
      accepte: c.accepte || [], options: []
    };
    ch.cyber.push(rig);
    poseOptions(rig);
    return true;
  };

  const plein = () => ch.cyber.length >= maxPieces
    || RULES.humanityLost(ch) >= humCible || margeCyber() <= 0;

  /* 1. ce que le métier impose, dans l'ordre */
  const nomCyb = {};
  bases.forEach(c => { nomCyb[noAcc(c.nom)] = c; });
  (RND_WISH[arch.id] || []).forEach(nom => {
    if (plein()) return;
    const c = nomCyb[noAcc(nom)];
    if (!c || possede(c.nom)) return;
    if (chance(0.88)) poser(c);
  });
  /* 2. puis on complète dans les familles du profil */
  let garde = 60;
  while (garde-- > 0 && !plein()) {
    const hum = RULES.humanityLost(ch);
    const plafond = margeCyber();
    const dispo = bases.filter(c => !possede(c.nom) && c.prix <= plafond
      && hum + (Number(c.humanite_moy) || 0) <= humCible
      && (!c.requiert || possede(c.requiert)));
    if (!dispo.length) break;
    const prefere = dispo.filter(c => fams.includes(c.categorie));
    const l = prefere.length && chance(0.9) ? prefere : dispo;
    if (!poser(pick(l))) break;
  }

  /* ---------- Armure ---------- */
  const budArm = Math.min(bud.armure * (0.7 + Math.random() * 0.9), reste());
  const lourd = ['solo', 'lediv', 'nomade'].includes(arch.id);
  const armures = DB.armor.armures.filter(a => prixOk(a) && a.prix <= budArm
    && (lourd || a.categorie !== 'Lourde'));
  if (armures.length) {
    const a = pick(armures.sort((x, y) => y.prix - x.prix).slice(0, 4));
    ch.inventaire.push({
      type: 'armure', nom: a.nom, prix: a.prix, qte: 1, sp: a.sp, zones: a.zones,
      humanite: a.humanite, humanite_moy: null
    });
  }

  /* ---------- Armes ---------- */
  const budArmes = bud.armes * (0.8 + Math.random() * 0.8);
  const cats = RND_ARM[arch.id] || ['Pistolets automatiques légers'];
  const achArme = (categories, plafond) => {
    const l = DB.weapons.filter(w => prixOk(w) && w.prix <= Math.min(plafond, reste())
      && categories.some(c => w.categorie === c));
    if (!l.length) return null;
    const w = pick(l.sort((a, b) => b.prix - a.prix).slice(0, 6));
    ch.inventaire.push({
      type: 'arme', nom: w.nom, prix: w.prix, qte: 1, prec: w.prec, degats: w.degats,
      calibre: w.calibre, chargeur: w.chargeur, cadence: w.cadence, portee: w.portee,
      dissimulation: w.dissimulation, fiabilite: w.fiabilite
    });
    return w;
  };
  const principale = achArme(cats, budArmes * 0.75);
  const secours = achArme(['Pistolets automatiques légers'], budArmes * 0.35);

  /* ---------- Munitions ---------- */
  [principale, secours].filter(Boolean).forEach(w => {
    const m = DB.ammo.classement.find(x => norCal(x.calibre) === norCal(w.calibre));
    if (!m || !m.prix_10) return;
    const boites = ri(2, 5);
    const prix = m.prix_10 * boites;
    if (prix > reste()) return;
    ch.inventaire.push({
      type: 'munition', nom: `Munitions ${m.calibre} (${boites * 10} balles)`,
      prix, qte: 1, effet: 'Standard', calibre: m.calibre, nb: boites * 10
    });
  });

  /* ---------- Équipement ---------- */
  const catsEq = RND_EQ[arch.id] || ['Divers'];
  let k = ri(4, 9), g3 = 40;
  while (k > 0 && g3-- > 0) {
    const l = DB.equipment.filter(e => prixOk(e) && e.prix <= reste() * 0.6
      && !ch.inventaire.some(x => noAcc(x.nom) === noAcc(e.nom))
      && (chance(0.78) ? catsEq.includes(e.categorie) : true));
    if (!l.length) break;
    const e = pick(l);
    ch.inventaire.push({
      type: 'equipement', nom: e.nom, prix: e.prix, qte: 1, notes: e.desc,
      categorie: e.categorie
    });
    k--;
  }
  ch.depensesLibres = 0;
}

/* ---------- Remplissage de la feuille ---------- */
function rndFeuille(ch, arch, o) {
  const f = ensureF(ch);
  const dv = RULES.derived(ch);
  const R = ficheRows();
  const set = (blk, i, vals) => { if (i < (R[blk] || 0)) Object.assign(rowObj(f, blk, i), vals); };

  f.joueur = o.pnj ? 'PNJ' : '';
  f.pseudonyme = o.alias;
  f.occupation = ch.concept;
  f.reputation = pick(RND_REPUT);
  f.cyberpsychose = dv.humPerdue ? `${dv.humPerdue} pts · EMP ${ch.caracs.EMP} ⇒ ${dv.empAct}` : '—';
  f.psy = 0;
  f.initiative = 'REF ' + ch.caracs.REF + ' + 1D10';
  f.eurodollars = `En poche : ${eb(dv.reste)}`;

  f.idnom = o.nomComplet; f.idalias = o.alias;
  f.genre = pick(['F', 'H', 'NB']);
  f.taille = ri(155, 197) + ' cm';
  f.poids = ri(48, 105) + ' kg';
  f.yeux = pick(RND_YEUX) + ' / ' + pick(RND_CHEVEUX);
  f.signe = pick(RND_SIGNES);
  f.ne = pick(RND_QUARTIERS);
  f.langues = pick(RND_LANGUES);
  f.style2 = pick(RND_TAILLES);
  f.style = pick(RND_STYLES);
  Object.assign(f.specs, ch.specs || {});

  f.histoire = [ch.description,
  `Nature ${ch.nature.toLowerCase()}, attitude ${ch.attitude.toLowerCase()}.`,
  `Cherche à ${pick(RND_MOTIFS)}. A peur ${pick(RND_PEURS)}.`].filter(Boolean).join(' ');

  /* Événements de vie : le résultat, pas les renvois de table */
  const propre = t => String(t || '')
    .replace(/\s*\((?:Table|Lancer)[^)]*\)/gi, '')
    .replace(/Consultez la table[^.]*\.?/gi, '')
    .replace(/\s{2,}/g, ' ').trim();
  (ch.evenements || []).slice(0, R.ev || 0).forEach((ev, i) => {
    const bouts = (ev.etapes || []).filter(s => s.jet !== '—')
      .map(s => propre(s.texte)).filter(t => t.length > 2);
    set('ev', i, { age: String(ev.annee), evt: (bouts[0] || 'Rien de notable').slice(0, 60),
      cons: bouts.slice(1).join(' · ').slice(0, 80) });
  });

  /* Relations */
  const perso = () => pick(RND_PRENOMS) + ' ' + pick(RND_NOMS);
  for (let i = 0; i < ri(2, 4); i++)
    set('ami', i, { nom: perso(), prof: pick(RND_PROFS), lien: pick(RND_LIENS), loy: String(ri(3, 9)) });
  for (let i = 0; i < ri(1, 3); i++)
    set('enn', i, { nom: perso(), prof: pick(RND_PROFS), conflit: pick(RND_CONFLITS), veut: pick(RND_VEUT) });
  for (let i = 0; i < ri(2, 4); i++)
    set('cont', i, { nom: perso(), occ: pick(RND_PROFS), inf: String(ri(2, 8)), loy: String(ri(2, 9)) });
  set('rep', 0, { niv: String(ri(1, 6)),
    quoi: pick(['un contrat réussi', 'une bagarre célèbre', 'une trahison', 'sa fiabilité',
      'un sauvetage', 'un braquage raté', 'ses tarifs', 'sa discrétion', 'un mort de trop']),
    aupres: pick(['la rue', 'les corpos', 'la LEDiv', 'les gangs', 'le milieu']) });

  /* Casier judiciaire */
  const tousCrimes = (DB.crimes.priorites || []).reduce((a, p) => a.concat(p.crimes || []), []);
  if (tousCrimes.length && chance(0.55)) {
    pickN(tousCrimes, ri(1, 2)).forEach((c, i) => set('cas', i, {
      crime: c.nom, prio: String(c.priorite || ''), peine: (c.peine || '').slice(0, 40),
      statut: pick(['purgée', 'en sursis', 'classée', 'en fuite'])
    }));
  }
  /* Permis */
  if ((ch.inventaire || []).some(x => x.type === 'arme'))
    set('per', 0, { type: 'Port d’arme dissimulée', num: 'NC-' + ri(10000, 99999),
      val: chance(0.7) ? ri(1, 3) + ' ans' : 'périmé' });
  set('per', 1, { type: 'Permis de conduire', num: 'NC-' + ri(100000, 999999),
    val: chance(0.85) ? 'valide' : 'faux' });

  /* Confrérie & ressources si les avantages ont été pris */
  const aTrait = n => (ch.traits || []).some(t => noAcc(t.nom).includes(noAcc(n)));
  if (aTrait('CONFRERIE')) Object.assign(grpObj(f, 'conf'), {
    type: pick(['Gang de rue', 'Clan nomade', 'Syndicat', 'Ordre religieux', 'Guilde technique']),
    rang: String(ri(1, 6)), taille: String(ri(12, 400)), estime: String(ri(2, 8)),
    ressource: pick(['armes', 'planque', 'informations', 'véhicules', 'main-d’œuvre'])
  });
  if (aTrait('RESSOURCES')) Object.assign(grpObj(f, 'ress'), {
    type: pick(['Corporation locale', 'Filiale média', 'Clinique privée', 'Société de sécurité']),
    rang: String(ri(1, 6)), taille: String(ri(20, 2000)), respect: String(ri(2, 8)),
    statut: pick(['stable', 'sous surveillance', 'confortable', 'en sursis'])
  });

  /* Blessures qui ont laissé une trace */
  const tablBles = (DB.annexes && DB.annexes.blessures) || [];
  if (tablBles.length) {
    const nbBl = ch.age >= 38 ? ri(0, 3) : (ch.age >= 26 ? ri(0, 2) : ri(0, 1));
    pickN(tablBles, nbBl).forEach((b, i) => set('bles', i, {
      bl: (b.nom || '').toLowerCase(),
      effet: String(b.texte || '').replace(/\s+/g, ' ').split('.')[0].slice(0, 70)
    }));
  }

  /* Cybermembres : ce qui est posé, et sur quel membre */
  rndMembres(ch, f, set);

  /* Complément netrunner : la console, ses ports et ses programmes */
  rndNet(ch, f);

  /* Armes, armures, munitions, cybernétique, avantages : report automatique */
  reporterAchats(ch, f);
  return f;
}

/* Où se range une pièce de cybernétique sur le squelette de la page 4 */
const RND_MEMBRES = [
  [/cyberoptique|monovision|yeux|remote eye|\boeil\b|œil/i, ['opD', 'opG']],
  [/cybermain|\bmain\b/i, ['maD', 'maG']],
  [/cyberbras|\bbras\b|fleshmount|monture d’épaule/i, ['brD', 'brG']],
  [/cyberjambes?|renforcement des jambes/i, ['jaD', 'jaG']],
  [/cyberpied|\bpied\b/i, ['piD', 'piG']]
];

function rndMembres(ch, f, set) {
  const rangs = {};
  (ch.cyber || []).forEach(rig => {
    const paire = /paire|jambes|mains|paire\)/i.test(rig.nom);
    for (const [re, cotes] of RND_MEMBRES) {
      if (!re.test(rig.nom)) continue;
      const vise = paire ? cotes : [pick(cotes)];
      vise.forEach(blk => {
        if (rangs[blk]) return;          // un membre, une pièce
        rangs[blk] = rig;
        f.chk[blk + ':on'] = 1;
        const m = /(?:PA|SP)\s*[:=]?\s*(\d+)/i.exec(String(rig.effets || ''));
        const max = RULES.slotsMax(rig) || 0;
        const pris = max ? max - RULES.slotsLeft(rig) : 0;
        set(blk, 0, { pa: m ? m[1] : '', ps: '', nopt: max ? pris + ' / ' + max : '' });
        (rig.options || []).slice(0, 5).forEach((o, i) => set(blk + 'm', i, {
          nom: o.nom, effet: String(o.effets || '').replace(/\s+/g, ' ').slice(0, 44),
          nopt: String(o.cout_slot || 1)
        }));
      });
      break;
    }
  });
}

/** Le complément netrunner, rempli à partir de ce que le personnage a acheté */
function rndNet(ch, f) {
  const inv = ch.inventaire || [];
  const cons = inv.find(x => x.type === 'console');
  if (!cons) return;
  const g = grpObj(f, 'net');
  const cap = Number(cons.port_sortie || cons.port_connexion || 0) || 0;
  Object.assign(g, {
    nom: cons.nom, type: 'Cyberconsole', prix: eb(cons.prix),
    vit: cons.vitesse === null || cons.vitesse === undefined ? '' : String(cons.vitesse),
    mem: cons.memoire === null || cons.memoire === undefined ? '' : String(cons.memoire),
    mur: cons.mur === null || cons.mur === undefined ? '' : String(cons.mur),
    ports: cap ? String(cap) : String(cons.ports || ''),
    iq: pick(RND_ICO_QUAL)
  });
  f.neticone = pick(RND_ICONES);

  /* Valeurs de course : les formules du livre du Net */
  const it = (ch.competences || []).find(x => noAcc(x.nom) === 'interface');
  const niv = it ? it.niv : 0;
  const v = Number(cons.vitesse) || 0;
  g.ini = (v >= 0 ? '+' : '') + v + ' + 1D10';
  g.act = String(Math.max(1, Math.floor(niv / 3)));
  g.simu = '';
  g.actsup = '';

}

/* ============================================================
   GÉNÉRATEUR
   ============================================================ */
function genRandom(o) {
  o = o || {};
  const arch = ARCHETYPES.find(a => a.id === o.arch) || pick(ARCHETYPES);
  const age = o.age || rndAge();
  const spec = o.spec || pick(['tres', 'normal', 'normal', 'poly']);
  const sacrifice = chance(0.28) ? ri(1, 4) : 0;
  const niveauCyber = (o.cyber === null || o.cyber === undefined || o.cyber === '')
    ? ri(0, 3) : Number(o.cyber);

  const prenom = pick(RND_PRENOMS), nomFam = pick(RND_NOMS), alias = pick(RND_ALIAS);
  const cpt = pick(makeConcepts(arch, 5));

  const ch = RULES.blank({
    age, caracs: rndCaracs(arch.caracs, sacrifice), sacrifice,
    nom: prenom + ' ' + nomFam,
    concept: cpt.court, description: cpt.long,
    nature: pick(NATURES), attitude: pick(ATTITUDES)
  });

  rndSkills(ch, arch, spec);
  rndTraits(ch, arch);

  if (o.lifepath !== false) {
    ch.evenements = [];
    for (let an = 14; an <= age; an++) ch.evenements.push(rollLifeYear(an));
  }
  if (o.achats !== false) rndAchats(ch, arch, niveauCyber);
  if (o.fiche !== false) rndFeuille(ch, arch, { alias, pnj: !!o.pnj, nomComplet: prenom + ' ' + nomFam });

  ch.aleatoire = { archetype: arch.id, nom: arch.nom, spec, cyber: niveauCyber, date: new Date().toISOString() };
  ch.etape = 8;
  ch.termine = true;
  ch.journal = [{ d: today(), t: `Personnage tiré au hasard — profil « ${arch.nom} », concept « ${cpt.court} ».` }];
  return ch;
}

/* ============================================================
   VUE
   ============================================================ */
const RND = { st: { arch: '', age: '', cyber: '', lifepath: true, achats: true, fiche: true, pnj: false, n: 1, apercu: null, lot: [] } };

/** Les réglages de l'écran, prêts pour genRandom */
function rndOpts() {
  const st = RND.st, a = parseInt(st.age);
  return {
    arch: st.arch, age: isNaN(a) ? null : clamp(a, 14, 70), cyber: st.cyber,
    lifepath: st.lifepath, achats: st.achats, fiche: st.fiche, pnj: st.pnj
  };
}

SOUS.aleatoire = function () {
  const st = RND.st;
  const wrap = h('div');
  wrap.appendChild(sectionTitle('Tirage', 'Personnage aléatoire',
    "Un personnage complet en un clic : profil, caractéristiques, compétences, avantages et défauts, événements de vie, achats et feuille remplie. Tout reste modifiable ensuite, et l'impression donne la même copie conforme que pour un personnage créé à la main."));

  /* -- Réglages -- */
  const sel = (val, onch, opts) => h('select', { onchange: e => onch(e.target.value) },
    ...opts.map(([v, t]) => h('option', { value: v, selected: String(val) === String(v) }, t)));
  const bascule = (k, t, d2) => h('div.tr' + (st[k] ? '.on' : ''), { style: { cursor: 'pointer' }, onclick: () => { st[k] = !st[k]; route(); } },
    h('div.h', h('b', t), h('span.chip' + (st[k] ? '.a' : ''), st[k] ? 'Oui' : 'Non')),
    h('div.bd', { style: { display: 'block', fontSize: '13px', color: 'var(--ink-3)' } }, d2));

  const reglages = h('div.panel.rise', { style: { marginBottom: '14px' } },
    h('div.panel-h', h('h3', 'Réglages du tirage')),
    h('div.row.wrap', { style: { marginBottom: '12px', gap: '10px' } },
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Profil'),
        sel(st.arch, v => { st.arch = v; }, [['', 'Au hasard']].concat(ARCHETYPES.map(a => [a.id, a.nom])))),
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Âge'),
        h('input', {
          type: 'number', min: 14, max: 70, placeholder: 'au hasard', value: st.age,
          style: { maxWidth: '132px' }, oninput: e => { st.age = e.target.value; }
        })),
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Cybernétique'),
        sel(st.cyber, v => { st.cyber = v; }, [['', 'Au hasard'], ['0', 'Très légère'], ['1', 'Modérée'], ['2', 'Lourde'], ['3', 'Au bord de la cyberpsychose']])),
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Nombre'),
        sel(st.n, v => { st.n = Number(v); }, [['1', '1 personnage'], ['3', '3 d’un coup'], ['5', '5 d’un coup'], ['8', '8 d’un coup']]))),
    h('div.gauto',
      bascule('lifepath', 'Événements de vie', "Un tirage par année depuis 14 ans, sur les tables du livre."),
      bascule('achats', 'Achats', "Armure, armes, munitions, cybernétique et équipement dans le budget de départ."),
      bascule('fiche', 'Feuille remplie', "Identité physique, histoire, amis, ennemis, contacts, casier, permis."),
      bascule('pnj', 'Marquer « PNJ »', "Écrit PNJ dans la case Joueur — pratique pour tes fiches de MJ.")),
    h('div.row.wrap', { style: { marginTop: '14px' } },
      h('button.btn.p', {
        onclick: () => {
          const o = rndOpts();
          if (st.n > 1) {
            st.lot = []; st.apercu = null;
            for (let i = 0; i < st.n; i++) { const c = genRandom(o); STORE.save(c); st.lot.push(c); }
            toast(`${st.n} personnages générés et enregistrés.`, 'ok');
          } else {
            st.lot = [];
            st.apercu = genRandom(o);
          }
          route();
        }
      }, st.n > 1 ? `Générer ${st.n} personnages` : 'Tirer un personnage'),
      st.apercu ? h('button.btn.g', { onclick: () => { st.apercu = genRandom(rndOpts()); route(); } }, '↻ Retirer') : null,
      h('button.btn.g', { onclick: () => go('accueil') }, 'Retour à l’accueil')));
  wrap.appendChild(reglages);

  /* -- Aperçu -- */
  if (st.apercu) wrap.appendChild(apercuPerso(st.apercu, st));

  /* -- Lot -- */
  if (st.lot.length) {
    const grid = h('div.roster');
    st.lot.forEach(c => {
      const dv = RULES.derived(c);
      grid.appendChild(h('div.pc-card', {
        onclick: () => { STORE.setCurrent(c.id); go('fiche'); }
      },
        h('div.nm', c.nom),
        h('div.cc', c.concept + ' · ' + c.age + ' ans · ' + (c.aleatoire ? c.aleatoire.nom : '')),
        h('div.st', ...RULES.STATS.map(s => h('b', s === 'CH' ? 'CHA' : s, ' ', h('i', s === 'EMP' ? dv.empAct : c.caracs[s])))),
        h('div.row.wrap', { style: { marginTop: '10px' } },
          h('span.chip', (c.competences || []).length + ' comp.'),
          h('span.chip.m', dv.humPerdue + ' humanité'),
          h('span.chip.c', eb(dv.reste) + ' en poche'))));
    });
    wrap.appendChild(h('div.panel.rise',
      h('div.panel-h', h('h3', `Derniers tirages (${st.lot.length})`),
        h('div.sp'),
        h('button.btn.g.sm', { onclick: () => { st.lot = []; route(); } }, 'Vider la liste')),
      h('p.muted', { style: { margin: '0 0 12px', fontSize: '13.5px' } },
        "Tous sont enregistrés. Clique sur une carte pour ouvrir sa feuille et l'imprimer."),
      grid));
  }
  return wrap;
};

/** Fiche de présentation d'un personnage tiré, avant de le garder */
function apercuPerso(ch, st) {
  const dv = RULES.derived(ch);
  const f = ch.f || {};
  const arch = ch.aleatoire ? ch.aleatoire.nom : '';
  const box = h('div.panel.rise', { style: { marginBottom: '14px' } },
    h('div.panel-h', h('h3', ch.nom + (f.pseudonyme ? ' « ' + f.pseudonyme + ' »' : '')),
      h('div.sp'), h('span.chip.a', arch), h('span.chip', ch.age + ' ans')));

  box.appendChild(h('p', { style: { margin: '0 0 14px', fontSize: '16px', color: 'var(--ink-2)', lineHeight: 1.55 } },
    ch.description));

  const sb = h('div.sblock');
  RULES.STATS.forEach(s => sb.appendChild(h('div.s', h('span', s === 'CH' ? 'CHA' : s),
    h('b', s === 'EMP' ? dv.empAct : ch.caracs[s]), h('i', RULES.STAT_NAMES[s]))));
  box.appendChild(h('div.tag.a', `Caractéristiques · ${RULES.statSpent(ch)} / ${RULES.pool(ch)} points`
    + (ch.sacrifice ? ` · ${ch.sacrifice} sacrifié(s) pour de l'argent` : '')));
  box.appendChild(h('div', { style: { height: '8px' } }));
  box.appendChild(sb);

  box.appendChild(h('div.dv-grid', { style: { margin: '14px 0' } },
    h('div.dv', h('span', 'MC'), h('b', '+' + dv.mc), h('i', dv.mcLabel)),
    h('div.dv', h('span', 'Fracture'), h('b', dv.seuilFracture)),
    h('div.dv', h('span', 'Amputation'), h('b', dv.seuilAmputation)),
    h('div.dv', h('span', 'Course'), h('b', dv.course + ' m')),
    h('div.dv', h('span', 'Humanité'), h('b', dv.humPerdue), h('i', 'EMP ' + ch.caracs.EMP + ' ⇒ ' + dv.empAct)),
    h('div.dv', h('span', 'En poche'), h('b', eb(dv.reste)), h('i', 'sur ' + eb(dv.argent)))));

  const sk = h('div.sk-sheet');
  (ch.competences || []).slice(0, 24).forEach(s => {
    const def = DB.skills.find(x => noAcc(x.nom) === noAcc(s.nom));
    sk.appendChild(h('div.l', h('span.cx', def && def.carac ? def.carac : '—'),
      h('span.nn', s.nom), h('span.vv', s.niv),
      h('span.tt', def && def.carac && ch.caracs[def.carac] !== undefined ? (ch.caracs[def.carac] + s.niv) : '')));
  });
  box.appendChild(h('div.tag.a', `Compétences · ${RULES.skillSpent(ch)} / ${RULES.skillPoints(ch)} PC`
    + ((ch.competences || []).length > 24 ? ` (24 premières sur ${ch.competences.length})` : '')));
  box.appendChild(h('div', { style: { height: '8px' } }));
  box.appendChild(sk);

  const chips = (titre, list, cls) => {
    if (!list.length) return;
    box.appendChild(h('div', { style: { marginTop: '14px' } },
      h('div.tag.a', titre), h('div.row.wrap', { style: { marginTop: '8px' } },
        ...list.map(x => h('span.chip' + (cls || ''), x)))));
  };
  chips('Avantages', (ch.traits || []).filter(t => t.type !== 'defaut').map(t => `${t.nom} (${t.cout} PA)`), '.a');
  chips('Défauts', (ch.traits || []).filter(t => t.type === 'defaut').map(t => `${t.nom} (${t.cout} PA)`), '.m');
  chips('Cybernétique', RULES.cyberFlat(ch).map(c => c.nom), '.c');
  chips('Armes & armure', (ch.inventaire || []).filter(x => x.type === 'arme' || x.type === 'armure').map(x => x.nom), '');
  chips('Équipement', (ch.inventaire || []).filter(x => x.type === 'equipement' || x.type === 'munition').map(x => x.nom), '');

  /* Contrôles de légalité */
  const pbs = RULES.audit(ch).filter(p => p.bad);
  box.appendChild(h('p.muted', { style: { marginTop: '14px', fontSize: '13.5px' } },
    pbs.length ? '⚠ ' + pbs.map(p => p.m).join(' · ')
      : `✓ Création conforme : ${RULES.statSpent(ch)} / ${RULES.pool(ch)} points de caractéristique, `
      + `${RULES.skillSpent(ch)} / ${RULES.skillPoints(ch)} PC, ${dv.paDepense} / ${dv.paTotal} PA, budget respecté.`));

  box.appendChild(h('div.row.wrap', { style: { marginTop: '14px' } },
    h('button.btn.p', {
      onclick: () => {
        STORE.save(ch); st.apercu = null;
        toast('Personnage enregistré.', 'ok');
        go('fiche');
      }
    }, 'Garder et ouvrir la feuille'),
    h('button.btn.g', { onclick: () => { st.apercu = genRandom(rndOpts()); route(); } }, '↻ Retirer'),
    h('button.btn.g', {
      onclick: () => { ch.termine = false; ch.etape = 0; STORE.save(ch); st.apercu = null; go('creation'); }
    }, 'Retoucher dans la création assistée'),
    h('button.btn.g', { onclick: () => STORE.exportOne(ch) }, 'Exporter en JSON')));
  return box;
}
