# État des proxys

Vérification du 2026-12-06 avec `node scripts/verifier-proxys.mjs --https` : 114 établissements répondent, 1 injoignables (sur 115).

Le script appelle seulement la page de connexion de chaque proxy, sans suivre les redirections et sans jamais se connecter.
« Répond » : 200, 30x, 401, 403 (ou un autre code 4xx) ; « injoignable » : erreur DNS, refus, délai dépassé, 404 ou 5xx.
Un proxy injoignable peut n’être accessible que depuis le réseau de l’établissement : vérifiez avant de le retirer.

## Injoignables

| Établissement | Adresse appelée | Résultat |
|---|---|---|
| INSA Lyon (`insa-lyon`) | https://docelec.insa-lyon.fr/login | délai dépassé |

## Certificats à vérifier

Le serveur répond, mais Node.js refuse son certificat. Chrome complète en général une chaîne incomplète ; un certificat expiré, lui, affiche un avertissement.

| Établissement | Adresse appelée | Détail |
|---|---|---|
| Université de Picardie Jules Verne (`upjv`) | https://merlin.u-picardie.fr/login | chaîne de certificat incomplète |
| Université Côte d'Azur (`univ-cotedazur`) | https://proxy.unice.fr/login | chaîne de certificat incomplète |
| Université d'Orléans (`univ-orleans`) | https://ezproxy.univ-orleans.fr/login | chaîne de certificat incomplète |
| Université de Poitiers (`univ-poitiers`) | https://ressources.univ-poitiers.fr/login | chaîne de certificat incomplète |
| Avignon Université (`univ-avignon`) | https://buproxy2.univ-avignon.fr/login | chaîne de certificat incomplète |
| Université Bordeaux Montaigne (`u-bordeaux-montaigne`) | https://ezproxy.u-bordeaux-montaigne.fr/login | chaîne de certificat incomplète |
| Université Catholique de l'Ouest (`uco`) | https://srvext.uco.fr/login | chaîne de certificat incomplète |
| CY Cergy Paris Université (`cyu`) | https://bibdocs.u-cergy.fr/login | chaîne de certificat incomplète |
| Université de Haute-Alsace (`uha`) | https://scd-proxy.uha.fr/login | chaîne de certificat incomplète |
| Université du Littoral Côte d'Opale (`univ-littoral`) | https://ezproxy.univ-littoral.fr/login | chaîne de certificat incomplète |
| Université Lumière Lyon 2 (`lyon2`) | https://bibelec.univ-lyon2.fr/login | chaîne de certificat incomplète |
| Université de la Nouvelle-Calédonie (`univ-nc`) | https://proxy.univ-nc.nc/login | chaîne de certificat incomplète |
| Université PSL (`psl`) | https://portail.psl.eu/login | chaîne de certificat incomplète |
| École normale supérieure (Ulm) (`ens-ulm`) | https://proxy.rubens.ens.fr/login | chaîne de certificat incomplète |

## Passés en https lors de cette vérification

La version https répond avec un certificat valide : le modèle a été réécrit dans la liste.

- Université Marie et Louis Pasteur (ex-Franche-Comté) (`umlp`)
- Université de Bretagne Occidentale (`ubo`)
- Université de Caen Normandie (`unicaen`)
- Université Claude Bernard Lyon 1 (`lyon1`)
- Université Côte d'Azur (`univ-cotedazur`) — certificat accepté par Chrome (chaîne incomplète pour Node.js)
- Université de Poitiers (`univ-poitiers`) — certificat accepté par Chrome (chaîne incomplète pour Node.js)
- Université de Rouen Normandie (`univ-rouen`)
- Université de Strasbourg (`unistra`)
- Université d'Artois (`univ-artois`)
- Université Bretagne Sud (`univ-ubs`)
- Université Le Havre Normandie (`univ-lehavre`)
- Université Lumière Lyon 2 (`lyon2`) — certificat accepté par Chrome (chaîne incomplète pour Node.js)
- Université Jean Moulin Lyon 3 (`lyon3`)
- Université Sorbonne Nouvelle (`paris3`)
- Université Paris Nanterre (`parisnanterre`)
- Université Polytechnique Hauts-de-France (`uphf`)
- INSA Rennes (`insa-rennes`)
- Télécom SudParis / Institut Mines-Télécom Business School (`imt-bs`)
- Sciences Po Bordeaux (`scpo-bordeaux`)
- Sciences Po Lyon (`scpo-lyon`)
- Sciences Po Grenoble (`scpo-grenoble`)
- HEC Paris (`hec`)
- CNRS – Sciences biologiques (BibCnrs INSB) (`cnrs-insb`)
- CNRS – Sciences humaines et sociales (BibCnrs INSHS) (`cnrs-inshs`)
- CNRS – Écologie et environnement (BibCnrs INEE) (`cnrs-inee`)
- CNRS – Physique (BibCnrs INP) (`cnrs-inp`)
- CNRS – Ingénierie et systèmes (BibCnrs INSIS) (`cnrs-insis`)
- CNRS – Sciences de l’Univers (BibCnrs INSU) (`cnrs-insu`)
- CNRS – Physique nucléaire et des particules (BibCnrs IN2P3) (`cnrs-in2p3`)
- Bibliothèque Sainte-Geneviève (`bsg`)

