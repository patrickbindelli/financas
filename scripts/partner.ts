// Creates the Partners' accounts and resets their passwords, on the server:
//
//   pnpm partner:create <email> <display name>
//   pnpm partner:set-password <email>
//
// In the production container: `node scripts/partner.js create …` and
// `node scripts/partner.js set-password …`. The password is asked for on
// stdin, so it never lands in the shell history.

import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

import { createPartner, setPartnerPassword } from "../src/lib/auth/accounts";

import { openDatabase } from "./db";

const MIN_PASSWORD = 8;

/** Reads a line without echoing it when stdin is a terminal. */
async function askHidden(prompt: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const answer = rl.question(prompt);
  muted = true;
  try {
    return await answer;
  } finally {
    rl.close();
    if (process.stdin.isTTY) process.stdout.write("\n");
  }
}

async function askNewPassword(): Promise<string> {
  const password = await askHidden("Senha: ");
  if (password.length < MIN_PASSWORD) {
    throw new Error(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
  }
  if (process.stdin.isTTY && (await askHidden("Repita a senha: ")) !== password) {
    throw new Error("As senhas não conferem.");
  }
  return password;
}

function usage(): never {
  console.error(
    "Uso:\n  partner create <e-mail> <nome>\n  partner set-password <e-mail>",
  );
  process.exit(2);
}

async function main() {
  const [command, email, ...nameParts] = process.argv.slice(2);
  if (!email || (command === "create" && nameParts.length === 0)) usage();

  const password = await askNewPassword();
  const { db, close } = openDatabase();
  try {
    if (command === "create") {
      const result = await createPartner(db, { email, name: nameParts.join(" "), password });
      if (!result.ok) throw new Error(result.error);
      console.log(`Conta criada para ${email}.`);
    } else if (command === "set-password") {
      const result = await setPartnerPassword(db, email, password);
      if (!result.ok) throw new Error(result.error);
      console.log(`Senha trocada para ${email}. Todas as sessões foram encerradas.`);
    } else {
      usage();
    }
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
