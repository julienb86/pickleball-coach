@AGENTS.md

# Dinko : app de coaching pickleball (club ALC Bouguenais)

## Le projet en bref

- Expo SDK 58, React Native 0.88, React 19.3, Expo Router (typed routes et React Compiler activés dans `app.json`).
- Gestionnaire de paquets : **npm** (`package-lock.json`). Utiliser `npx`, pas `bunx`.
- Backend : Supabase (auth, Postgres avec RLS, storage, Edge Functions).
- Données : TanStack Query. Formulaires : `react-hook-form` + `zod`.
- Cibles : Android (APK interne via EAS, profil `preview`) et web. iOS est configuré mais pas distribué.
- Deux rôles : `coach` (dont un admin) et `player`. Un compte doit être validé (`approved`) par l'admin avant d'accéder à l'app.

## Structure

- `src/app/` : routes uniquement.
  - `(auth)` : connexion, inscription, mot de passe oublié.
  - `(coach)` et `(player)` : onglets de chaque rôle, protégés par `RoleGuard` (`src/components/role-guard.tsx`).
  - `evaluation/` : écrans empilés par-dessus les onglets (déclarés dans `src/app/_layout.tsx`).
- `src/components/` : écrans partagés et composants (fichiers en kebab-case).
- `src/hooks/use-auth.tsx` : session et profil (`useAuth`).
- `src/lib/queries/*.ts` : toutes les requêtes de données Supabase, sous forme de hooks TanStack Query. Un écran ne lit ni n'écrit de table directement : ajouter un hook ici. Seuls `supabase.auth` et `IS_TEST_DATABASE` s'utilisent ailleurs.
- `src/lib/supabase.ts` : client unique.
- `src/constants/club.ts` : couleurs du club, à utiliser pour toute couleur de marque. `src/constants/theme.ts` : `Palette` (neutres et statuts) et autres valeurs de design.
- Alias d'import : `@/` pointe vers `src/`.
- `supabase/` : `schema.sql` et migrations numérotées. `supabase/functions/analyze-drill/` : Edge Function Deno (exclue du `tsconfig`).

## Conventions

- Textes de l'interface en **français**. Code, identifiants et commentaires en **anglais**.
- Les commentaires expliquent le pourquoi, pas le quoi.
- Avant de dire qu'une tâche est finie : `npx expo lint`, `npx tsc --noEmit` et `npm test`.

## Tests

- **Unitaires** : Jest (preset `jest-expo`) et React Native Testing Library. Fichiers `*-test.ts(x)` dans un dossier `__tests__` à côté du code testé (ex. `src/lib/__tests__/dates-test.ts`). `npm test`, `npm run test:watch`, `npm run test:coverage`.
  - Avec RNTL 14, `render` et `fireEvent` sont asynchrones : les attendre (`await`).
  - Tester en priorité la logique pure de `src/lib/` et les composants de `src/components/ui/`. Un test ne contacte jamais Supabase : simuler (`jest.mock`) le client ou les hooks de `src/lib/queries/`.
- **Fonctionnels** : Playwright, sur la version web de l'app (`e2e/*.spec.ts`, config `playwright.config.ts`). `npm run e2e` démarre `expo start --web`, donc la base de **test**. Projets `mobile` (Pixel 7) et `desktop`.
  - Première fois sur une machine : `npx playwright install chromium`.
  - Les tests connectés lisent `E2E_COACH_EMAIL` / `E2E_COACH_PASSWORD` dans le shell (compte de la base de test, jamais committé) et sont ignorés sinon. Ils vérifient le badge « Base de test » avant de se connecter.
  - Sélectionner les éléments par texte visible, placeholder ou rôle d'accessibilité, comme un utilisateur.

## Design de l'interface

Pour créer ou remanier un écran, suivre le skill `frontend-design` (plugin activé dans `.claude/settings.json`). Présenter son plan de design court (palette, typographie, maquette ASCII) **avant** de modifier le code. Ce skill est écrit pour le web : voici comment l'appliquer ici.

