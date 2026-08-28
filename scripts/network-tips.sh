#!/usr/bin/env bash
# Shared troubleshooting text for "the QR opens but the phone page loads
# forever". Sourced by dev-start.sh and docker-demo.sh. This is almost never
# a Music Room bug once the URL loads fine from this Mac's own browser: the
# request never reaches this machine at all, so the phone just waits until
# it times out. Bad. The four causes below cover ~all real cases.
print_network_tips() {
  echo "==> Le QR s'affiche mais la page charge indéfiniment / plante sur le téléphone ?"
  echo "    Ce n'est presque jamais un bug de l'appli — la requête n'arrive même"
  echo "    pas jusqu'à ce Mac, donc le téléphone attend jusqu'au timeout. Vérifie :"
  echo ""
  echo "    1) MÊME Wi-Fi : le téléphone et ce Mac doivent être sur le même"
  echo "       réseau (pas 'invité', pas eduroam, pas un réseau isolé)."
  echo "    2) Relais privé iCloud (iPhone) : Réglages > Wi-Fi > (i) à côté du"
  echo "       réseau > Relais privé sur ce réseau > DÉSACTIVER. Le relais privé"
  echo "       route Safari via les serveurs Apple, qui ne peuvent pas joindre"
  echo "       une IP locale (192.168.x.x) → c'est EXACTEMENT le symptôme"
  echo "       'ça charge à l'infini'."
  echo "    3) VPN / bloqueur de pub sur le téléphone (VPN perso, MDM pro,"
  echo "       AdGuard, NextDNS, 1.1.1.1…) → désactive-le, il envoie aussi le"
  echo "       trafic local ailleurs."
  echo "    4) Wi-Fi avec isolation client (hôtels, certains bureaux/écoles) :"
  echo "       les appareils ne se voient pas entre eux même connectés au même"
  echo "       SSID. Solution de secours : active le partage de connexion du"
  echo "       téléphone, connecte CE MAC dessus, relance la commande."
  echo ""
}
