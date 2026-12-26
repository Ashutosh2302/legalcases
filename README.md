# Court Case Monitoring, Dabra Tehsil

Case register, hearing reminders, compliance tracking and reports for the SDM office. English and Hindi. Built with Next.js for both the screens and the server; data is kept in one SQLite file.

## Run the demonstration

Needs Node.js 22 or later.

```bash
npm install
cp .env.example .env.local   # skip if .env.local already exists
npm run build
npm start
```

Open http://localhost:3000 and choose Open the demonstration. That one account can do everything. Use `npm run dev` instead while changing code.

The sample cases are fictional, with dates counted from the day they are loaded. While nobody has changed anything, the daily run moves them on with the calendar. **On the morning of the presentation**, use Settings > Reset sample data. Then run `sh samples/make-sample.sh` to date the sample order to yesterday.

## A ten-minute walk through

1. **Overview.** Three orders are past their date. Press Review 3 late orders: they open in a side drawer, and `WP/8862` already carries the officer's report. The charts below come from the same cases; click a line to open them.
2. **Ask for report** on `WP/20417`. The message is ready. Press Send on WhatsApp: it opens your own WhatsApp with the text filled in, and the request is recorded. The order now shows it is waiting for a reply.
3. **Record reply.** Enter what the officer said. Choose Still in progress and a date, or Work is finished, which closes the order and takes it off the late list. The Overview shows it at once, also in a second window left open.
4. **Back to the drawer.** The answer sits under the order. This is the moment to pause on.
5. **Compliance.** The record of each officer: pending, overdue, and how many were completed on time.
6. **`CONC/1184`, Hearing brief.** One page with the position, the directions, the history and the papers to carry. Print it and hand it over.
7. **Alerts.** Prepare today's messages, and press Send to pass one on from your own WhatsApp or email. They are in Hindi unless Settings says English, with one morning summary for the SDM.
8. **Case register, Import from Excel.** Show the template. The tehsil's own register can be in the system the same day it is typed in.
9. **Reports.** Print the weekly review. Switch to Hindi at any point.

To show how an order is added: open `WP/22051`, Add document, choose `samples/sample-court-order.pdf` with yesterday's date. Then use Add direction to enter "Carry out a fresh demarcation of Khasra 12/6", due in 15 days, page 1 of the order.

## Put the demonstration online (Vercel and Turso)

1. In Vercel, import this repository. Before deploying, add two environment variables: `DEMO_MODE` with the value `true`, and `CRON_SECRET` with a long random text.
2. Deploy. The app shows an error until the database is connected.
3. In the project's Storage tab, add Turso (free plan, Mumbai region) and connect it to the project. Check that `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` now appear under environment variables, with exactly these names.
4. Redeploy. The first visit creates the tables and loads the sample cases.

Anyone with the link can open the demonstration, so keep real cases out of it. Uploads are limited to 4 MB. Vercel's free plan is for personal or non-commercial use; check its terms before relying on it for business.

## Use with real cases

1. In `.env.local` set `DEMO_MODE=false` and point `DATA_DIR` at a new, empty folder on an encrypted disk that is backed up (or use a new Turso database). Cases and uploaded papers are both kept in the database.
2. Create the first administrator:

   ```bash
   ADMIN_PASSWORD='at least 10 characters' npm run admin:create -- username "Full name"
   ```
3. Serve it over HTTPS on a server the department approves. Run one copy of the app, since the database is a single file.
4. Add users and alert recipients in the app.
5. Bring in the present register with Case register > Import from Excel. The file is checked row by row, and nothing is saved until every row is correct. Cases already in the register are not changed.

### Who can do what

The SDM sees everything, asks for reports and gives instructions. The administrator adds and changes cases. A department officer views their own department's cases and can answer a report request; the answer is added to the history and does not change the case itself.

### Messages

Until a service is connected, messages are kept on the Alerts page, and Send opens each one in your own WhatsApp or email. Set `SMS_WEBHOOK_URL`, `EMAIL_WEBHOOK_URL` or `WHATSAPP_WEBHOOK_URL`. The app sends each one `POST {"to", "message"}`. SMS in India needs a registered sender and approved templates (DLT); WhatsApp needs a business account.

The morning alerts are in Hindi or English (Settings); a message you send yourself is in the language on screen. An order stays in the language it was typed in, and its message follows it. People marked "Send the morning message every day" also get one summary.

On Vercel, reminders are prepared once a day between 7 and 8 am. Elsewhere, once a day after `REMINDERS_HOUR` while the app is running. To use an outside scheduler, set `CRON_SECRET` and call `POST /api/cron/reminders` with `Authorization: Bearer <secret>`.

### AI features (coming soon)

Ask the case, smart order reading and reading scanned orders are a later phase. The app lists them as "Coming soon" and no case paper leaves the server.

The code has an early version of the first two, switched off. `AI_FEATURES=true` turns on keyword search and rule-based order reading. Adding `ANTHROPIC_API_KEY` as well makes Claude write the answers and read directions; **case papers are then sent to Anthropic**, and the model used (`claude-opus-5-6`) needs 30-day data retention. Get the department's approval first. The version that uses the key has not been tested.

## Limits

- Directions are entered by hand from the order. Scanned and photographed orders are stored but not read.
- Reminder calls, a map and automatic import from court websites are not built.
- Case text appears in the language it was entered in; labels change with the language.

## Commands

| Command | Use |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production |
| `npm run typecheck` | Type check |
| `npm run admin:create` | First administrator |