- **Construire avec les briques existantes.**
  - Valeurs de design dans `src/constants/theme.ts` : `Palette`, `Type` (5 tailles, 2 graisses), `Radius`, `Spacing`, `MinTouchSize`.
  - Composants dans `src/components/ui/` :
    - écran : `Screen`, `ScreenLoading`, `ScreenError`, `ModalScreen` ;
    - structure : `Section`, `Card`, `Inset`, `ListGroup`/`ListRow`/`Disclosure` ;
    - contrôles : `Button`, `IconButton`, `Chip`, `TextField` ;
    - messages : `Notice`, `Confirm` (confirmation en deux temps, car `Alert.alert` ne fait rien sur le web), `EmptyState`, `CountBadge` ;
    - base : `AppText`, `Icon`.
  - Écrans modèles : `src/app/(coach)/evaluations.tsx` (liste), `src/app/(coach)/accounts.tsx` (formulaire et actions), `src/components/sessions-calendar.tsx`.
  - Pas d'emoji comme icône : ajouter le symbole dans `src/components/ui/icon.tsx`, en donnant un nom iOS (SF Symbols) et un nom Android/web (Material Symbols). Seuls les avatars gardent leurs emojis.
  - L'app est en mode clair uniquement : chaque texte a une couleur explicite (`AppText` s'en charge).
  - Les listes sont des groupes blancs sur le fond gris (`Palette.canvas`), avec des séparateurs fins. Pas une pile de cadres bordés.
- **L'identité du club prime sur les choix du skill.** Couleurs de marque : `Club.red`, `redDark`, `redLight` et `black` dans `src/constants/club.ts`. Neutres et statuts : `Palette` dans `src/constants/theme.ts`. Garder le logo du club. Les couleurs de statut (vert = coach prévu, orange = sans coach ou base de test, rouge = erreur) gardent leur sens. Une nouvelle couleur s'ajoute dans ces fichiers, pas en dur dans un composant.
- **Ignorer ce qui est propre au web** (CSS, spécificité, hero de page, survol). À la place :
  - mise en page avec `StyleSheet` et flexbox, zones sûres avec `react-native-safe-area-context`, cibles tactiles d'au moins 44 pt ;
  - animations avec `react-native-reanimated`, en respectant la réduction des animations (`useReducedMotion`) ;
  - accessibilité : `accessibilityRole` et `accessibilityLabel`, contraste suffisant (4,5:1 pour le texte) ;
  - vérifier le rendu sur un téléphone étroit et sur le web.
- **Textes** en français, phrases simples. Un bouton nomme l'action (« Publier l'évaluation », pas « Valider »). Un message d'erreur dit ce qui ne va pas et quoi faire.
- Ne pas changer l'identité visuelle d'ensemble (couleurs du club, logo, structure des onglets) sans que ce soit demandé.

## Supabase : deux bases

Détails complets dans `supabase/README.md`.

- `npx expo start` / `npm start` : base de **test** (`.env.development.local`, `EXPO_PUBLIC_APP_ENV=test`, en-tête orange « TEST · »).
- Builds, `eas update`, `npm run start:prod` : base **principale** (`.env`).
- Ne jamais lire, afficher ni committer `.env` ou `.env.development.local`.

Changement de schéma :

1. Créer un nouveau fichier `supabase/NNN_description.sql` avec le numéro suivant (le dernier est `020`). Ne jamais modifier un script déjà exécuté.
2. Y mettre les règles RLS des nouvelles tables et fonctions.
3. Ajouter le script à la liste « Installer une base neuve » de `supabase/README.md`.
4. Claude n'exécute pas le SQL. Rappeler à l'utilisateur de le lancer **d'abord sur la base de test**, de vérifier l'app, **puis** sur la principale.

## Évaluation vidéo (`analyze-drill`)

- L'app extrait des images de la vidéo (`src/lib/video-frames.ts`), les envoie dans le bucket privé `evaluation-media`, puis appelle l'Edge Function `analyze-drill`, qui interroge Claude et écrit une évaluation brouillon que le coach relit et publie.
- La clé Anthropic reste dans les secrets Supabase, jamais dans l'app.
- Pour tester sans coût : secret `ANALYSIS_MODE=fixture`. Le budget de test est limité : ne pas lancer d'analyses réelles sans accord.
- Déploiement (base de test d'abord) : `npx supabase@latest functions deploy analyze-drill --project-ref <ref>`.

## Déploiement

- Changement de JS uniquement : `npm run update:preview` (mise à jour OTA).
- Nouvelle dépendance native, ou changement de `version` dans `app.json` (`runtimeVersion` suit la version de l'app) : nouveau build avec `npm run build:android`.
- Ne lancer ni build, ni update, ni déploiement de fonction sans demande explicite.

## Git

- Travailler sur une branche `feat/...`, PR vers `main`.
