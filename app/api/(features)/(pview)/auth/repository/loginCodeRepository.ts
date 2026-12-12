import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { BaseRepository } from "@/app/api/core/baseRepository";
import { loginCodes, type LoginCode } from "../schema/loginCodeSchema";

export class LoginCodeRepository extends BaseRepository {
  /** Replaces any open codes for the user with this one. */
  async createForUser(userId: number, codeHash: string, expiresAt: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(loginCodes)
        .set({ usedAt: new Date() })
        .where(and(eq(loginCodes.userId, userId), isNull(loginCodes.usedAt)));
      await tx.insert(loginCodes).values({ userId, codeHash, expiresAt });
    });
  }

  async findLatestForUser(userId: number): Promise<LoginCode | null> {
    const results = await this.db
      .select()
      .from(loginCodes)
      .where(eq(loginCodes.userId, userId))
      .orderBy(desc(loginCodes.createdAt))
      .limit(1);
    return results[0] ?? null;
  }

  /** The user's unspent, unexpired code, if there is one. */
  async findOpenForUser(userId: number): Promise<LoginCode | null> {
    const results = await this.db
      .select()
      .from(loginCodes)
      .where(and(eq(loginCodes.userId, userId), isNull(loginCodes.usedAt), gt(loginCodes.expiresAt, new Date())))
      .orderBy(desc(loginCodes.createdAt))
      .limit(1);
    return results[0] ?? null;
  }

  /** Counts a wrong try; spends the code once it reaches maxAttempts. */
  async recordWrongAttempt(code: LoginCode, maxAttempts: number): Promise<void> {
    await this.db
      .update(loginCodes)
      .set({
        attempts: sql`${loginCodes.attempts} + 1`,
        usedAt: code.attempts + 1 >= maxAttempts ? new Date() : null,
      })
      .where(and(eq(loginCodes.id, code.id), isNull(loginCodes.usedAt)));
  }

  /** Spends the code. False if another request spent it first. */
  async consume(code: LoginCode): Promise<boolean> {
    const spent = await this.db
      .update(loginCodes)
      .set({ usedAt: new Date() })
      .where(and(eq(loginCodes.id, code.id), isNull(loginCodes.usedAt)))
      .returning({ id: loginCodes.id });
    return spent.length > 0;
  }
}
