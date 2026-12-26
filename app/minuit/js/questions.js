// Contenu du jeu, prêt à jouer : personne n'a de question à écrire.
// Format : question | bonne réponse | trois mauvaises.
const parse = (t) => t.trim().split('\n').map((l) => { const [q, ...o] = l.split('|').map((x) => x.trim()); return { q, o }; });

export const QUIZ = parse(`
Quelle est la capitale de l'Australie ?|Canberra|Sydney|Melbourne|Perth
Quelle est la capitale du Canada ?|Ottawa|Toronto|Montréal|Vancouver
Quelle est la capitale de la Turquie ?|Ankara|Istanbul|Izmir|Antalya
Quelle est la capitale du Maroc ?|Rabat|Casablanca|Marrakech|Fès
Quelle est la capitale de la Suisse, de fait ?|Berne|Zurich|Genève|Lausanne
Quel est le plus petit État du monde ?|Le Vatican|Monaco|Saint-Marin|Malte
Quel est le plus grand océan ?|Pacifique|Atlantique|Indien|Arctique
Quel est le plus grand pays du monde par la superficie ?|La Russie|Le Canada|La Chine|Les États-Unis
Quel fleuve traverse Lyon avec la Saône ?|Le Rhône|La Loire|La Garonne|La Seine
Quel fleuve traverse Londres ?|La Tamise|Le Danube|Le Rhin|Le Tibre
Dans quel pays se trouve le Machu Picchu ?|Le Pérou|Le Chili|La Bolivie|Le Mexique
Dans quel pays se trouve la ville de Petra ?|La Jordanie|L'Égypte|Le Liban|La Syrie
Quel pays a la forme d'une botte ?|L'Italie|La Grèce|Le Portugal|La Croatie
Combien d'étoiles compte le drapeau européen ?|12|15|27|10
Combien de rayures compte le drapeau américain ?|13|50|11|15
Quel pays a un drapeau avec une feuille d'érable ?|Le Canada|La Suède|Le Liban|La Finlande
Quel est le plus haut sommet des Alpes ?|Le mont Blanc|Le Cervin|Le mont Rose|L'Aiguille du Midi
Dans quelle ville se trouve la Sagrada Família ?|Barcelone|Madrid|Séville|Valence
Quelle mer borde la Croatie ?|L'Adriatique|La mer Noire|La mer Égée|La mer du Nord
Quel désert couvre une grande partie du nord de l'Afrique ?|Le Sahara|Le Gobi|Le Kalahari|L'Atacama
En quelle année a eu lieu la prise de la Bastille ?|1789|1792|1799|1815
En quelle année est tombé le mur de Berlin ?|1989|1991|1985|1979
En quelle année l'homme a-t-il marché sur la Lune ?|1969|1959|1972|1965
Qui était surnommé le Roi-Soleil ?|Louis XIV|Louis XVI|François Ier|Henri IV
Quelle bataille Napoléon a-t-il perdue en 1815 ?|Waterloo|Austerlitz|Iéna|Marengo
En quelle année les Françaises ont-elles obtenu le droit de vote ?|1944|1918|1936|1958
Quel paquebot a coulé en 1912 ?|Le Titanic|Le Normandie|Le Lusitania|Le France
Qui a peint la Joconde ?|Léonard de Vinci|Michel-Ange|Raphaël|Botticelli
Qui a peint La Nuit étoilée ?|Vincent van Gogh|Claude Monet|Paul Cézanne|Paul Gauguin
Qui a peint Guernica ?|Pablo Picasso|Salvador Dalí|Joan Miró|Henri Matisse
Qui a écrit Les Misérables ?|Victor Hugo|Émile Zola|Honoré de Balzac|Gustave Flaubert
Qui a écrit Le Petit Prince ?|Antoine de Saint-Exupéry|Marcel Pagnol|Jules Verne|Jacques Prévert
Qui a écrit Vingt Mille Lieues sous les mers ?|Jules Verne|Alexandre Dumas|Victor Hugo|Guy de Maupassant
Qui a écrit Roméo et Juliette ?|William Shakespeare|Molière|Charles Dickens|Oscar Wilde
Qui a écrit L'Avare ?|Molière|Racine|Corneille|Marivaux
Comment s'appelle le chien d'Obélix ?|Idéfix|Milou|Rantanplan|Bill
Quel est le métier de Tintin ?|Reporter|Détective|Policier|Marin
Comment s'appelle la chouette de Harry Potter ?|Hedwige|Errol|Coquecigrue|Buck
Dans Le Roi lion, comment s'appelle le père de Simba ?|Mufasa|Scar|Rafiki|Zazu
Dans quel film entend-on « Je suis ton père » ?|L'Empire contre-attaque|Le Retour du Jedi|Un nouvel espoir|La Menace fantôme
Qui a réalisé Titanic et Avatar ?|James Cameron|Steven Spielberg|Ridley Scott|Christopher Nolan
Quel acteur joue Omar Sy dans la série Lupin : quel est son personnage ?|Assane Diop|Arsène Raoul|Driss Bassari|Karim Diallo
Dans quelle série trouve-t-on les maisons Stark et Lannister ?|Game of Thrones|Vikings|The Crown|The Witcher
Quel groupe a chanté Bohemian Rhapsody ?|Queen|The Beatles|Les Rolling Stones|Pink Floyd
Quel groupe suédois a chanté Dancing Queen ?|ABBA|Roxette|Ace of Base|Europe
Qui chante La Vie en rose à l'origine ?|Édith Piaf|Dalida|Barbara|Juliette Gréco
Qui a chanté Alors on danse ?|Stromae|Soprano|Gims|Orelsan
De quelle ville viennent les Beatles ?|Liverpool|Londres|Manchester|Birmingham
Combien de cordes a un violon ?|4|5|6|8
Combien de touches a un piano classique ?|88|76|92|100
Combien de joueurs une équipe de foot aligne-t-elle ?|11|10|12|9
Combien de joueurs une équipe de rugby à XV aligne-t-elle ?|15|13|11|7
En quelle année la France a-t-elle gagné sa première Coupe du monde de foot ?|1998|2000|1984|2018
Qui a marqué deux buts en finale de la Coupe du monde 1998 ?|Zinédine Zidane|Thierry Henry|Didier Deschamps|Lilian Thuram
Quelle ville a accueilli les Jeux olympiques d'été 2024 ?|Paris|Los Angeles|Tokyo|Londres
Quels pays ont organisé la Coupe du monde de foot 2026 ?|États-Unis, Canada, Mexique|Espagne, Portugal, Maroc|Brésil, Argentine, Chili|Japon, Corée du Sud
Dans quel pays ont eu lieu les Jeux d'hiver 2026 ?|L'Italie|La France|La Suisse|L'Autriche
Quelle est la distance d'un marathon ?|42,195 km|40 km|45,2 km|38,5 km
Quelle couleur de maillot porte le leader du Tour de France ?|Jaune|Vert|Blanc|Rose
Sur quelle surface se joue Roland-Garros ?|Terre battue|Gazon|Dur|Moquette
Quel est le plus grand mammifère du monde ?|La baleine bleue|L'éléphant d'Afrique|Le cachalot|L'orque
Quel est l'animal terrestre le plus rapide ?|Le guépard|Le lion|L'antilope|Le lévrier
Combien de cœurs a une pieuvre ?|3|1|2|8
Combien de pattes a une araignée ?|8|6|10|12
Comment s'appelle le petit du sanglier ?|Le marcassin|Le faon|Le lionceau|Le levraut
Comment s'appelle la femelle du cerf ?|La biche|La chevrette|La hase|La laie
Quel oiseau est le plus grand du monde ?|L'autruche|L'émeu|Le condor|Le pélican
Quel animal est un cachalot ?|Un mammifère|Un poisson|Un reptile|Un mollusque
Combien de dents a un adulte, sagesse comprise ?|32|28|30|36
Quel est le plus grand organe du corps humain ?|La peau|Le foie|Le cerveau|Les poumons
Où se trouve le plus petit os du corps humain ?|Dans l'oreille|Dans le nez|Dans le pied|Dans la main
Quel gaz les plantes absorbent-elles pour la photosynthèse ?|Le dioxyde de carbone|L'oxygène|L'azote|L'hélium
Quel est le symbole chimique de l'or ?|Au|Or|Ag|Go
Quel est le symbole chimique du fer ?|Fe|Fr|F|Ir
Quelle planète est la plus proche du Soleil ?|Mercure|Vénus|Mars|La Terre
Quelle planète est surnommée la planète rouge ?|Mars|Jupiter|Vénus|Saturne
Quelle est la plus grande planète du système solaire ?|Jupiter|Saturne|Neptune|Uranus
À quelle température l'eau bout-elle au niveau de la mer ?|100 °C|90 °C|110 °C|120 °C
Qui a formulé la théorie de la relativité ?|Albert Einstein|Isaac Newton|Galilée|Niels Bohr
Quelle scientifique a reçu deux prix Nobel ?|Marie Curie|Ada Lovelace|Rosalind Franklin|Simone Veil
Combien y a-t-il de minutes dans une journée ?|1 440|1 240|1 640|2 400
Combien font 7 × 8 ?|56|54|48|63
Combien font 15 % de 200 ?|30|15|25|35
Combien de côtés a un hexagone ?|6|5|7|8
Combien y a-t-il de zéros dans un milliard ?|9|6|12|10
Quel est le nombre romain L ?|50|100|500|10
Quel fromage met-on dans une vraie tartiflette ?|Le reblochon|Le comté|Le beaufort|La raclette
De quel pays vient le fromage feta ?|La Grèce|L'Italie|La Turquie|La Bulgarie
Quel est l'ingrédient principal du houmous ?|Le pois chiche|La lentille|La fève|L'aubergine
Quel est l'ingrédient principal du guacamole ?|L'avocat|Le concombre|Le petit pois|Le poivron vert
Avec quoi fait-on le tofu ?|Du soja|Du riz|Du lait|Du blé
Quelle épice colore la paella en jaune ?|Le safran|Le cumin|Le paprika|La cannelle
De quelle région vient le kouign-amann ?|La Bretagne|L'Alsace|La Normandie|Le Pays basque
De quelle ville la bouillabaisse est-elle la spécialité ?|Marseille|Nice|Bordeaux|La Rochelle
Quel fruit devient un pruneau une fois séché ?|La prune|Le raisin|La figue|L'abricot
Combien de bouteilles standard contient un magnum ?|2|3|4|1,5
Quel moine est associé à l'histoire du champagne ?|Dom Pérignon|Frère Jacques|Dom Juan|L'abbé Pierre
Que mange-t-on aux douze coups de minuit en Espagne ?|12 grains de raisin|12 olives|12 amandes|12 churros
Quel mot chante-t-on souvent à minuit avec « Auld Lang Syne » ? Cette chanson vient…|D'Écosse|De Norvège|D'Allemagne|Du Québec
Comment s'appelle la nuit du 31 décembre ?|La Saint-Sylvestre|La Saint-Jean|La Saint-Martin|La Chandeleur
Quelle fête chinoise ne tombe jamais le 1er janvier ?|Le Nouvel An lunaire|La fête de la Lune|Qixi|Le Double Neuf
Dans quel jeu achète-t-on la rue de la Paix ?|Le Monopoly|Le Cluedo|Le Risk|La Bonne Paye
Dans quel jeu accuse-t-on le colonel Moutarde ?|Le Cluedo|Le Monopoly|Les Loups-garous|Le Uno
Combien de cases a un échiquier ?|64|81|100|49
Combien vaut un K au Scrabble français ?|10 points|8 points|5 points|3 points
Quelle pièce d'échecs se déplace en L ?|Le cavalier|Le fou|La tour|La dame
Comment s'appelle le frère de Mario ?|Luigi|Wario|Toad|Yoshi
Quelle entreprise fabrique l'iPhone ?|Apple|Samsung|Google|Sony
Que signifie le W de WWW ?|World|Web|Wide-area|Wire
Quel mot est bien orthographié ?|Dilemme|Dilemne|Dylemme|Dilème
Quel est le pluriel de « cheval » ?|Chevaux|Chevals|Chevaus|Chevales
Quel mot est le contraire d'« éphémère » ?|Durable|Fragile|Rapide|Rare
Quel est le numéro d'urgence européen ?|112|18|911|115
Quelle année est bissextile ?|2028|2026|2027|2030
Quelle est la capitale du Portugal ?|Lisbonne|Porto|Madrid|Faro
Quelle est la capitale du Japon ?|Tokyo|Kyoto|Osaka|Séoul
Quelle est la capitale de l'Écosse ?|Édimbourg|Glasgow|Dublin|Cardiff
Quelle est la capitale du Brésil ?|Brasilia|Rio de Janeiro|São Paulo|Salvador
Dans quel pays se trouve le Kilimandjaro ?|La Tanzanie|Le Kenya|L'Éthiopie|L'Afrique du Sud
Quelle île française est surnommée l'île de Beauté ?|La Corse|La Réunion|L'île de Ré|La Martinique
Dans quelle ville se trouve le Colisée ?|Rome|Athènes|Naples|Florence
Dans quelle ville peut-on voir la Petite Sirène au bord de l'eau ?|Copenhague|Stockholm|Oslo|Amsterdam
Dans quel pays se trouve le Taj Mahal ?|L'Inde|Le Pakistan|L'Iran|Le Népal
Quelle ville est surnommée la Ville rose ?|Toulouse|Montpellier|Bordeaux|Albi
Quel pays a offert la statue de la Liberté aux États-Unis ?|La France|Le Royaume-Uni|L'Italie|L'Espagne
Quel pays n'a pas de frontière avec la France métropolitaine ?|Le Portugal|La Belgique|Monaco|Le Luxembourg
À quel Romain prête-t-on les mots « Toi aussi, mon fils » ?|Jules César|Néron|Auguste|Caligula
Qui était la femme de Louis XVI ?|Marie-Antoinette|Joséphine|Catherine de Médicis|Anne d'Autriche
Quel général a lancé l'appel du 18 juin ?|Charles de Gaulle|Leclerc|Foch|Joffre
Quel explorateur a atteint l'Amérique en 1492 ?|Christophe Colomb|Vasco de Gama|Magellan|Jacques Cartier
Quelle reine d'Égypte a séduit Jules César ?|Cléopâtre|Néfertiti|Hatchepsout|Isis
Quelle monnaie utilisait-on en France avant l'euro ?|Le franc|La livre|La lire|Le mark
Dans quel conte trouve-t-on une pantoufle de verre ?|Cendrillon|La Belle au bois dormant|Peau d'âne|Blanche-Neige
Combien de nains entourent Blanche-Neige ?|7|6|8|5
Quel animal est Bambi ?|Un faon|Un lapin|Un poulain|Un renard
De quelle couleur sont les Schtroumpfs ?|Bleus|Verts|Jaunes|Rouges
Comment s'appelle la femme de Shrek ?|Fiona|Aurore|Ariel|Raiponce
Comment s'appelle le père de Nemo ?|Marin|Crush|Gill|Hank
Dans quelle ville vivent les Simpson ?|Springfield|Riverdale|Hill Valley|Quahog
Quel détective habite au 221B Baker Street ?|Sherlock Holmes|Hercule Poirot|Columbo|Arsène Lupin
Quel chanteur a créé Thriller ?|Michael Jackson|Prince|Stevie Wonder|Elton John
Qui chante « Allumer le feu » ?|Johnny Hallyday|Florent Pagny|Eddy Mitchell|Patrick Bruel
Qui a chanté « Comme d'habitude » ?|Claude François|Joe Dassin|Michel Sardou|Charles Aznavour
Qui a chanté « Les Champs-Élysées » ?|Joe Dassin|Yves Montand|Gilbert Bécaud|Serge Lama
De quel instrument joue un batteur ?|La batterie|La basse|Le clavier|La trompette
Combien de temps dure un match de foot, hors arrêts de jeu ?|90 minutes|80 minutes|100 minutes|60 minutes
Combien d'anneaux compte le drapeau olympique ?|5|4|6|7
Dans quel sport utilise-t-on un volant ?|Le badminton|Le squash|Le tennis de table|Le padel
Dans quel sport Teddy Riner est-il champion ?|Le judo|La boxe|La lutte|L'escrime
Tous les combien d'années ont lieu les Jeux olympiques d'été ?|4 ans|2 ans|3 ans|5 ans
Quel animal est le plus haut du monde ?|La girafe|L'éléphant|Le dromadaire|L'élan
Combien de bosses a un dromadaire ?|1|2|3|0
Que mange principalement le panda géant ?|Du bambou|Du poisson|Des baies|Du miel
Quel insecte fabrique le miel ?|L'abeille|La guêpe|La coccinelle|La fourmi
Comment s'appelle le cri du cheval ?|Le hennissement|Le braiment|Le bêlement|Le barrissement
Quel oiseau est incapable de voler ?|Le manchot|Le cygne|Le pélican|Le corbeau
En quoi se transforme une chenille ?|En papillon|En libellule|En scarabée|En abeille
De quoi est composée l'eau ?|Hydrogène et oxygène|Hydrogène et azote|Oxygène et carbone|Azote et oxygène
Combien de planètes compte le système solaire ?|8|9|7|10
Quel astre provoque surtout les marées ?|La Lune|Mars|Vénus|L'étoile Polaire
Combien de jours compte une année bissextile ?|366|365|364|367
Combien font 9 × 6 ?|54|56|45|63
Combien font 12 × 12 ?|144|124|132|148
Combien y a-t-il de secondes dans une heure ?|3 600|6 000|1 800|2 400
Combien d'œufs y a-t-il dans deux douzaines ?|24|12|20|36
Quelle est la moitié de la moitié de 100 ?|25|50|20|10
Quel légume fait pleurer quand on le coupe ?|L'oignon|Le poireau|Le céleri|Le navet
Quel alcool met-on dans un mojito ?|Du rhum|De la vodka|Du gin|De la tequila
Avec quel fruit fait-on le cidre ?|La pomme|La poire|Le raisin|La cerise
De quel pays viennent les sushis tels qu'on les connaît ?|Le Japon|La Chine|La Thaïlande|La Corée du Sud
Quel fromage italien met-on sur une pizza Margherita ?|La mozzarella|Le gorgonzola|La ricotta|Le mascarpone
Quelle sauce accompagne les œufs Bénédicte ?|La sauce hollandaise|La sauce béchamel|La sauce tartare|La sauce gribiche
Avec quoi fait-on traditionnellement les blinis ?|De la farine de sarrasin|De la farine de maïs|De la semoule|De la fécule de riz
De quel oiseau vient la plupart du foie gras français ?|Le canard|L'oie|La dinde|Le chapon
Quel dessert de fêtes imite un morceau de bois ?|La bûche|Le pandoro|Le panettone|Le stollen
Dans quel jeu dit-on « échec et mat » ?|Les échecs|Les dames|Le backgammon|Le go
Combien de cartes compte un jeu classique, sans les jokers ?|52|54|32|48
Quel plombier saute sur des champignons ?|Mario|Sonic|Link|Rayman
Quelle entreprise a créé PlayStation ?|Sony|Nintendo|Microsoft|Sega
Comment dit-on « bonne année » en anglais ?|Happy New Year|Good New Day|Merry Year|Best New Time
Comment dit-on « merci » en espagnol ?|Gracias|Grazie|Obrigado|Danke
Comment dit-on « santé ! » en italien, verre à la main ?|Salute|Prost|Cheers|Skål
Quel jour fête-t-on les Rois mages ?|Le 6 janvier|Le 2 février|Le 25 décembre|Le 15 janvier
Que cache-t-on dans la galette des rois ?|Une fève|Une pièce|Une amande|Un grain de maïs
Quelle est la capitale de la Grèce ?|Athènes|Sparte|Thessalonique|Rome
Quelle est la capitale de l'Irlande ?|Dublin|Belfast|Cork|Londres
Quelle est la capitale de l'Égypte ?|Le Caire|Alexandrie|Louxor|Tunis
Quelle est la capitale de la Norvège ?|Oslo|Bergen|Stockholm|Helsinki
Quelle ville est surnommée Big Apple ?|New York|Los Angeles|Chicago|Boston
Dans quelle ville se trouve le pont du Golden Gate ?|San Francisco|New York|Miami|Seattle
Dans quelle ville se trouve l'opéra en forme de voiles ?|Sydney|Singapour|Dubaï|Auckland
Quel est le plus long fleuve de France ?|La Loire|La Seine|Le Rhône|La Garonne
Quelle montagne est la plus haute du monde ?|L'Everest|Le K2|Le mont Blanc|Le Kilimandjaro
Dans quelle ville italienne circule-t-on en gondole ?|Venise|Milan|Turin|Pise
Quel pays est célèbre pour ses tulipes et ses moulins ?|Les Pays-Bas|Le Danemark|La Suède|La Pologne
Quel célèbre mur antique court dans le nord de la Chine ?|La Grande Muraille|Le mur d'Hadrien|Les Longs Murs|Le mur d'Antonin
Qui fut le premier président des États-Unis ?|George Washington|Abraham Lincoln|Thomas Jefferson|Benjamin Franklin
Qui fut le premier homme à marcher sur la Lune ?|Neil Armstrong|Youri Gagarine|Buzz Aldrin|Thomas Pesquet
Quel empereur est né à Ajaccio ?|Napoléon Ier|Charlemagne|Jules César|Napoléon III
Quelle héroïne a été brûlée vive à Rouen ?|Jeanne d'Arc|Sainte Geneviève|Aliénor d'Aquitaine|Charlotte Corday
Qui a peint le plafond de la chapelle Sixtine ?|Michel-Ange|Raphaël|Léonard de Vinci|Le Caravage
Qui a peint Les Nymphéas ?|Claude Monet|Edgar Degas|Auguste Renoir|Édouard Manet
Qui a sculpté Le Penseur ?|Auguste Rodin|Camille Claudel|Bartholdi|Donatello
Qui a écrit Harry Potter ?|J. K. Rowling|J. R. R. Tolkien|Stephen King|Roald Dahl
Dans Les Trois Mousquetaires, quel héros rejoint le trio ?|D'Artagnan|Cyrano|Zorro|Lagardère
Quel animal est Garfield ?|Un chat|Un chien|Un hamster|Un tigre
Quel fruit la sorcière donne-t-elle à Blanche-Neige ?|Une pomme|Une poire|Une prune|Une cerise
Comment s'appelle la souris amie de Mickey ?|Minnie|Daisy|Clarabelle|Jerry
Quel super-héros vit à Gotham City ?|Batman|Superman|Spider-Man|Iron Man
Quel film raconte l'histoire d'un parc de dinosaures ?|Jurassic Park|King Kong|Godzilla|Avatar
Quel chanteur était surnommé le King ?|Elvis Presley|Frank Sinatra|Ray Charles|Johnny Cash
Quel groupe a chanté « Yesterday » ?|Les Beatles|Queen|ABBA|Genesis
Combien de cordes a une guitare classique ?|6|4|5|8
Combien y a-t-il de notes de do à si ?|7|8|6|12
Combien de joueurs une équipe de basket a-t-elle sur le terrain ?|5|6|7|4
Quel nageur français a gagné quatre médailles d'or à Paris en 2024 ?|Léon Marchand|Florent Manaudou|Camille Lacourt|Alain Bernard
Dans quel pays est né le judo ?|Le Japon|La Chine|La Corée du Sud|La Thaïlande
Quel animal dort la tête en bas ?|La chauve-souris|Le paresseux|Le hibou|Le koala
Quel animal change de couleur sur les branches ?|Le caméléon|L'iguane|Le gecko|La salamandre
Comment s'appelle le petit de la vache ?|Le veau|L'agneau|Le poulain|Le chevreau
Quel est le plus gros animal terrestre ?|L'éléphant d'Afrique|Le rhinocéros|L'hippopotame|La girafe
Quel organe pompe le sang ?|Le cœur|Le foie|Le rein|Le poumon
Quelle planète est célèbre pour ses anneaux ?|Saturne|Mars|Vénus|Mercure
Combien de degrés compte un angle droit ?|90|45|180|100
Combien font 25 % de 80 ?|20|25|40|16
Quel métal est liquide à température ambiante ?|Le mercure|Le plomb|L'étain|L'aluminium
Avec quoi fait-on le chocolat ?|Des fèves de cacao|Des grains de café|Des noix de coco|Des châtaignes
Quel pays a inventé la pizza ?|L'Italie|La Grèce|Les États-Unis|L'Espagne
Quelle pâtisserie porte le nom d'un phénomène d'orage ?|L'éclair|Le mille-feuille|Le macaron|Le financier
`);
QUIZ.find((x) => x.o[0] === 'Assane Diop').q = 'Quel personnage Omar Sy joue-t-il dans la série Lupin ?';
QUIZ.find((x) => x.o[0] === "D'Écosse").q = "D'où vient « Auld Lang Syne », chanté à minuit dans beaucoup de pays ?";
QUIZ.find((x) => x.o[0] === 'Un mammifère').q = 'À quelle famille appartient le cachalot ?';
QUIZ.find((x) => x.o[0] === 'Le Nouvel An lunaire').q = 'Quelle fête tombe entre fin janvier et fin février ?';

