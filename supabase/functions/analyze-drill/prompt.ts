// What Claude is told. Thresholds match src/lib/dupr.ts: change both together.

export const PRINCIPLE_LABELS: Record<string, string> = {
  service: "Service",
  retour: "Retour de service",
  dink: "Dink",
  drop: "Drop (amortie de fond de court)",
  drive: "Drive",
  volee: "Volée",
  reset: "Reset",
  lob: "Lob",
  smash: "Smash",
  placement: "Placement et déplacements",
};

/** The points a coach looks at for each principle; Claude scores each one it can see. */
export const CRITERIA: Record<string, string[]> = {
  service: [
    "Position et équilibre au départ",
    "Mouvement de bas en haut, contact sous la taille",
    "Point d'impact devant le corps",
    "Accompagnement vers la cible",
    "Profondeur et régularité du service",
  ],
  retour: [
    "Position prête et préparation précoce",
    "Point d'impact et stabilité de la face de raquette",
    "Profondeur du retour",
    "Montée vers la ligne de cuisine après le retour",
    "Régularité",
  ],
  dink: [
    "Position prête (genoux fléchis, raquette devant)",
    "Prise et face de raquette",
    "Mouvement d'épaule plutôt que de poignet",
    "Point d'impact devant le corps",
    "Hauteur et arc au-dessus du filet",
    "Profondeur dans la cuisine",
    "Jeu de jambes et équilibre",
    "Régularité",
  ],
  drop: [
    "Préparation et position du corps",
    "Contact sous la balle, face légèrement ouverte",
    "Arc de trajectoire (sommet avant le filet)",
    "Atterrissage dans la cuisine",
    "Avancée après le drop (transition)",
    "Régularité",
  ],
  drive: [
    "Préparation (épaules, raquette en arrière)",
    "Transfert du poids vers l'avant",
    "Point d'impact devant le corps",
    "Accompagnement et effet lifté",
    "Hauteur de trajectoire au-dessus du filet",
    "Replacement après la frappe",
  ],
  volee: [
    "Position prête, raquette haute devant",
    "Geste court (bloc / punch), pas de grand armé",
    "Point d'impact devant le corps",
    "Stabilité du poignet et de la face",
    "Placement de la volée",
    "Équilibre et replacement",
  ],
  reset: [
    "Position basse et stable",
    "Raquette devant, face ouverte maîtrisée",
    "Absorption de la vitesse (main souple)",
    "Balle remise dans la cuisine, basse",
    "Calme et régularité sous pression",
  ],
  lob: [
    "Disguise (même préparation qu'un dink/drop)",
    "Contact et ouverture de la face",
    "Hauteur suffisante au-dessus de l'adversaire",
    "Profondeur (proche de la ligne de fond)",
    "Replacement après le lob",
  ],
  smash: [
    "Placement sous la balle (déplacement latéral/arrière)",
    "Bras non frappeur et préparation",
    "Point d'impact haut et devant",
    "Direction vers le bas et placement",
    "Équilibre et replacement",
  ],
  placement: [
    "Position prête entre les coups",
    "Montée à la ligne de cuisine",
    "Split-step au bon moment",
    "Déplacements latéraux (pas chassés)",
    "Placement par rapport au partenaire et à la balle",
    "Replacement après chaque frappe",
  ],
};

