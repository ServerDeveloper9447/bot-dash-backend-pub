# Power Guilds Web Dashboard Backend

> **⚠️ DEPRECATION NOTICE ⚠️**
>
> The Power Guilds bot, along with the entire platform it was built for, was officially shut down on **December 19, 2025**. 
>
> This repository is archived and provided as-is for educational and archival purposes. No setup or installation guide will be provided. Users who wish to run or utilize this code must understand the codebase themselves and are expected to rewrite or adapt it to their own needs and target platforms.

This repository contains the legacy backend for the **Power Guilds** bot's web dashboard. It provided a RESTful API to manage server settings, user information, and various bot modules.

## 🚀 Features

- **OAuth Integration**: Securely authenticated users using OAuth via `cardboard.js`.
- **Server Management**: Fetched and updated guild-specific settings, including prefixes, log channels, and active modules.
- **Module Control**: Enabled or disabled bot features like Fun, Moderation, Anime, and Image modules.
- **Security & Anti-Bot**: 
  - Rate limiting via `express-rate-limit`.
  - Cloudflare Turnstile verification for sensitive operations (e.g., Gatekeeper verification).
  - Honeypot routes (`/.env`, `/.git/config`, etc.) to troll automated scanners and scrapers.
- **High Performance**: Built on [Bun](https://bun.sh) and architected to spawn multiple worker processes based on CPU concurrency.

## 🛠️ Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **Framework**: [Express 5](https://expressjs.com) (TypeScript)
- **Database**: [MongoDB](https://www.mongodb.com)
- **Auth**: [cardboard.js](https://github.com/cardboard-ink/cardboard.js)
- **Validation**: [Zod](https://zod.dev)

## 🔌 API Overview

### Authentication
Most `/api/*` endpoints required an `Authorization` header with a valid OAuth token.

### Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Health check. |
| `GET` | `/users/@me` | Get current authenticated user info. |
| `GET` | `/users/@me/guilds` | Get guilds owned by the current user. |
| `GET` | `/guilds/:id` | Get specific guild info and enabled features. |
| `GET` | `/guilds/:id/settings` | Get guild prefix, log channel, and modules status. |
| `PATCH` | `/guilds/:id/settings` | Update guild prefix and log channel. |
| `PATCH` | `/guilds/:id/modules` | Toggle bot modules (Fun, Moderation, etc.). |

## 🛡️ Security

The backend included several built-in protections:
- **Rate Limiting**: 1200 requests per 10 minutes.
- **Bot Countermeasures**: Automated tools attempting to access sensitive files like `.env` or `.git` received fake data or "polite" messages.
- **Turnstile**: Required for user verification in the Gatekeeper system.

## 📄 License

[MIT](LICENSE)