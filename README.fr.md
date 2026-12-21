# RTX Spark Forge

[English](README.md)

Une seule version de [Basalt](https://github.com/jesdga95/basalt) pour trois modèles locaux sur un **portable NVIDIA RTX Spark N1X sous Windows 11 ARM64** : Qwen4-35B-A3B, Mistral 5 Nano (95B-A7B) et Muse Glimmer 1.5 30B. Le moteur est Basalt à un commit fixé, plus une courte série de correctifs ; les modèles ne diffèrent que par leur profil.

Mesuré le 22 décembre 2026 (128 Go de mémoire unifiée, CUDA 13.5.37), en alternant ancien et nouveau moteur sur les mêmes textes. Débit total de tous les clients, en jetons par seconde :

| Mistral 5 Nano | Avant | Cette version | |
|---|---:|---:|---:|
| Lecture d'un texte de 16K | 3274 | 3307 | +1 % |
| 1 client | 96,5 | 104,4 | **+8 %** |
| 4 clients | 120,5 | 156,0 | **+29 %** |
| 6 clients | 138,6 | 192,0 | **+39 %** |

Muse Glimmer 1.5 lit les textes 4,5 % plus vite et génère à la même vitesse. Qwen4 ne change pas : les écarts, de l'ordre de 1 %, sont du bruit.

La génération est limitée par la bande passante de la mémoire (266 à 275 Go/s mesurés). Les gains viennent donc de deux endroits où Mistral 5 Nano lisait trop d'octets : la projection « down » des experts, dont la carte ne lit plus que les colonnes utiles, et les matrices denses IQ4_NL, lues une seule fois pour jusqu'à 32 colonnes.

Installation, fichiers de modèles, outils de mesure et crédits : voir le [README anglais](README.md).
