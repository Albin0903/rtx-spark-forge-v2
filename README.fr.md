<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
    <img alt="RTX Spark Forge : trois grands modèles sur un portable Windows" src="docs/assets/banner-light.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="README.md">English</a> · Français<br>
  <a href="#modèles">Modèles</a> ·
  <a href="#mesures">Mesures</a> ·
  <a href="#qualité">Qualité</a> ·
  <a href="#démarrage-rapide">Démarrage rapide</a> ·
  <a href="#brancher-vos-agents">Agents</a> ·
  <a href="docs/HOW-IT-WORKS.md">Fonctionnement</a> ·
  <a href="docs/LIMITS.md">Limites</a>
</p>

Un serveur de modèles de langage en local pour les **portables NVIDIA RTX Spark (N1X) sous Windows 11 ARM64**. Une seule compilation du moteur sert Qwen4-35B-A3B, Mistral 5 Nano (95B-A7B) et Muse Glimmer 1.5 30B ; seul le profil change. Le moteur est [Basalt](https://github.com/jesdga95/basalt), à un commit fixé, avec les correctifs du dossier [`engine/`](engine), chacun signé par son auteur.

## Pourquoi

Les agents de code se heurtent à trois murs sur ce portable :

1. **Le débit de la mémoire.** Pour écrire un jeton, il faut relire des gigaoctets de poids, à environ 270 Go/s. Les noyaux d'ici lisent moins d'octets et vérifient jusqu'à 64 jetons recopiés en un seul passage quand la réponse reprend un fichier.
2. **Plusieurs agents en même temps.** Chaque nouveau résultat d'outil fait attendre un agent, le temps de le lire. Les textes à lire passent par tranches entre les jetons des autres agents, et les agents en attente partagent une même lecture.
3. **Windows sur ARM.** La plupart des recettes pour cette puce visent Linux sur DGX Spark. Ici, tout est compilé et mesuré sous Windows ARM64.

## Nouveautés

23 décembre 2026 :

- Les agents lancés ensemble lisent leur début commun une seule fois : 16 agents attendent 3 s au lieu de 40 ([chiffres](#agents-lancés-ensemble)).
- Des projets entiers écrits par Mistral 5 Nano, jugés par des tests qu'il n'a jamais vus ([résultats](#vrais-projets)).
- Quand votre agent lit un fichier aux lignes numérotées ou emballé dans du JSON puis le réécrit, le serveur peut de nouveau le recopier, et la réécriture sort jusqu'à trois fois plus vite ([chiffres](#fichiers-lus-par-un-outil)).

## Modèles

Un seul portable : RTX Spark N1X, 128 Go de mémoire unifiée (64 pour Windows, 64 pour la carte). Un serveur porte un modèle à la fois.

| Profil | Modèle | À choisir pour | Fichier sur disque | Clients en même temps | Conversation la plus longue |
|---|---|---|---:|---:|---:|
| `qwen4` | Qwen4-35B-A3B (Swift), 4 bits | la vitesse, beaucoup d'agents | 32 Gio | 16 | 131 072 jetons |
| `mistral5-nano` | Mistral 5 Nano 95B-A7B, 4 bits | le plus grand modèle | 57 Gio | 16 | 131 072 jetons |
| `muse-glimmer-1.5` | Muse Glimmer 1.5 30B, 4 bits | le moins de mémoire | 18 Gio | 4 | 65 536 jetons |

Les deux dernières colonnes sont les limites réglées dans [profiles/](profiles).

## Mesures

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/benchmarks-dark.svg">
    <img alt="Vitesse de Forge, Basalt 0.11.0 et Nibbler sur la même puce" src="docs/assets/benchmarks-light.svg" width="100%">
  </picture>
</p>

<!-- engines -->

Jetons par seconde sur la **même puce** (RTX Spark N1X, Windows 11 ARM64), avec les **mêmes textes** pour tous les moteurs. En gras, le meilleur de chaque colonne ; sous 5 % d'écart, c'est une égalité. Les lignes Forge et Basalt 0.11.0 ont été mesurées sur notre portable le 23 décembre 2026. Les autres ont été publiées par leurs auteurs ou des testeurs, sur une Surface Laptop Ultra. Chaque ligne avec sa source, et les chiffres des DGX Spark, sont dans [`docs/comparison.json`](docs/comparison.json).

### Qwen4-35B-A3B

[Banc de Nibbler](https://github.com/HelgeMagnusKeck/Nibbler/blob/main/BENCHMARKS.md). À plusieurs clients, le chiffre est leur total :

| | Code, 15 tâches | Prose, 6 tâches | 4 clients | 8 clients | Lire 16K | Lire 128K |
|---|---:|---:|---:|---:|---:|---:|
| **Forge** | 283 | 142 | 380 | 490 | 8 620 | 7 181 |
| Basalt 0.11.0 (mesuré ici) | 234 | 136 | 363 | 493 | 7 793 | 7 306 |
| [Nibbler](https://github.com/HelgeMagnusKeck/Nibbler) 0.4.12 | **436** | **184** | **484** | **636** | **9 156** | **8 830** |
| Basalt 0.8.0 | 214 | 103 | 370 | 481 | 7 426 | 7 301 |
| llama.cpp b13358 | 64 | 48 | 138 | 134 | 2 584 | 2 279 |

Nibbler est devant sur Qwen4 ; le rattraper est notre [prochain travail](#là-où-nous-perdons). Sur le banc de Basalt, un client :

| | Conversation | JSON | Prose | Lire 16K | Lire 64K |
|---|---:|---:|---:|---:|---:|
| **Forge** | 144 | 320 | 116 | **8 470** | **8 174** |
| Basalt 0.11.0 (mesuré ici) | **151** | **325** | **116** | 8 298 | 7 658 |
| Basalt du 22 décembre, par [soka](https://hisoka.blog/basalt-main-vs-nosia-nano-mistral-5-nano-qwen4-muse-glimmer-benchmarks/) | 148 | 319 | 113 | 7 102 | 6 515 |

### Mistral 5 Nano 95B-A7B

| | Code, 15 tâches | Prose, 6 tâches | 4 clients | 8 clients | Lire 16K | Lire 128K |
|---|---:|---:|---:|---:|---:|---:|
| **Forge** | **150** | **133** | **209** | 276 | **4 961** | **4 588** |
| Basalt 0.11.0 (mesuré ici) | 83 | 68 | 138 | 188 | 4 886 | 4 415 |
| [Nibbler](https://github.com/HelgeMagnusKeck/Nibbler-Mistral-5-Nano) 0.4.11 | 123 |  |  |  |  |  |
| Nibbler, poids non publiés |  |  |  | **332** |  | 4 501 |

| | Conversation | JSON | Prose | Lire 16K | Lire 64K |
|---|---:|---:|---:|---:|---:|
| **Forge** | **112** | **449** | **111** | **5 080** | **4 880** |
| Basalt 0.11.0 (mesuré ici) | 75 | 360 | 74 | 4 842 | 4 604 |
| Basalt du 22 décembre, par [soka](https://hisoka.blog/basalt-main-vs-nosia-nano-mistral-5-nano-qwen4-muse-glimmer-benchmarks/) | 68 | 325 | 63 | 3 580 | 3 362 |

Forge écrit avec les matrices denses de Nano en 4 bits ; le fichier officiel de Basalt les garde en 8 bits. Les experts sont les mêmes. Une partie de l'avance vient de là, et des experts que [Nano saute](#qualité).

### Là où nous perdons

- **Qwen4 face à Nibbler** : écriture à un client comme à huit, longs textes, et premier mot d'une demande courte (210 ms contre 74).
- **Nano à huit clients**, face à Nibbler avec son fichier non publié.
- **La lecture sur Nano est au mieux une égalité** : le 22 décembre, sur notre portable, Nibbler lisait un autre texte de 16K à 5 230 jetons par seconde.
- Les lignes Qwen4 utilisent les poids officiels de NVIDIA, comme Basalt et Nibbler. Le profil `qwen4` sert Swift, une version affinée de même format.
- Les lignes de Nibbler sont le meilleur de deux passages, les nôtres un seul passage. Basalt 0.8.0 et llama.cpp ont reçu huit fois la même demande, ce qui les avantage.

Pour refaire la mesure : [`tools/appbench.py`](https://github.com/HelgeMagnusKeck/Nibbler/blob/main/tools/appbench.py) de Nibbler fonctionne avec n'importe quel serveur local.

<!-- /engines -->

<details>
<summary>Contre notre version précédente, 22 décembre</summary>

Jetons par seconde, tous clients confondus, avant → cette version, température 0. « Avant » désigne la compilation précédente de ce moteur, sur le même portable et le même jour. Mesuré le 22 décembre 2026 ; CUDA 13.5.37, chargeur de 100 W.

| | Qwen4-35B-A3B (Swift) | Mistral 5 Nano 95B | Muse Glimmer 1.5 30B |
|---|---:|---:|---:|
| Lire un texte de 16K | 7 593 → **8 097** | 4 564 → **5 046** | 3 256 → 3 231 |
| Écrire un texte libre, 1 client | 179 → 182 | 116 → 119 | 71 → 71 |
| Écrire un texte libre, plusieurs | 300 → 293 (8) | 211 → 215 (6) | 102 → 100 (4) |
| Modifier du code, 1 client | 328 → **526** | 153 → **251** | 162 → **255** |
| Modifier du code, plusieurs | 804 → **1 110** (8) | 334 → **401** (6) | 202 → **342** (4) |
| Tours d'agents rejoués | 34,3 → **30,9 s** (8) | 36,4 → **32,7 s** (6) | 30,7 → 30,8 s (4) |

Le nombre de clients est entre parenthèses. L'écart entre deux passages d'une même version est d'environ 2 % à un client, 5 % à quatre et 10 % à huit : un écart plus petit ne veut rien dire.

- « Modifier du code » : la réponse recopie l'essentiel d'un fichier fourni, le cas le plus favorable. La valeur après la flèche est la plus haute de deux passages ; [les plus basses](docs/LIMITS.md#slower-or-unchanged) sont inférieures de 6 % au plus.
- La lecture de Nano (5 046) vient d'une séance plus récente que le reste du tableau.
- Ces mesures ont été faites avec tous les experts de Nano.

</details>

### Fichiers lus par un outil

Le moteur écrit vite quand il peut recopier un texte déjà lu. Les outils des agents cassent cette copie : ils numérotent les lignes d'un fichier, ou le mettent dans du JSON. Le serveur prépare maintenant une copie propre du fichier, et le moteur s'en sert **seulement pour deviner** la suite. Le modèle ne la lit jamais, et chaque jeton deviné reste vérifié. C'est activé par défaut ; `--no-copy-sources` le coupe.

Pour vous : demander à un agent de modifier un fichier qu'il vient de lire prend moins de temps, tant que la réponse en reprend une bonne partie. Le code neuf n'est pas plus rapide.

Fichiers de 100 à 170 lignes réécrits en entier avec un renommage, un agent, en jetons par seconde, version du 22 décembre → avec copie propre. Réponse en texte :

| Fichier tel que l'agent l'a lu | Qwen4 (3 fichiers) | Mistral 5 Nano (2 fichiers) | Muse Glimmer (2 fichiers) |
|---|---:|---:|---:|
| Brut | 453 → 429 | 428 → 418 | 365 → 388 |
| Lignes numérotées | 223 → **438** | | |
| JSON et numéros (format Hermes) | 230 → **431** | 198 → **420** | 123 → **368** |

Huit agents Qwen4 à la fois, format Hermes, à froid : 381 → **547** jetons par seconde au total.

Réponse enregistrée par un appel d'outil `write_file`, deux fichiers, lecture comprise. La dernière étape permet aussi au moteur de recopier par grands pas pendant un appel d'outil :

| | Version du 22 décembre | Copie propre | + grands pas dans les appels d'outils |
|---|---:|---:|---:|
| Qwen4 | 238 | 290 | **398** |
| Mistral 5 Nano | 147 | 158 | **344** |
| Muse Glimmer | | 140 | **253** |
| Qwen4, quatre agents | | 455 | **616** |

Ce sont des mesures A/B simples sur un seul portable, pas les deux passages alternés du tableau précédent ([limites](docs/LIMITS.md#copies-from-files-read-through-tools), en anglais).

Des agents comme Pi montrent au modèle le fichier brut, puis enregistrent la réponse par un outil. Mistral 5 Nano écrit cet appel en JSON, où la copie ne se reconnaissait pas : 177 → **349** jetons par seconde (deux fichiers, température 0 ; 340 et 353 aux températures 0 et 1 lors d'une autre séance).

### Agents lancés ensemble

Une équipe d'agents partage souvent un long début : les règles, le contrat, les fichiers du projet. Jusqu'ici, chaque agent le lisait en entier. Maintenant le premier le lit et les autres recopient sa mémoire. Mistral 5 Nano, tous les agents lancés au même instant, attente avant le premier mot :

| Agents | Début commun | Avant | Maintenant |
|---:|---:|---:|---:|
| 8 | 4 900 jetons | 8,6–10,2 s | **1,6–2,7 s** |
| 16 | 11 400 jetons | 40,2 s | **3,3 s** |

Pour vérifier que la mémoire recopiée est la bonne, chaque agent devait retrouver sa propre référence cachée dans le texte commun : 72 réponses justes sur 72, jusqu'à 37 600 jetons. Qwen4 savait déjà le faire en partie.

### Vrais projets

Des jetons par seconde ne font pas un programme qui marche. Nous avons donc fait écrire des projets entiers à Mistral 5 Nano sur le portable, avec [Pi](https://github.com/earendil-works/pi).

**L'API d'une boutique.** Un modèle plus gros a écrit le contrat et 12 tâches, Nano a écrit tout le code. 34 tests d'acceptation, jamais montrés au modèle, jugent le résultat.

| | 1 : premier essai, 12 agents | 2 : consigne honnête, 12 agents | 3 : types partagés et nouveau moteur, 8 agents |
|---|---:|---:|---:|
| Durée | 9 min 00 | 5 min 29 | **4 min 19** |
| Appels au modèle | 323 | 73 | **51** |
| Jetons écrits | 112 000 | 69 000 | **57 000** |
| Tests cachés réussis | **34 sur 34** | 32 sur 34 | **34 sur 34** |

Le plus gros gain ne vient pas du moteur. Notre consigne promettait aux agents un terminal qu'ils n'avaient pas : ils relisaient leurs fichiers en boucle, 203 appels sur 323. Une consigne honnête et un petit outil `check` ont suffi. Les deux tests perdus au deuxième passage sont une seule erreur : un type partagé manquait dans le contexte d'un agent ; le troisième passage le donne à tous. Le code de ce passage, le plan et les tests cachés sont dans [examples/coffee-api](examples/coffee-api).

**Le site d'une boutique de café, une phrase au départ.** Nano l'a planifié, puis 8 agents l'ont écrit : catalogue, filtres, fiche, panier, abonnement, commande. Quatrième version, après avoir changé chaque défaut vu en contrôle automatique : 3 min 40, une erreur de compilation réparée seul.

**Plus d'agents ne va pas plus vite.** Nano écrit 250 à 270 jetons par seconde au total, à 8 agents comme à 13. Au-delà de 8, chacun attend simplement davantage.

## Qualité

Un noyau plus rapide qui change les réponses est un bug. Il y a une exception, annoncée : les experts que Nano saute. Les modèles tournent aux réglages d'échantillonnage de leurs éditeurs ; les mesures à température 0 servent à comparer les versions. Les contrôles :

| Contrôle | Résultat | Commande |
|---|---|---|
| Mêmes mots que la version précédente, température 0, un client, tous les experts | identiques sur les 9 réponses de référence, 3 par modèle | |
| Copie propre des fichiers lus, température 0 | réponses en texte identiques ; appels d'outils identiques sur Qwen4 et Muse, un caractère d'écart sur un des quatre fichiers de Nano | |
| 40 questions dont la réponse se calcule | Qwen4 40, Muse 40, Nano 39 avec tous ses experts et 36 à 37 quand il en saute (réglage par défaut) | `tools/check_answers.py` |
| 300 questions : maths, connaissances, code exécuté contre des tests, appels d'outils | Qwen4 280, Nano 276 | `tools/check_quality.py` |
| Les mêmes 300, Nano sautant des experts | 278 : 5 bonnes réponses perdues, 7 gagnées, aucune perte détectée | `tools/check_quality.py` |
| LiveCodeBench v6, Nano en effort réduit, sur les 168 problèmes notés par [une mesure indépendante](https://github.com/ErwanLorteau/mistral-5-nano-benchmarks) de l'API de Mistral | **87,5 %** ici, 88,7 % pour l'API : aucune différence détectée (p = 0,80) | |

Le saut d'experts est activé par défaut : `BASALT_MISTRAL5_ROUTE_MASS=0` les utilise tous. 300 questions ne verraient pas une perte de quelques points. Ce qui n'est pas prouvé est écrit dans [**Limites**](docs/LIMITS.md) (en anglais).

## Comment ça marche

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg">
  <img alt="Les agents appellent un serveur, qui lit les textes et écrit les réponses depuis la mémoire unifiée" src="docs/assets/architecture-light.svg" width="100%">
</picture>

Lire un texte, c'est parcourir les poids une fois pour des milliers de jetons : le calcul fixe la vitesse. Écrire les fait relire à chaque passage : la mémoire fixe la vitesse. Les changements, et les idées qui n'ont rien donné, sont dans [**Fonctionnement**](docs/HOW-IT-WORKS.md) (en anglais).

## Démarrage rapide

Il faut un RTX Spark N1X, PowerShell 7, Git, [uv](https://docs.astral.sh/uv/), CUDA 13.5 (avec `CUDA_PATH` défini, ou `-CudaRoot` passé à la compilation) et les Visual Studio Build Tools avec les outils C++ ARM64. La compilation prend environ 5 minutes.

```powershell
git clone https://github.com/Albin0903/rtx-spark-forge-v2.git
cd rtx-spark-forge-v2
pwsh scripts/prepare_engine.ps1 -Destination C:/ai/basalt
pwsh scripts/build_basalt.ps1 -Source C:/ai/basalt
pwsh scripts/serve.ps1 qwen4 -Engine C:/ai/basalt -ModelsRoot C:/ai/models
```

Les poids ne sont pas dans ce dépôt. Placez le fichier de votre profil dans le dossier des modèles avant `serve.ps1` :

| Profil | Fichier dans le dossier des modèles |
|---|---|
| `qwen4` | `swift-qwen4-basalt/Swift-Qwen4-35B-A3B-NVFP4.basalt`, chez [ukisai](https://huggingface.co/ukisai/Swift-Qwen4-35B-A3B-Basalt) |
| `mistral5-nano` | `NemoChonk-Nano-95B-A7B-Preview-MXFP4-iq4nldense.basalt`, [à convertir](docs/HOW-IT-WORKS.md#the-mistral-5-nano-file) depuis la [publication de Mistral](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview) |
| `muse-glimmer-1.5` | `Muse-Glimmer-1.5-30B-NVFP4.basalt`, chez [jesdga](https://huggingface.co/jesdga/Muse-Glimmer-1.5-Basalt) |

Le serveur répond ensuite sur `http://127.0.0.1:9950`, sur cette machine seulement.

## Brancher vos agents

Le serveur parle les API OpenAI et Anthropic, sans clé.

| Client | Réglage |
|---|---|
| Compatible OpenAI (OpenCode, Cline, Aider, Pi…) | URL de base `http://127.0.0.1:9950/v1`, clé quelconque |
| Claude Code | `$env:ANTHROPIC_BASE_URL = 'http://127.0.0.1:9950'; $env:ANTHROPIC_AUTH_TOKEN = 'local'` |

Le nom du modèle est l'`alias` de son [profil](profiles). Avec un seul modèle chargé, le serveur répond aussi à tout autre nom.

## Mesurer chez vous

Arrêtez d'abord le serveur : ces outils démarrent le leur sur le même port. Il leur faut Python 3.

```powershell
python tools/measure.py qwen4 --models-root C:/ai/models --engine C:/ai/basalt
python tools/agents.py qwen4 --models-root C:/ai/models --engine C:/ai/basalt --agents 4 8 --context 16384
python tools/check_quality.py mistral5-nano --models-root C:/ai/models --engine C:/ai/basalt
```

Donnez `--engine` deux fois à `measure.py` pour comparer deux compilations. `--trace` montre où passe le temps de la carte ; il demande NumPy et d'avoir lancé une fois `tools\gputrace\build.bat`. `check_quality.py` télécharge une fois ses questions publiques et exécute le code écrit par le modèle. Les résultats d'autres portables N1X sont bienvenus : ouvrez un ticket de mesure.

## Crédits

Le moteur est Basalt, de Jesús Gulfo et ses contributeurs. Plusieurs correctifs sont des pull requests Basalt encore ouvertes ; chacune garde son auteur. La mise en page suit [OXIL](https://github.com/zach0028/oxil), qui fait ce travail pour les Mac ; aucun code d'OXIL n'est utilisé. Tous les emprunts sont listés dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Ce dépôt est sous [licence MIT](LICENSE), comme Basalt, que les correctifs modifient.
