# Gift Registry

A private, invite-only gift registry for families. Everyone keeps a list, everyone else can mark what they've bought, and nobody spoils the surprise.

## Features

- **Lists for every occasion:** an event for the whole family or for one person's birthday.
- **No duplicate gifts:** others can see what's been bought. The list's owner never can, and nobody but the buyer, and anyone they share spending with, sees who bought it or for how much.
- **Private totals:** see what you've spent on each person.
- **Shared spending:** a couple can see one total for both of them, without spoiling what they bought each other.
- **Strong sign-in without another account:** a one-time invite link, then a passkey.
- **Your data on your server:** encrypted backups in a single file.

## Running it

You need a server with Docker and a domain name that points to it, with ports 80 and 443 open.

```bash
cp .env.sample .env
```

Set `SITE_ADDRESS` in `.env` to your domain, then start it:

```bash
docker compose up -d
```

Caddy gets a Let's Encrypt certificate and renews it.

### At home, without opening any ports

You can use a [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/) instead, if your domain's DNS is on Cloudflare. A free account is enough. Cloudflare can read the traffic that passes through it, including gift lists.

1. In the Cloudflare dashboard, create a tunnel and copy its token.
2. In `.env`, set `SITE_ADDRESS` and remove the `#` from `COMPOSE_FILE` and `TUNNEL_TOKEN`. Paste the token there, and run `chmod 600 .env`.
3. Run `docker compose up -d`.
4. Give the tunnel a public hostname that matches `SITE_ADDRESS`, with the service `http://caddy:80`.
5. Turn on **Always Use HTTPS** for the domain. Leave off anything that adds scripts to pages, such as Rocket Loader and Email Address Obfuscation, because the app blocks them.

### The first admin

Create the first admin with a name of your choice. The command prints a private link that works once. Open it on your phone or computer to create your passkey:

```bash
docker compose exec app node admin-link.mjs "Sam"
```

Then use the Admin page to add your family and send each person their own link.

If an admin ever loses every device, run the same command with their name. It turns off their old passkeys and prints a new link.

## Backups

On the Admin page, an admin can download everything as one encrypted file and restore it later, on the same server or a new one. Keep the file and its passphrase somewhere other than the server. If you move to a new server, keep the same address, because passkeys only work on the address where they were made.

On a new server, create an admin with `admin-link.mjs` as above, sign in and restore the file. Everyone's passkeys then work as before.

The server also makes a copy every day and keeps the last 14, which helps with mistakes but not with a lost server. These copies are not encrypted, so protect the server's disk.

## Trying it out

To try the current source on your own computer, set `SITE_ADDRESS=localhost` and run the command below. Your browser will warn about the certificate, because it comes from a local authority.

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up --build
```

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