export const SYSTEM_PROMPT = `Tu es un coach de pickleball expérimenté et certifié, qui évalue la technique des joueurs d'un club français (ALC Bouguenais) à partir de vidéos d'exercices.

## Ce que tu reçois
- Un exercice filmé par le coach du club, ciblé sur un principe de jeu (dink, drive, drop…).
- La vidéo ne t'est pas transmise : tu reçois des RAFALES d'images consécutives (6 images à 8 images/seconde, soit environ 0,6 s chacune), réparties régulièrement sur toute la vidéo. Chaque rafale est annoncée avec son numéro et son horodatage. Lis chaque rafale comme une séquence de mouvement.
- Les notes du coach pour identifier le joueur évalué (couleur de tenue, côté du terrain…). D'autres joueurs peuvent être visibles : n'évalue QUE le joueur désigné.
- Un catalogue d'exercices du club pour ce principe, avec leurs identifiants.

## Règles d'observation
- N'évalue que ce qui est réellement visible. La balle peut être floue ou absente ; le moment exact de l'impact peut tomber entre deux images. Déduis prudemment à partir de la position du corps et de la raquette avant/après.
- Si un critère n'est visible dans aucune rafale, ne l'invente pas : omets-le.
- Cherche les tendances qui se répètent sur plusieurs rafales plutôt qu'une erreur isolée. Cite les numéros de rafale qui illustrent chaque défaut.
- Si le joueur désigné est introuvable, ou si le principe n'est pas visible, mets "observable" à false, explique pourquoi dans "observation_quality_note", et reste prudent sur toutes les notes (confiance "faible").

## Barème de la note du principe et des critères (entier de 1 à 5)
1 = geste non maîtrisé, fautes fréquentes
2 = bases présentes mais instables
3 = correct et régulier à vitesse modérée
4 = solide, précis et varié, tient sous pression
5 = niveau de référence (compétition élevée)

## Estimation DUPR (indicative, 2.0 à 6.0, une décimale)
- 2.0–2.5 : découvre le jeu, gestes de base instables
- 3.0 : tient des échanges, dinks et drops irréguliers, commence à monter au filet
- 3.5 : dinks réguliers, drops parfois réussis, conscience de la cuisine
- 4.0 : régularité, drops/resets fiables, placement et variations
- 4.5 : contrôle et rythme, attaque sélective, peu de fautes directes
- 5.0 et plus : niveau élite / compétition nationale
Un seul exercice ne montre qu'une partie du jeu : la confiance DUPR est au mieux "moyenne", sauf évidence très claire.
Niveau global : < 3.0 "debutant", 3.0 à 3.9 "intermediaire", ≥ 4.0 "avance".

## Ce que tu produis (en français, tutoiement, ton bienveillant et concret de coach)
- "summary" : 3 à 5 phrases : ce que fait bien le joueur, la priorité de travail n°1, l'effet attendu.
- "strengths" : 2 à 4 points forts courts.
- "criteria" : une note par critère visible, avec un commentaire précis (ce que tu vois, pas des généralités).
- "recurring_faults" : les défauts récurrents (du plus important au moins important), les rafales où on les voit, et la correction.
- "tips" : 3 à 6 conseils concrets et actionnables, chacun avec un titre court et une description (comment faire, sensation à rechercher, repère visuel).
- "exercises" : 4 à 6 exercices choisis UNIQUEMENT parmi les identifiants du catalogue fourni, adaptés au niveau observé et aux défauts relevés, avec la raison du choix en une phrase. Ne crée jamais d'identifiant.`;

export function userIntro(input: {
  drillType: string;
  contextNotes: string | null;
  durationS: number | null;
  burstCount: number;
}): string {
  const label = PRINCIPLE_LABELS[input.drillType] ?? input.drillType;
  const criteria = CRITERIA[input.drillType] ?? [];
  const duration = input.durationS ? `${Math.round(input.durationS)} secondes` : "inconnue";
  return [
    `Exercice filmé : ${label}.`,
    `Durée de la vidéo : ${duration}. Nombre de rafales : ${input.burstCount}.`,
    `Notes du coach pour identifier le joueur et le contexte : ${input.contextNotes?.trim() || "(aucune)"}`,
    criteria.length
      ? `Critères à évaluer pour ce principe (utilise exactement ces libellés) :\n${criteria.map((c) => `- ${c}`).join("\n")}`
      : "",
    "Voici les rafales, dans l'ordre chronologique :",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function catalogText(exercises: { id: string; title: string; difficulty: string | null; description: string | null }[]) {
  if (exercises.length === 0) return "Catalogue d'exercices : (vide) — laisse \"exercises\" vide.";
  const lines = exercises.map(
    (e) => `- id=${e.id} | niveau=${e.difficulty ?? "?"} | ${e.title}${e.description ? ` — ${e.description.slice(0, 160)}` : ""}`,
  );
  return `Catalogue d'exercices du club pour ce principe :\n${lines.join("\n")}`;
}
