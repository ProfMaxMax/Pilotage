# Pilotage pédagogique — version 3

Application web légère (HTML/CSS/JavaScript, sans dépendance ni compilation), selon le cahier des charges v2 du 7 nov. 2026.
LP Nicole Mangin, Verdun — zone B.

## Versions

| Version | Contenu | Où |
|---|---|---|
| V1 — l'essentiel | classes, séquences, séances ; emploi du temps ; vacances ; vues semaine et jour ; validation en un geste ; prompts | `v1/` → http://localhost:8123/v1/ |
| V2 — le suivi | progression initiale figée, placement automatique, progression effective, tableau de bord, vues mois et année | `v2/` → http://localhost:8123/v2/ |
| V3 — le confort | voir ci-dessous | racine → http://localhost:8123/ |

V1 et V2 partagent leurs données (clé `pedago.v1`). La V3 a ses propres données (clé `pedago.v3`), reprises de la V1/V2 au premier lancement : les anciennes versions restent consultables sans être abîmées.

## Version 3

| Nouveauté | |
|---|---|
| Emploi du temps : types de créneau (Cours, AP, Co-intervention, hors progression), plusieurs classes par créneau, groupes, semestres, collègue | ✓ |
| Semaines **Q1 / Q2** : repères, bouton « Corriger » (cette semaine = Q1 / Q2), vacances comptées ou non | ✓ |
| Semestres : date de début du S2 dans Réglages | ✓ |
| Demi-groupes : chaque groupe (2MV1, 2MV2…) avance à son rythme ; un cours en classe entière fait avancer tout le monde | ✓ |
| Import d'un **tableau daté** de séances (CSV ou Excel .xlsx), une ou plusieurs classes, avec vérification des dates | ✓ |
| Notes de contenu sur les créneaux (AP, co-intervention, cours libre) | ✓ |
| Cours par cours : faire une séance pendant une AP, garder un cours libre (marge) | ✓ |
| Évaluations (+) et exercices en plus (+) par séquence, avec leurs prompts ; évaluations dans l'agenda | ✓ |
| Prompts « notions » et « compétences » de la séquence | ✓ |
| Réorganisation en cas de retard : propositions, simulation des nouvelles dates, rien sans validation | ✓ |
| Modèles de prompts modifiables (Réglages) | ✓ |
| Archivage d'une année et nouvelle année avec les mêmes classes | ✓ |
| Semaine sur téléphone : liste jour par jour, étiquette Q1 / Q2 bien visible | ✓ |
| Bouton « ☐ Faite » à côté de chaque séance (bibliothèque, progression) : réalisée en un clic | ✓ |
| Absences / formations sur une plage horaire, co-interventions maintenues ou non | ✓ |
| Progression → « Heures de l'année » : maths / AP / co-intervention par classe et par groupe (année, passées, à venir) | ✓ |

Données 2026-2027 : [donnees/depart.js](donnees/depart.js) est chargé automatiquement quand l'application s'ouvre vide (nouveau navigateur) ; [donnees/correctifs.js](donnees/correctifs.js) contient les corrections appliquées une seule fois par navigateur.

## En ligne (depuis le 8 nov. 2026)

- Site : https://profmaxmax.github.io/Pilotage/ (GitHub Pages, dépôt `ProfMaxMax/Pilotage`).
- Connexion et données : Supabase (`js/config.js`, table décrite dans `supabase.sql`). Une ligne de données par compte.
- Publier une mise à jour : `powershell -ExecutionPolicy Bypass -File publier.ps1` construit le dossier `site/` ; le déposer sur GitHub (Add file → Upload files).
- Corrections de données : `donnees/correctifs.js` (appliquées une fois, puis synchronisées).
- Tests du moteur : http://localhost:8123/tests/ (tout doit être vert avant de publier).

## Version 3.5 (11 nov. 2026)

Onglet « À faire » (séances à préparer, suivi des évaluations) · validation en un geste et « réalisé par défaut » · journal « corriger ce qui s'est passé » · séance fixée sur un cours · re-figer la progression · cahier de textes (travail donné, copie pour Pronote) · lien vers la fiche et remarques par séance · recherche · export calendrier (.ics) · impression · versions précédentes automatiques · mot de passe oublié · reprise des séquences à l'archivage.

## Emploi du temps — format texte

