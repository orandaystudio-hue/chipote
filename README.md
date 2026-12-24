# Chipote

Peleas de muñecos de papel con física real, para la tele. Cada celular es un control: se conecta escaneando el QR. Hasta 6 jugadores.

- `index.html`: la tele. `control.html`: el celular.
- `js/sim.js` y `js/maps.js`: física, rivales y escenarios. `js/view.js` y `js/doll.js`: gráficos. `js/net.js`: conexión.
- `node test.mjs` simula peleas completas sin gráficos.

Librerías: three.js, Rapier, PeerJS y qrcode-generator (MIT), cada una con su licencia.