// Manche casino : on voit le thème avant de miser. Format : thème | question | bonne | trois mauvaises.
export const CASINO = `
Géographie|Quel pays a le plus de fuseaux horaires, territoires compris ?|La France|La Russie|Les États-Unis|Le Royaume-Uni
Géographie|Quelle est la capitale de la Nouvelle-Zélande ?|Wellington|Auckland|Christchurch|Hamilton
Géographie|Quel est le plus petit pays d'Afrique continentale ?|La Gambie|Le Togo|Le Lesotho|Djibouti
Histoire|Combien de temps environ a duré la guerre de Cent Ans ?|116 ans|100 ans|87 ans|99 ans
Histoire|Qui était président de la République avant François Mitterrand ?|Valéry Giscard d'Estaing|Georges Pompidou|Charles de Gaulle|Jacques Chirac
Histoire|En quelle année la guillotine a-t-elle servi pour la dernière fois en France ?|1977|1939|1958|1981
Animaux|Quel mammifère pond des œufs ?|L'ornithorynque|La chauve-souris|Le tatou|Le paresseux
Animaux|Quelle est la couleur de la peau de l'ours polaire ?|Noire|Blanche|Rose|Grise
Animaux|De quelle couleur est le sang d'une pieuvre ?|Bleu|Rouge|Vert|Transparent
Cinéma|Quel film d'animation a révélé Woody et Buzz en 1995 ?|Toy Story|Shrek|Le Monde de Nemo|1001 pattes
Cinéma|Qui a réalisé Le Fabuleux Destin d'Amélie Poulain ?|Jean-Pierre Jeunet|Luc Besson|Michel Gondry|Cédric Klapisch
Cinéma|Combien d'Oscars Titanic a-t-il gagnés ?|11|9|7|14
Gastronomie|Quelle noix utilise-t-on dans le vrai pesto genovese ?|Le pignon de pin|La noisette|L'amande|La pistache
Gastronomie|Botaniquement, laquelle est une baie ?|La banane|La fraise|La framboise|La mûre
Gastronomie|De quel pays vient le croissant, dans sa version ancêtre, le kipferl ?|L'Autriche|La Turquie|L'Italie|La Belgique
Sport|Combien de temps dure un match de rugby à XV, hors pauses ?|80 minutes|90 minutes|60 minutes|70 minutes
Sport|Quel pays a gagné le plus de Coupes du monde de foot masculines ?|Le Brésil|L'Allemagne|L'Italie|L'Argentine
Sport|Combien de points vaut un tir réussi derrière l'arc au basket ?|3|2|4|1
Sciences|Quel est l'élément le plus abondant dans l'univers ?|L'hydrogène|L'oxygène|Le carbone|L'hélium
Sciences|Combien d'os a un adulte ?|206|186|226|300
Sciences|Combien de temps environ la lumière du Soleil met-elle pour arriver sur Terre ?|8 minutes|8 secondes|1 heure|1 jour
Musique|Quel compositeur, presque sourd, a écrit la 9e Symphonie avec l'Ode à la joie ?|Beethoven|Mozart|Bach|Chopin
Musique|Quel instrument a des pédales, des cordes et se joue pincé ?|La harpe|Le piano|Le violoncelle|La guitare
Musique|Avec quelle chanson Céline Dion a-t-elle gagné l'Eurovision 1988 ?|Ne partez pas sans moi|Pour que tu m'aimes encore|My Heart Will Go On|D'amour ou d'amitié
`.trim().split('\n').map((l) => { const [t, q, ...o] = l.split('|'); return { t, q, o }; });

