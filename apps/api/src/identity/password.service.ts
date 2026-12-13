import { Injectable } from '@nestjs/common';
import { hash, type Options, verify } from '@node-rs/argon2';
import zxcvbnCommon from '@zxcvbn-ts/language-common';

/**
 * Argon2id with the OWASP Password Storage Cheat Sheet baseline (m=19 MiB, t=2, p=1).
 * The library's default algorithm is Argon2id (asserted by the unit test).
 */
const ARGON2_OPTIONS: Options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/** Lower-cased set of commonly used passwords (public-domain list shipped with zxcvbn-ts). */
const COMMON_PASSWORDS = new Set(
  zxcvbnCommon.dictionary['passwords-common'].map((value) => value.toLowerCase()),
);

@Injectable()
export class PasswordService {
  /** Used to keep timing similar when the account does not exist. */
  private readonly dummyHash = hash('timing-equalizer-not-a-real-password', ARGON2_OPTIONS);

  hash(password: string): Promise<string> {
    return hash(password, ARGON2_OPTIONS);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }

  /** Runs a full verification against a dummy hash and always returns false. */
  async verifyDummy(password: string): Promise<false> {
    await this.verify(await this.dummyHash, password);
    return false;
  }

  isCommon(password: string): boolean {
    return COMMON_PASSWORDS.has(password.toLowerCase());
  }
}
