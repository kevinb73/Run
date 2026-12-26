// Contenu du jeu. Les questions personnelles de la famille ne sont PAS ici (dépôt public) : elles se saisissent dans l'app et restent sur les téléphones.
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

export const GAGES = `
Fais un discours de président de la République pour tes vœux, une main sur le cœur.
Mime ta plus grande fierté de l'année ; les autres devinent.
Parle avec l'accent de ton choix jusqu'à minuit.
Sers à boire à tout le monde comme un grand sommelier, avec les commentaires.
Fais un compliment sincère à chaque personne autour de la table.
Chante le refrain que les autres choisissent.
Danse 30 secondes sans musique, avec le plus grand sérieux.
Annonce ta résolution la plus absurde et tiens-la jusqu'à demain midi.
`.trim().split('\n');
