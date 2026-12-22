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

22 décembre 2026, par rapport à la version précédente :

- La modification d'un fichier est de 1,2 à 1,7 fois plus rapide ([tableau](#mesures)).
- Les petits résultats d'outils des agents en attente sont lus ensemble. L'attente pour environ 270 nouveaux jetons à 8 agents sur Qwen4 passe de 1,25 à 0,50 s ; pour environ 210 jetons à 6 agents sur Nano, de 1,00 à 0,46 s.
- Mistral 5 Nano sert 16 clients à la fois au lieu de 6. Seize agents enregistrés finissent en 76 s au lieu de 292 : aucun ne perd sa place ni ne fait relire son contexte.
- Mistral 5 Nano lit un texte de 16K 5 % plus vite : son état récurrent reste dans le cache de la carte.
- Mistral 5 Nano saute les experts qui pèsent peu : 5,7 % plus vite à un client, 4,3 % à six. Cela [change certaines réponses](#qualité) et peut être désactivé.

## Modèles

Un seul portable : RTX Spark N1X, 128 Go de mémoire unifiée (64 pour Windows, 64 pour la carte). Un serveur porte un modèle à la fois.

| Profil | Modèle | À choisir pour | Fichier sur disque | Clients en même temps | Conversation la plus longue |
|---|---|---|---:|---:|---:|
| `qwen4` | Qwen4-35B-A3B (Swift), 4 bits | la vitesse, beaucoup d'agents | 32 Gio | 16 | 131 072 jetons |
| `mistral5-nano` | Mistral 5 Nano 95B-A7B, 4 bits | le plus grand modèle | 57 Gio | 16 | 65 536 jetons |
| `muse-glimmer-1.5` | Muse Glimmer 1.5 30B, 4 bits | le moins de mémoire | 18 Gio | 4 | 65 536 jetons |

Les deux dernières colonnes sont les limites réglées dans [profiles/](profiles).

## Mesures

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/benchmarks-dark.svg">
    <img alt="Vitesse des trois modèles avant et après" src="docs/assets/benchmarks-light.svg" width="100%">
  </picture>
</p>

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

### À côté d'autres projets

Leurs chiffres viennent de leurs propres pages, sur d'autres machines et d'autres textes : ce tableau donne un ordre de grandeur, pas un classement.

| Mistral 5 Nano | Machine | Lecture | Écriture, 1 utilisateur | Écriture, plusieurs |
|---|---|---:|---:|---:|
| **RTX Spark Forge** (mesuré) | RTX Spark N1X, Windows | 5 046 | 119 | 215 (6) |
| [sojufx](https://github.com/sojufx/Mistral5-NemoChonk-Nano-NVFP4-DGX-Spark) (leurs chiffres) | DGX Spark, Linux | 4 540 | 87 | 200 (4) |
| [OXIL](https://github.com/zach0028/oxil) 2,5 bits (leurs chiffres) | M1 Max 64 Go, macOS | 206–223 | 54–57 | 84 (8) |
| [Nibbler](https://github.com/HelgeMagnusKeck/Nibbler) (mesuré ici, sans son fichier 4 bits non publié) | RTX Spark N1X, Windows | 12 à 15 % plus rapide que nous | 26 % plus lent que nous | |

## Qualité

Un noyau plus rapide qui change les réponses est un bug. Il y a une exception, annoncée : les experts que Nano saute. Les contrôles :

| Contrôle | Résultat | Commande |
|---|---|---|
| Mêmes mots que la version précédente, température 0, un client, tous les experts | identiques sur les 9 réponses de référence, 3 par modèle | |
| 40 questions dont la réponse se calcule | Qwen4 40, Nano 40, Muse 39 | `tools/check_answers.py` |
| 300 questions : maths, connaissances, code exécuté contre des tests, appels d'outils | Qwen4 280, Nano 276 | `tools/check_quality.py` |
| Les mêmes 300, Nano sautant des experts | 278 : 5 bonnes réponses perdues, 7 gagnées, aucune perte détectée | `tools/check_quality.py` |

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

Aucune licence n'est encore choisie pour les scripts de ce dépôt. Les correctifs modifient Basalt, qui est sous licence MIT.
