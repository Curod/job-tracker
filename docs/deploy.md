# Deploying

The whole app runs with Docker Compose on one small Linux server. Caddy, inside the `web` container, serves the frontend, forwards `/api/*` to the API, and gets an HTTPS certificate from Let's Encrypt by itself.

## What you need

- A Linux server with 2 GB RAM and Docker installed. Any provider works (Hetzner, DigitalOcean, Oracle Cloud's free tier, AWS Lightsail).
- A domain or subdomain, for example `jobs.yourname.dev`, with a DNS **A record** pointing to the server's IP address.
- Ports 80 and 443 open in the server's firewall.

## Steps

1. **Get the code on the server**

   ```bash
   git clone https://github.com/Curod/job-tracker.git
   cd job-tracker
   cp .env.example .env
   ```

2. **Fill in `.env` for production**

   ```env
   POSTGRES_PASSWORD=<openssl rand -hex 16>
   AI_SERVICE_TOKEN=<openssl rand -hex 32>
   ANTHROPIC_API_KEY=<optional, from console.anthropic.com>

   COOKIE_SECURE=true
   APP_ORIGIN=https://jobs.yourname.dev

   SITE_ADDRESS=jobs.yourname.dev
   HTTP_PORT=80
   HTTPS_PORT=443
   ```

   `DATABASE_URL`, `TEST_DATABASE_URL` and `AI_SERVICE_URL` are only for running on your own machine; Docker builds its own internal URLs.

3. **Start it**

   ```bash
   docker compose --profile app up -d --build
   docker compose ps          # all services "running", api and db "healthy"
   ```

   The API applies database migrations every time it starts, before it accepts requests.

4. **Check it:** open `https://jobs.yourname.dev`, create an account, add an application.

## Updating

```bash
git pull
docker compose --profile app up -d --build
```

## Backups

The data lives in the `db-data` Docker volume. A nightly dump, for example from cron:

```bash
docker compose exec -T db pg_dump -U jobtracker jobtracker | gzip > backup-$(date +%F).sql.gz
```

Keep copies off the server too.

## Notes

- PostgreSQL is only published on `127.0.0.1`, so it can't be reached from the internet.
- Sign-up is open to anyone who finds the site. For a personal deployment, that's fine; rate limiting stops password guessing and sign-up floods, and every user only ever sees their own data.
- AI calls cost money per request. Each user is limited to 30 AI requests an hour (`AI_RATE_LIMIT`), and you can set a spending limit in the Anthropic console.