// « Qui de nous… ? »
export const QUI = `
survivrait le moins longtemps sur une île déserte ?
serait capable de se perdre avec un GPS ?
mettrait le plus de temps à se préparer pour sortir ?
finirait par adopter dix chats ?
rirait au pire moment possible ?
deviendrait insupportable en gagnant au loto ?
tiendrait le plus longtemps sans son téléphone ?
mangerait le dernier morceau sans prévenir ?
serait le premier éliminé dans un film d'horreur ?
s'endormirait avant minuit ?
ferait le meilleur espion ?
raconterait un secret en moins de cinq minutes ?
tricherait à ce jeu s'il était sûr de ne pas être pris ?
est le plus mauvais perdant ?
pourrait gagner une émission de cuisine ?
brûlerait des pâtes ?
serait le meilleur président de la République ?
parle le plus fort au téléphone ?
arriverait en retard à son propre anniversaire ?
pleurerait devant un dessin animé ?
achèterait une bêtise à 3 heures du matin ?
gagnerait un concours de mauvaise foi ?
tiendrait une semaine dans un monastère silencieux ?
oublierait le prénom de quelqu'un juste après les présentations ?
deviendrait célèbre par accident ?
négocierait le prix dans un supermarché ?
dit le plus souvent « j'arrive » sans être parti ?
survivrait à une invasion de zombies ?
monterait un meuble sans lire la notice, et le raterait ?
finira la soirée sur la piste de danse ?
tiendra le moins longtemps ses résolutions de janvier ?
choisirait le pire cadeau de Noël ?
`.trim().split('\n');

