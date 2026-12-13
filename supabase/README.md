# Base de données Supabase

Deux projets Supabase :

- **Principal** : les vraies données. Utilisé par l'app publiée (builds, `eas update`) et par `npm run start:prod`. Ses clés sont dans `.env`.
- **Test** : pour essayer sans risque. Utilisé par `npx expo start` / `npm start`. Ses clés sont dans `.env.development.local` (non versionné). Dans l'app, l'en-tête devient orange avec « TEST · » et les écrans de connexion affichent « Base de test ».

## Règle

Tout nouveau script SQL s'exécute **d'abord sur le projet de test**, on vérifie l'app, **puis** sur le projet principal. Les deux bases évoluent séparément : un script oublié sur l'une des deux fait planter l'app connectée à celle-ci.

## Installer une base neuve

Dans l'éditeur SQL du projet (SQL Editor), exécuter chaque fichier en entier, dans cet ordre :

1. `schema.sql`
2. `002_profile_on_signup.sql`
3. `003_shared_calendar.sql`
4. **Dans l'app connectée à cette base, créer ton compte** avec l'adresse administrateur écrite dans `004_admin_coaches.sql`. Le script 004 échoue si ce compte n'existe pas encore.
5. `004_admin_coaches.sql`
6. `005_delete_accounts.sql`
7. `006_account_approval.sql` : la clé Resend dans le Vault est facultative sur la base de test. Sans elle, aucun email n'est envoyé et les inscriptions marchent quand même.
8. `007_session_program.sql`
9. `008_exercise_library_seed.sql` : charge les 300 exercices de départ.
10. `009_avatars.sql`
11. `011_delete_own_account.sql` : chacun peut supprimer son propre compte depuis l’onglet Profil.
12. `012_wednesday_slots.sql` : séances du mercredi en 2 créneaux (18h-20h, 20h-22h) en plus du lundi.
13. `013_demote_coach.sql` : l’admin peut repasser un coach en joueur.
14. `014_admin_set_password.sql` : l’admin donne un mot de passe provisoire (mot de passe oublié, sans fournisseur d’email).
15. `016_admin_assign_session.sql` : l’admin positionne, remplace ou retire le coach d’une séance à venir.
16. `018_coaches_read_programs.sql` : tous les coachs voient les exercices des séances des autres coachs (lecture seule).
17. `019_video_evaluations.sql` : évaluations vidéo des joueurs (tables, bucket privé `evaluation-media`, fonction `publish_evaluation`). Puis déployer la fonction `analyze-drill` (voir ci-dessous).
18. `020_evaluate_anyone.sql` : un coach peut évaluer n'importe quel membre validé, coachs compris.
19. `021_security_fixes.sql` : corrections de sécurité (profil modifiable seulement pour l'avatar, évaluation publiée figée, coach rétrogradé sans droits d'écriture, droits de l'API resserrés).
20. `022_password_reset_signs_out.sql` : un mot de passe provisoire donné par l'admin déconnecte toutes les sessions ouvertes du compte.

## Évaluations vidéo : fonction `analyze-drill`

L'analyse des vidéos tourne dans une Edge Function Supabase (`supabase/functions/analyze-drill/`), qui appelle Claude. La clé API reste sur le serveur, jamais dans l'app.

Une seule fois, se connecter (ouvre le navigateur). Le CLI s'utilise via `npx`, sans installation globale :

```bash
npx supabase@latest login
```

Pour chaque projet (**test d'abord**, puis principal), depuis le dossier du projet, avec `<ref>` l'identifiant du projet : la partie avant `.supabase.co` dans `EXPO_PUBLIC_SUPABASE_URL` (`.env.development.local` pour le test, `.env` pour le principal) :

```bash
npx supabase@latest functions deploy analyze-drill --project-ref <ref>
npx supabase@latest secrets set ANTHROPIC_API_KEY=sk-ant-... --project-ref <ref>
```

Sans `ANTHROPIC_API_KEY` (ou avec `ANALYSIS_MODE=fixture`), la fonction renvoie un **résultat fictif** gratuit, signalé dans l'app : pratique pour tester les écrans sans dépenser de crédits.

Réglages facultatifs (`npx supabase@latest secrets set NOM=valeur --project-ref <ref>`), pris en compte sans nouveau build :

| Secret | Défaut | Rôle |
|---|---|---|
| `ANALYSIS_MODE` | `claude` | `fixture` = résultat fictif, sans appel à Claude |
| `CLAUDE_MODEL` | `claude-opus-5-5` | `claude-sonnet-5-5` coûte environ deux fois moins cher |
| `CLAUDE_EFFORT` | `high` | `medium` : plus rapide et moins cher |
| `MAX_FRAMES` | `96` | nombre maximum d'images envoyées (des rafales entières sont retirées au-delà) |

- Coût indicatif : environ 0,50 $ par vidéo avec Opus 5.5. Le coût réel de chaque analyse s'affiche sur l'évaluation.
- Dans la Claude Console, créer une clé dédiée à Dinko et lui fixer une limite de dépense.
- Une Edge Function est coupée au bout de 150 s sur l'offre gratuite de Supabase (400 s sur l'offre payante). Si des analyses restent bloquées puis échouent, passer `CLAUDE_EFFORT=medium`.
- Les journaux d'erreur sont dans Edge Functions > analyze-drill > Logs.

La base de test démarre vide : elle ne contient pas les données de la base principale.

## Réglages des projets

- Authentication > Sign In / Providers > Email : désactiver « Confirm email » sur **les deux projets** pour l'instant. Sans ça, un nouveau compte ne peut pas se connecter avant d'avoir cliqué le lien reçu par email.
- Un projet gratuit se met en pause après une semaine sans utilisation. Le relancer depuis le tableau de bord (Restore project).
