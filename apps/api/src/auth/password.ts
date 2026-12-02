import * as argon2 from 'argon2';

/** Argon2id with library defaults tuned for server use (memory 64 MiB, 3 passes, 4 lanes). */
const OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
};

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, OPTIONS);
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    // Malformed hash etc. - treat as a failed verification, never as a server error.
    return false;
  }
}
