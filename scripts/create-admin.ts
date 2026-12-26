/** Creates the first administrator for real use:  ADMIN_PASSWORD='...' npm run admin:create -- username "Full name" */
import { one, run } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";
const [username, name] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD ?? "";
if (!username || !name || password.length < 10) {
  console.error(`Usage: ADMIN_PASSWORD='at least 10 characters' npm run admin:create -- username "Full name"`);
  process.exit(1);
}
async function main() {
  if (await one("SELECT 1 FROM users WHERE username = @u", { u: username })) { console.error("That username is already in use."); process.exit(1); }
  await run("INSERT INTO users (name, username, password_hash, role, designation) VALUES (@name, @u, @h, 'admin', 'Administrator')", { name, u: username.toLowerCase(), h: hashPassword(password) });
  console.log(`Administrator "${username}" created.`);
}
main();
