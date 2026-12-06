# Entrenador de Blackjack

[![Live](https://img.shields.io/badge/live-entrenador--blackjack.vercel.app-22d3ee?style=flat-square)](https://entrenador-blackjack.vercel.app)
![Tests](https://img.shields.io/badge/tests-126%20passing-3dba7a?style=flat-square)
![No dependencies](https://img.shields.io/badge/dependencies-none-lightgrey?style=flat-square)

A browser trainer for blackjack **basic strategy** and **Hi-Lo card counting**, in Spanish. Everything runs in the page: no accounts, no server, and your stats stay in your browser.

**Live:** [entrenador-blackjack.vercel.app](https://entrenador-blackjack.vercel.app)

![Screenshot](docs/screenshot.png)

## Modes

- **Conteo rápido:** cards go by at the speed you choose and you keep the running count.
- **Estrategia básica:** practice the right move for each hand.
- **Mesa completa:** play full hands.
- **Cómo funciona / Estadísticas:** the rules explained and your progress.

Table rules used: 8 decks, dealer stands on soft 17, double after split allowed, no surrender, cut card at 50%.

## Run it

Open `index.html` in a browser, or serve the folder with any static server.

## Tests

The game logic (`_logica.js`) has its own test script:

```bash
node probar-logica.js
```

## Author

Felix Masera, Mendoza, Argentina. [GitHub](https://github.com/felixmasera)
