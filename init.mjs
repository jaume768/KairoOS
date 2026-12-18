import { randomBytes, scryptSync } from "node:crypto";
import { writeFileSync, existsSync, mkdirSync } from "node:fs";
if (existsSync(".env") || existsSync("private/acceso.txt"))
  throw Error("Ya hay una configuración");
mkdirSync("private", { recursive: true, mode: 0o700 });
const key = () => randomBytes(32).toString("hex");
const pass = randomBytes(18).toString("base64url"),
  salt = key();
writeFileSync(
  ".env",
  [
    "DB_PASSWORD=" + key(),
    "MASTER_KEY=" + key(),
    "INITIAL_HASH=" + salt + ":" + scryptSync(pass, salt, 64).toString("hex"),
    "",
  ].join("\n"),
  { mode: 0o600 },
);
writeFileSync(
  "private/acceso.txt",
  "http://localhost:3210\nContraseña inicial de administrador\n" + pass + "\n",
  { mode: 0o600 },
);