// Le bluff : la vraie réponse est toujours authentique. Format : question | vérité | leurres de secours.
export const BLUFF = parse(`
En Suisse, la loi interdit de posséder un seul…|cochon d'Inde|parapluie|ski
L'animal national de l'Écosse est…|la licorne|le blaireau|le monstre du Loch Ness
La pogonophobie, c'est la peur…|des barbes|des trampolines|des dimanches
La crotte du wombat a une forme très particulière : c'est…|un cube|une étoile|un anneau
Avant la gomme en caoutchouc, on effaçait le crayon avec…|de la mie de pain|une patte de lapin|du savon noir
Dans les années 1830, aux États-Unis, on vendait le ketchup comme…|médicament|cirage|teinture pour cheveux
À l'origine, le papier bulle devait servir de…|papier peint|matelas gonflable|rideau de douche
Avant d'être un jouet, la pâte à modeler Play-Doh servait à…|nettoyer le papier peint|boucher les tuyaux|fixer les dentiers
En 1974, le premier article scanné avec un code-barres en magasin était…|un paquet de chewing-gums|une boîte de sardines|un slip
Pour blanchir leur linge, les Romains utilisaient…|de l'urine|du lait d'ânesse|du vin blanc
En 1932, l'armée australienne a mené, et raté, une « guerre » contre…|des émeus|des kangourous|des surfeurs
Les cendres d'Ed Headrick, père du frisbee moderne, ont été transformées en…|frisbees|confettis|sablier
Une partie des cendres du créateur de l'emballage des Pringles repose dans…|une boîte de Pringles|une pomme de terre|un distributeur
En 1386, à Falaise en Normandie, un tribunal a condamné à mort…|une truie|un épouvantail|une horloge
En 1518, à Strasbourg, des dizaines d'habitants n'arrivaient plus à s'arrêter de…|danser|rire|éternuer
L'île japonaise d'Okunoshima est célèbre parce qu'elle est peuplée de…|lapins|sosies d'Elvis|poupées géantes
La Garde royale de Norvège compte parmi ses gradés…|un manchot|un renne|un bonhomme de neige
À Talkeetna, en Alaska, le maire honoraire a longtemps été…|un chat|un élan empaillé|un enfant de 6 ans
Pour ne pas se séparer en dormant, les loutres de mer…|se tiennent la patte|ronflent en rythme|s'attachent aux bateaux
De retour de la Lune, les astronautes d'Apollo 11 ont dû remplir…|une déclaration de douane|un constat amiable|une demande de congés
L'hymne national espagnol a une particularité officielle : il n'a pas…|de paroles|de fin|de tambours
Au Danemark, un célibataire qui fête ses 25 ans risque d'être couvert de…|cannelle|harengs|autocollants
Au Danemark, au Nouvel An, on porte chance à ses amis en jetant sur leur porte…|de la vaisselle|du poisson|des chaussettes
En Colombie, au Nouvel An, on fait le tour du quartier avec… pour voyager dans l'année|une valise vide|un coq|des palmes aux pieds
En Italie, pour avoir de la chance au Nouvel An, on porte…|des sous-vêtements rouges|un collier d'ail|ses chaussures à l'envers
`);

