# Dice Royale

Provably fair dice gambling game with a built-in strategy admin console. The core game is a five-dice, two-reroll format with configurable payouts and a Markov strategy analyzer for exact RTP and house-edge calculation.

## Features

- Provably fair rolls with server seed commitment and client seed control
- Dice hold and reroll gameplay with live hand evaluation
- Strategy admin panel for exact RTP, house edge, and optimal holds
- Monte Carlo validation for win-rate distribution

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3300` for the game. Admin console is at `http://localhost:3300/admin`.

## Admin Access

Set an admin token before starting the dev server:

```bash
export ADMIN_TOKEN="your-secret-token"
```

The admin page uses a signed cookie session tied to `ADMIN_TOKEN`. Replace with real auth for production.

## Provably Fair

Each round commits a `serverSeedHash` before any dice are rolled. After the player stands, the server seed is revealed so players can verify each roll with:

- `serverSeed`
- `clientSeed`
- `nonce` (roll index)

The UI includes a verifier that recomputes dice values and checks the hash.

## Notes

- The current implementation stores rounds in memory. For production, move the round store to Redis or a database.
- Balancing house edge should be validated with the admin Markov analyzer after any payout changes.
- Gambling products are regulated; ensure compliance with local laws, KYC/AML, and responsible gaming requirements.
