// HIGHBLOOD — generates the HIGHBLOOD_CODES value.
//
//   npm run codes
//
// Type a passphrase per member. The output is scrypt-hashed, so the env var
// never contains a usable password. Paste the printed JSON into Vercel.

const crypto = require("crypto");
const readline = require("readline");

const MEMBERS = ["teban", "lazy", "tij", "ube"];

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 32;

function hash(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, KEYLEN, {
    N: N, r: R, p: P, maxmem: 256 * 1024 * 1024
  });
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

function ask(rl, question) {
  return new Promise(function (resolve) {
    rl.question(question, function (answer) {
      resolve(String(answer || "").trim());
    });
  });
}

(async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const out = {};

  for (const id of MEMBERS) {
    let value = "";
    while (value.length < 8) {
      value = await ask(rl, id + " passphrase (8+ chars, type hidden is not supported here): ");
      if (value.length < 8) console.log("  too short, try again");
    }
    out[id] = hash(value);
    console.log("  " + id + " hashed\n");
  }

  rl.close();

  console.log("\nHIGHBLOOD_CODES=");
  console.log(JSON.stringify(out));
  console.log("\nAlso set:");
  console.log("HIGHBLOOD_SECRET=" + crypto.randomBytes(32).toString("base64url"));
  console.log("\nPaste both into Vercel → Settings → Environment Variables, then redeploy.");
})();