## Proxys restés en http

Chrome essaie d’abord https et affiche un avertissement pleine page quand un site n’existe qu’en http.
Ces établissements portent `httpOnly: true` et une note pour l’utilisateur.

| Établissement | Version https |
|---|---|
| Université de Toulon (`univ-tln`) | ERR_SSL_WRONG_VERSION_NUMBER |
| Observatoire de Paris – PSL (`obspm`) | certificat expiré |

## Tous les établissements

| Établissement | Système | Statut | Code |
|---|---|---|---|
| Université de Bordeaux | EZproxy | répond | 302 |
| Aix-Marseille Université | EZproxy | répond | 302 |
| Université de Picardie Jules Verne | EZproxy | répond | chaîne de certificat incomplète |
| Université d'Angers | EZproxy | répond | 302 |
| Université des Antilles | OpenAthens | répond | 200 |
| Université Marie et Louis Pasteur (ex-Franche-Comté) | EZproxy | répond | 200 |
| Université de Bretagne Occidentale | EZproxy | répond | 302 |
| Université de Caen Normandie | EZproxy | répond | 302 |
| Université Clermont Auvergne | EZproxy | répond | 200 |
| Université Bourgogne Europe (ex-Université de Bourgogne) | EZproxy | répond | 302 |
| Université Grenoble Alpes | EZproxy | répond | 200 |
| Université de Lille | EZproxy | répond | 302 |
| Université Catholique de Lille | EZproxy | répond | 302 |
| Université de Limoges | EZproxy | répond | 302 |
| Université Claude Bernard Lyon 1 | EZproxy | répond | 302 |
| Université de Montpellier | EZproxy | répond | 200 |
| Université de Lorraine | EZproxy | répond | 302 |
| Nantes Université | EZproxy | répond | 200 |
| Université Côte d'Azur | EZproxy | répond | chaîne de certificat incomplète |
| Université d'Orléans | EZproxy | répond | chaîne de certificat incomplète |
| Université Paris Cité | EZproxy | répond | 302 |
| Sorbonne Université | EZproxy | répond | 302 |
| Université Paris-Saclay | EZproxy | répond | 302 |
| Université de Versailles Saint-Quentin-en-Yvelines | EZproxy | répond | 302 |
| Université Paris-Est Créteil | EZproxy | répond | 200 |
| Université Sorbonne Paris Nord | EZproxy | répond | 302 |
| Université de Poitiers | EZproxy | répond | chaîne de certificat incomplète |
| Université de Reims Champagne-Ardenne | EZproxy | répond | 302 |
| Université de Rennes | EZproxy | répond | 302 |
| Université de La Réunion | EZproxy | répond | 302 |
| Université de Rouen Normandie | EZproxy | répond | 302 |
| Université Jean Monnet Saint-Étienne | EZproxy | répond | 200 |
| Université de Strasbourg | EZproxy | répond | 200 |
| Université de Toulouse (ex-Toulouse III Paul Sabatier) | EZproxy | répond | 302 |
| Université de Tours | EZproxy | répond | 302 |
| Université d'Artois | EZproxy | répond | 200 |
| Avignon Université | EZproxy | répond | chaîne de certificat incomplète |
| Université Bordeaux Montaigne | EZproxy | répond | chaîne de certificat incomplète |
| Université Bretagne Sud | EZproxy | répond | 302 |
| Université Catholique de l'Ouest | EZproxy | répond | chaîne de certificat incomplète |
| CY Cergy Paris Université | EZproxy | répond | chaîne de certificat incomplète |
| Université d'Évry Paris-Saclay | EZproxy | répond | 302 |
| Université Gustave Eiffel | EZproxy | répond | 302 |
| Université de Haute-Alsace | EZproxy | répond | chaîne de certificat incomplète |
| Université Le Havre Normandie | EZproxy | répond | 302 |
| Le Mans Université | EZproxy | répond | 302 |
| Université du Littoral Côte d'Opale | EZproxy | répond | chaîne de certificat incomplète |
| Université Lumière Lyon 2 | EZproxy | répond | chaîne de certificat incomplète |
| Université Jean Moulin Lyon 3 | EZproxy | répond | 302 |
| Université Paul-Valéry Montpellier 3 | EZproxy | répond | 302 |
| Université de Nîmes | EZproxy | répond | 302 |
| Université de la Nouvelle-Calédonie | EZproxy | répond | chaîne de certificat incomplète |
| Université Paris 1 Panthéon-Sorbonne | EZproxy | répond | 200 |
| Université Paris-Panthéon-Assas | EZproxy | répond | 302 |
| Université Sorbonne Nouvelle | EZproxy | répond | 302 |
| Université Paris 8 | EZproxy | répond | 302 |
| Université Paris Nanterre | EZproxy | répond | 302 |
| Université de Pau et des Pays de l'Adour | EZproxy | répond | 302 |
| Université de Perpignan Via Domitia | EZproxy | répond | 302 |
| Université de la Polynésie française | EZproxy | répond | 302 |
| Université PSL | EZproxy | répond | chaîne de certificat incomplète |
| Université Rennes 2 | EZproxy | répond | 200 |
| La Rochelle Université | EZproxy | répond | 302 |
| Université Savoie Mont Blanc | EZproxy | répond | 302 |
| Université de Toulon | EZproxy | répond | 302 |
| Université Toulouse Capitole | EZproxy | répond | 302 |
| Université Toulouse Jean Jaurès | EZproxy | répond | 302 |
| INU Champollion | EZproxy | répond | 302 |
| Université Polytechnique Hauts-de-France | EZproxy | répond | 302 |
| Université de technologie de Belfort-Montbéliard | EZproxy | répond | 200 |
| Université de technologie de Compiègne | EZproxy | répond | 302 |
| Université de technologie de Troyes | EZproxy | répond | 302 |
| Université de technologie Tarbes Occitanie Pyrénées | EZproxy | répond | 302 |
| EHESP (École des hautes études en santé publique) | EZproxy | répond | 200 |
| VetAgro Sup | EZproxy | répond | 302 |
| École normale supérieure (Ulm) | EZproxy | répond | chaîne de certificat incomplète |
| ENS de Lyon (Bibliothèque Diderot) | EZproxy | répond | 200 |
| Conservatoire national des arts et métiers | EZproxy | répond | 200 |
| Humathèque Campus Condorcet | EZproxy | répond | 200 |
| Arts et Métiers (ENSAM) | EZproxy | répond | 200 |
| École nationale des ponts et chaussées | EZproxy | répond | 302 |
| École Centrale de Lyon | EZproxy | répond | 302 |
| INSA Lyon | EZproxy | injoignable | délai dépassé |
| INSA Rennes | EZproxy | répond | 302 |
| INSA Toulouse | EZproxy | répond | 302 |
| Toulouse INP (et ENVT) | EZproxy | répond | 302 |
| ISAE-SUPAERO | EZproxy | répond | 302 |
| École nationale de l'aviation civile | EZproxy | répond | 302 |
| IMT Mines Albi | EZproxy | répond | 302 |
| École nationale supérieure d'architecture de Toulouse | EZproxy | répond | 302 |
| Télécom SudParis / Institut Mines-Télécom Business School | EZproxy | répond | 302 |
| Sciences Po Bordeaux | EZproxy | répond | 302 |
| Sciences Po Lyon | EZproxy | répond | 302 |
| Sciences Po Grenoble | EZproxy | répond | 302 |
| Sciences Po (Paris) | EZproxy | répond | 200 |
| HEC Paris | EZproxy | répond | 200 |
| ESSEC | EZproxy | répond | 302 |
| ESCP Business School | EZproxy | répond | 200 |
| emlyon business school | EZproxy | répond | 302 |
| KEDGE Business School | EZproxy | répond | 200 |
| NEOMA Business School | EZproxy | répond | 200 |
| Rennes School of Business | EZproxy | répond | 200 |
| TBS Education | EZproxy | répond | 200 |
| CNRS – Sciences biologiques (BibCnrs INSB) | EZproxy | répond | 302 |
| CNRS – Sciences humaines et sociales (BibCnrs INSHS) | EZproxy | répond | 302 |
| CNRS – Écologie et environnement (BibCnrs INEE) | EZproxy | répond | 302 |
| CNRS – Physique (BibCnrs INP) | EZproxy | répond | 302 |
| CNRS – Ingénierie et systèmes (BibCnrs INSIS) | EZproxy | répond | 302 |
| CNRS – Sciences de l’Univers (BibCnrs INSU) | EZproxy | répond | 302 |
| CNRS – Physique nucléaire et des particules (BibCnrs IN2P3) | EZproxy | répond | 302 |
| Observatoire de Paris – PSL | EZproxy | répond | 302 |
| Bibliothèque nationale de France (titulaires d’un Pass) | EZproxy | répond | 200 |
| Bibliothèque publique d'information (Centre Pompidou) | EZproxy | répond | 200 |
| Bibliothèque nationale et universitaire de Strasbourg | EZproxy | répond | 302 |
| Bibliothèque Sainte-Geneviève | EZproxy | répond | 302 |
