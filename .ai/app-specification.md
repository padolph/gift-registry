# App Specification: Family Gift Registry

A private, invite-only web app. Family members keep gift lists for an event, and
other members mark what they have bought so nobody buys the same gift twice.

## Vocabulary
* **User:** someone with an account. A user may also be an **admin**.
* **Event:** an occasion such as a holiday or a birthday.
* **List owner:** a user who is allowed to have a list in an event.
* **Item:** one row on an owner's list.
* **Purchase:** the record that a user bought an item, with an optional price paid.
* **Buyer:** the user who made a purchase.
* **Cash gift:** money, or a promise to pay for something, that a user gives a list owner. It has an amount and an optional note, and is never on the list itself.
* **Partner:** the one other user someone shares spending with, such as a spouse.

## Visibility Rules (CRITICAL)
Surprises are the point of the app. A leak here is a security bug.

| Viewer | May receive |
|---|---|
| List owner | Their own items. Never any purchase status, cash gift, count, timestamp or hint. |
| Other users | Items, and whether each one is bought. Never the buyer, the price paid, or that a cash gift exists. |
| Buyer | Also their own purchases, prices paid, cash gifts and totals. |
| Partner of the buyer | Also the buyer's purchases, prices paid and cash gifts, except those for the partner themselves. |
| Admin | Exactly what they would receive as an ordinary user. Never more. |

1. **Omit, never hide.** Data a viewer may not see must not be in the response at all, including Server Component payloads, Server Action results, error messages and logs.
2. **One gateway.** Every read of items, purchases or cash gifts goes through the shared visibility module. Pages and actions must not query those tables directly.
3. **No side channels.** Owners must not be able to infer a purchase from ordering, updated times, counts, error text or a refused edit or delete.
4. **Partners keep surprises too.** Someone never receives anything about gifts for themselves from their partner's spending: no total, count, missing row or hint that something is left out. Explanations on the screen must read the same whether or not such a gift exists.
5. **Prove it.** Any change that touches items, purchases or cash gifts needs a test that checks the raw response for each kind of viewer.

## Use Cases
1. **Users:** admins add, deactivate, promote, demote and re-invite users. Nobody can demote, deactivate or re-invite themselves, so there is always at least one active admin. Names are unique, ignoring capitals. Users are deactivated, not deleted.
2. **Events:** admins create events with a name and date, and choose who may have a list (everyone, or selected users). All active users can view every event. An archived event is read-only until an admin reopens it. Taking away someone's list hides it and keeps their items. An admin can also delete an event, archived or not, after a warning and a recent sign-in. That permanently deletes its lists, purchases and cash gifts too. The warning is always the same, so it can't reveal whether anything was bought.
3. **Lists:** an owner adds, edits, reorders and removes items. An item has a name, plus an optional description, link, price and comment. A list holds up to 200 items. Saving an item without changing it doesn't count as an edit.
4. **Buying:** a user marks another user's item as bought, optionally with the price paid, and can undo it. An item has at most one purchase, enforced by a unique constraint in the database rather than by a check beforehand.
5. **Changing a bought item:** if the owner edits it, the buyer sees that it changed. If the owner removes it, it vanishes for the owner but the buyer still sees it, marked as removed. The owner gets no hint either way.
6. **Leaving:** a deactivated user can see nothing and their lists are hidden, but gifts they bought still count as bought.
7. **Totals:** a buyer sees what they spent per person and per event. Cash gifts count too. Only their partner sees the same, under the rules above.
8. **Shared spending:** an admin can choose one partner for a user, when adding them or later. It works both ways, for every event and for purchases already made, and either pairing can be ended. Totals then add up both people's spending. Both see on their Account page who they share with. Changing it needs a recent sign-in and is in the audit log.
9. **Backup:** an admin downloads a single file encrypted with a passphrase of at least 12 characters. The server also makes a copy each day and keeps the last 14. Backups never contain sessions, sign-in challenges or invite links.
10. **Restore:** an admin restores a file or one of the server's copies. The app first shows when it was made and how many people and events it has, and never anything about purchases. It must be undamaged, match the app's database exactly and have an active admin. A safety copy of the current data is saved (the last 5 are kept), all data is replaced in one transaction, and everyone is signed out.
11. **Cash gifts:** a user can give each other person with a list one cash gift per event, even if the list is empty, and can change or remove it until the event is archived. Several purposes go in one note. A partner sees it but can't change it, and can give their own.
12. **Export and import:** an owner can export their own list as plain JSON, and import gifts from the same format. An export holds only what the owner typed, never anything about purchases or cash gifts. An import can come from anywhere, so it is untrusted: every field is checked in the browser and again on the server, and unknown fields are dropped. The owner reviews every gift before anything is saved. An import only adds gifts, all or none, and never changes or removes one, because the owner can't be told what that would do to a bought gift. Repeats are found by comparing only what the owner typed. An archived list can be exported but not added to. To convert a document, the owner copies instructions from the app into an AI chat of their own. The app never contacts an AI, and says that the service will see the document and the names of the gifts on the list.

## Sign-in Rules
* No public sign-up. An admin creates the user and shares a one-time invite link outside the app.
* Invite links expire after 72 hours, work once, and are stored only as hashes. The token sits after the `#` in the address, so it never reaches a server log.
* Passkeys are the only way to sign in, with user verification required. There are no passwords or codes to steal, reset or phish.
* Each user can add several passkeys, and the app encourages a second one after the first sign-in.
* Creating a new invite for an existing user removes their passkeys, sessions and older invites right away, not when it is used. This is also how someone who lost their device gets back in.
* A session lasts 30 days from the sign-in and is never extended.
* Adding or removing a passkey, backup, restore, deleting an event and user management require a sign-in in the last 15 minutes.
* Removing a passkey also signs out the user's other devices. The last passkey can't be removed.
* A command on the server (`admin-link.mjs`) creates the first admin and gives a locked-out admin a new invite.
* Passkey requests and invite lookups are limited to 60 a minute for each address. Expired sign-in attempts, sessions and invites are deleted every hour.
* An audit log records sign-ins and admin actions. It never records purchases or cash gifts.

## Data Rules
* Store money as whole cents in integers. Never use floating point for money.
* Store event dates as calendar dates (`YYYY-MM-DD`), never as moments in time.
* Removing an item only marks it as removed, whether or not it was bought, so both cases behave the same.
* Links must be `http` or `https`. The server never fetches a user-supplied link.

## Out of Scope for Version 1
Surprise gifts added by others, quantities and group gifts, automatic product lookup, and email.
