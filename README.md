# Gift Registry

A private, invite-only gift registry for families. Everyone keeps a list, everyone else can mark what they've bought, and nobody spoils the surprise.

## Features

- **Lists for every occasion:** an event for the whole family or for one person's birthday.
- **No duplicate gifts:** others can see what's been bought. The list's owner never can, and nobody but the buyer, and anyone they share spending with, sees who bought it or for how much.
- **Private totals:** see what you've spent on each person.
- **Shared spending:** a couple can see one total for both of them, without spoiling what they bought each other.
- **Strong sign-in without another account:** a one-time invite link, then a passkey.
- **Your data on your server:** encrypted backups in a single file.

See what it looks like in the [user guide](#user-guide).

## User guide

The family in these pictures is made up.

- **For everyone:** [Joining](#joining) · [Keeping your list](#keeping-your-list) · [Buying for others](#buying-for-others) · [Giving cash](#giving-cash) · [Tracking what you've spent](#tracking-what-youve-spent) · [Your account](#your-account)
- **For admins:** [People](#people) · [Events](#events) · [Backups](#backups)

### Joining

Someone in your family sends you a private link. It works once and lasts 72 hours.

1. Open it on the phone or computer you use most, and tap **Create my passkey**.
2. Follow what your device asks. It may use your face, your fingerprint or its PIN. If you use a password manager, it may offer to keep the passkey.

There's no password. Next time, sign in with the same passkey. If your link has expired, ask for a new one.

<p>
  <img src="docs/images/join.png" width="260" alt="An invitation that greets Nora by name, with a button to create a passkey">
  <img src="docs/images/events.png" width="260" alt="The Events page, with a birthday and a winter holiday">
</p>

### Keeping your list

1. On **Events**, open an event, then **Your list**.
2. Tap **Add a gift**. Only the name is required. You can also add a description, link, price and comment.
3. Use the arrows to put your favorites first, or **Edit** to change or remove a gift.

You'll never see whether something has been bought, so it's safe to change your list at any time. If you change or remove a gift that someone already bought, they're told and you aren't.

<p>
  <img src="docs/images/your-list.png" width="260" alt="Nora’s own list, with prices and buttons to edit and reorder">
  <img src="docs/images/add-a-gift.png" width="260" alt="The form for adding a gift, with a name, description, link, price and comment">
</p>

### Importing or exporting your list

You can save your list as a file, or bring gifts in from one. It's handy for moving your list to another event, such as when you didn't get everything you hoped for. Export it from the first event, import it into the second, and leave out anything you no longer want.

1. Open your list, then tap **Import or export**.
2. To export, tap **Download list** or **Copy list**. It includes every change you've made, but the file isn't encrypted, so be careful who you share it with.
3. To import, paste the list or choose its file, then tap **Review gifts**.
4. Check what was found. New gifts are ticked. Gifts that are already on your list aren't, and anything that might be a repeat is shown next to the gift it looks like.
5. Tap **Add** to put the ticked gifts at the end of your list. You can edit them like any others.

Importing only adds gifts. It never changes or removes what's already there, and nothing is saved until you tap **Add**.

**If your list is in a document,** your own AI chat can convert it, such as Gemini, ChatGPT or Claude.

1. On the same page, tap **Copy instructions**.
2. Paste them into the AI chat, and attach your document.
3. Copy the AI's whole answer, paste it under **List to import**, and review it as above. AI makes mistakes, so check the details and links.

The app never contacts an AI itself, but the service you choose will see your document and the names of the gifts already on your list. Take out anything private first.

If links go missing, they were probably hidden behind words. In Google Docs on a computer, choose **File > Download > Markdown (.md)** and attach that file instead.

<p>
  <img src="docs/images/ai-instructions.png" width="260" alt="The import page, with steps for converting a document using an AI chat and a button to copy instructions">
  <img src="docs/images/import.png" width="260" alt="Reviewing an import, with one possible repeat shown next to the gift it looks like, and two new gifts">
</p>

<details>
<summary>The file format, if you'd like to write a list yourself</summary>

It's a JSON file. Each gift needs only a `name`, and a list can have up to 200.

```json
{
  "format": "gift-registry-list",
  "version": 1,
  "gifts": [
    {
      "name": "Stoneware mug",
      "description": "The big one, in blue or green",
      "link": "https://shop.example/mug",
      "price": 32,
      "comment": "Not the red one"
    },
    { "name": "Wool hiking socks" }
  ]
}
```

</details>

### Buying for others

1. Open an event, then someone's list.
2. When you buy something, tap **Mark as bought** so nobody else gets the same gift. You can add what you paid then, or later with **Add price**. Once it's saved, you'll see **You paid** and the amount. **Edit price** changes it.
3. If you change your mind, tap **Undo**.

Others see **Already bought**, but not by whom or for how much. The list's owner sees nothing at all.

### Giving cash

You can also give someone money, or promise to pay for something that isn't on their list, such as a haircut or a day out.

1. Open their list and tap **Add a cash gift** at the bottom. It works even if their list is empty.
2. Enter the amount, and what it's for if you like. If it's for several things, put them all in the note.
3. Tap **Edit** to change it later, or **Remove** to take it back.

You can give each person one cash gift per event. It counts toward what you've spent on them. The person it's for never sees it, and neither does anyone else except someone you share spending with.

<p>
  <img src="docs/images/add-cash.png" width="260" alt="The form for a cash gift for Nora, with an amount and a note about what it’s for">
  <img src="docs/images/cash-gift.png" width="260" alt="The end of Nora’s list as Sam sees it, with a $40 cash gift and its note">
</p>

### Tracking what you've spent

**Shopping** shows what you've bought for each person, any cash you're giving them, and what it adds up to. Gifts without a price don't count toward the total.

If you share spending with someone, such as your spouse, you each see one total for both of you. You also see what the other bought or gave, except gifts for you. Those stay secret, and nothing hints at them. An admin sets this up.

<p>
  <img src="docs/images/buying.png" width="260" alt="Nora’s list as Sam sees it: one gift Sam bought, one Robin bought and one bought by someone else">
  <img src="docs/images/shopping.png" width="260" alt="The Shopping page, with gifts, cash and totals for Nora and Theo">
</p>

### Your account

On **Account** you can:

- **Add a passkey** for another device, so you can still get in if you lose one.
- **Remove a passkey** you no longer use. This also signs out your other devices.
- **Sign out,** on this device or on all your others.

If you can't sign in at all, ask an admin for a new link.

### People

Admins have an **Admin** page. Being an admin never shows you who bought what.

- **Add someone:** tap **Add a person**, then send them the link privately. Whoever opens it first can join as that person.
- **Replace a lost device or an expired link:** open the person and tap **Create a new link**. Their old passkeys stop working right away.
- **Share spending:** choose the other person under **Shares spending with**. It works both ways.
- **Turn an account off:** the person can't sign in and their lists are hidden, but nothing is deleted. You can turn it back on later.

It's a good idea to have two admins, so one can help if the other gets locked out.

<p>
  <img src="docs/images/admin.png" width="260" alt="The Admin page, listing events and people">
  <img src="docs/images/add-a-person.png" width="260" alt="The form for adding a person, with a choice of who they share spending with">
</p>

### Events

- **Add one:** tap **Add an event**, then choose a date, a wrapping paper and who has a list. Choose **Everyone** for a holiday, or **Only certain people** for a birthday.
- **Archive it when it's over:** everyone can still look back at it, but nothing can change until you reopen it.
- **Delete a test or a mistake:** open the event and tap **Delete event**. This removes everyone's lists for it, along with any record of what people bought or gave. You can't undo it.

<p>
  <img src="docs/images/delete-an-event.png" width="260" alt="An event’s settings, with the warning shown before it is deleted">
</p>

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

## Updating

1. On the Admin page, download a [backup](#backups). An update can change the database, and an older version can't open it afterwards.
2. If you cloned this repository, run `git pull` to get any changes to the setup files.
3. Download the latest release and restart:

   ```bash
   docker compose pull
   docker compose up -d --wait
   ```

The number next to the name at the top of the site shows which version is running. Nothing updates by itself, not even when the server restarts.

To choose a version yourself, set `APP_VERSION` in `.env` to one from the [releases page](https://github.com/padolph/gift-registry/releases), such as `v0.4.0`, and run the same commands. If you go back to a version from before a database change, start with an empty data volume and restore a backup made with that version or an older one.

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