Une ligne par créneau ; le même format sert à l'import et à l'export (« Copier l'emploi du temps actuel »).
```
Jour | Horaire | Type | Classe | Groupe | Semaine | Semestre | Collègue
Lundi | 8h00-8h55 | AP | 2MV | 2MV2 | Q1 | - | -
Mardi | 8h00-9h50 | Co-intervention | CAP1 Mét + CAP1 Peint | - | Q1 | - | Zabe A.
Vendredi | 8h00-8h55 | Co-intervention | 2MV | - | Toutes | S1 | Robert D.
```
- Type : Cours, AP, Co-intervention, ou un libellé (Réunion…) pour un créneau hors progression.
- Classe : nom court ; plusieurs classes réunies séparées par « + ». Un nom qui désigne plusieurs classes (« 1MV ») ou une classe hors liste (« 2TB2E ») est gardé comme libellé.
- Semaine : Toutes, Q1 ou Q2. Semestre : S1, S2 ou « - ».

L'emploi du temps 2026-2027 est dans [donnees/emploi-du-temps-2026-2027.txt](donnees/emploi-du-temps-2026-2027.txt).

### Modèle de données d'un créneau (JSON)
```json
{
  "id": "k3f9a2b1",
  "day": 1,                    // 1 = lundi … 6 = samedi
  "start": "08:00", "end": "08:55",
  "type": "ap",                // "cours" | "ap" | "coint" | "hors"
  "classIds": ["c2mv"],        // une ou plusieurs classes
  "classLabel": "",            // nom affiché si besoin ("1MV", "2TB2E")
  "group": "2MV2",             // "" = classe entière
  "weeks": "1",                // "12" = toutes, "1" = Q1, "2" = Q2
  "semester": "",              // "" | "S1" | "S2"
  "colleague": "",
  "label": "",                 // libellé d'un créneau hors progression
  "counts": true               // facultatif : force « séance à préparer » oui / non
}
```
Réglages associés : `weekAnchors` (ex. `[{ "monday": "2026-11-09", "type": 1 }]`), `skipVacations`, `s2Start`.
Par heure de cours (`occ["<créneau>@<date>#<n>"]`) : `status`, `cancelled`, `counts`, `reserved` (cours libre). Par créneau daté (`notes["<créneau>@<date>"]`) : le contenu.

## Tableau daté de séances (CSV ou Excel)

Colonnes reconnues : `Date`, `Classe` (facultatif : sinon la classe choisie), `Type`, `Séquence`, `N°` ou `Séance` (« 2/5 »), `Titre`.
- Type Séance / Cours / Révision / Évaluation → séance de la séquence, à cette date.
- Accompagnement, Co-intervention → note sur le créneau d'AP ou de co-intervention du jour.
- Libre → le cours reste libre (marge). Férié → ignoré.
- Une séance placée un jour sans cours (ex. pendant une AP, ou en co-intervention) transforme ce créneau en séance pour ce jour-là.
- L'aperçu indique combien de séances tombent à la date du fichier ; on valide, et la progression est figée.

Fichiers 2026-2027 importés : [donnees/Seances_annee_Maths_2MV_2026-2027.xlsx](donnees/Seances_annee_Maths_2MV_2026-2027.xlsx) (2MV, 48/48 séances aux bonnes dates) et [donnees/Agenda_seances_CAP1_import.csv](donnees/Agenda_seances_CAP1_import.csv) (CAP1 Peint 30/30, CAP1 Mét 29/29).

## Règles de calcul

- Une séance = une heure. Un créneau de 2 h contient deux séances (créneau découpé en heures de ~55 min).
- Seuls les créneaux de type Cours génèrent une séance ; AP et co-intervention apparaissent sans séance (sauf choix contraire, cours par cours).
- Les séances d'une classe occupent ses heures de cours dans l'ordre de la bibliothèque, à partir de la date « Début des séances » de la classe.
- Classe en demi-groupes : chaque groupe suit la liste à son rythme ; les chiffres de la classe sont ceux du groupe le moins avancé.
- **Réalisée** : séance finie. **Non terminée** : l'heure compte, la séance continue au cours suivant. **Reportée** : l'heure est perdue, tout se décale. **Non réalisée** : la séance est abandonnée.
- Avance / retard = séances réalisées − séances que la progression figée plaçait avant aujourd'hui (les cours passés non validés sont signalés « à valider »).
- Q1 / Q2 : alternance à partir du repère le plus proche ; semaines de vacances comptées ou non (réglage).

## Tester sur l'ordinateur

```
powershell -ExecutionPolicy Bypass -File serve.ps1
```
puis ouvrir http://localhost:8123

## Données

Pour l'instant les données sont dans le navigateur de l'appareil (`localStorage`). Exporter régulièrement (Réglages → Données). La synchronisation entre téléphone et ordinateur avec connexion personnelle demande un hébergement : prochaine étape.