// Phrases de départ du téléphone dessiné : absurdes, mais dessinables par n'importe qui.
export const DESSINS = `
Une mamie qui fait du skate
Un chat qui passe un entretien d'embauche
Un poulpe qui joue de la batterie
Le Père Noël coincé dans une cheminée
Une girafe dans un ascenseur
Un pingouin à la plage
Un escargot flashé pour excès de vitesse
Une vache qui fait du parachute
Un fantôme qui a peur du noir
Une baguette de pain qui fait de la musculation
Un dinosaure chez le dentiste
Un vampire qui commande une salade
Une licorne coincée dans un embouteillage
Un bonhomme de neige au sauna
Un requin qui prend des cours de natation
Un cochon qui conduit un tracteur
Une fourmi qui soulève un frigo
Un robot amoureux d'un grille-pain
Un ours qui fait du yoga
Un pirate qui a le mal de mer
Une tortue sur une moto
Un extraterrestre perdu au supermarché
Un hérisson dans un magasin de ballons
Une sirène qui apprend à marcher
Un éléphant sur un trampoline
Un lama chez le coiffeur
Une momie qui déroule son papier toilette
Un crocodile avec un appareil dentaire
Un chien qui promène son maître
Un magicien qui rate son tour avec un lapin
Une poule qui couve un ballon de foot
Un cow-boy sur un cheval à bascule
Un sumo qui danse le ballet
Un chevalier bloqué par une porte tournante
Une abeille allergique aux fleurs
Un moustique qui demande pardon
Un astronaute qui passe l'aspirateur sur la Lune
Une citrouille qui a trop mangé
Un kangourou facteur
Un policier qui arrête une voiture de clowns
Une chauve-souris qui dort debout
Un glaçon qui prend un bain chaud
Un roi assis sur des toilettes en or
Un mouton qui compte des humains pour dormir
`.trim().split('\n');
export const BOT_MOTS = ['Une pomme de terre en colère', 'Mon voisin un lundi matin', 'Un canard, ou un avion', 'La tour Eiffel après l’apéro', 'Quelqu’un qui a perdu ses clés', 'Un spaghetti géant', 'Tonton en vacances', 'Une chaise qui s’enfuit'];
