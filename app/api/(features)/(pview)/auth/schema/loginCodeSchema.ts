import { pgTable, serial, integer, varchar, timestamp, index } from "drizzle-orm/pg-core";
import { users } from "./userSchema";

/**
 * One-time codes emailed for signing in, or for resetting a password. Only a SHA-256 hash of the
 * code (salted with the user id) is stored. A row is spent once usedAt is set, or once it has
 * had too many wrong tries.
 */
export const loginCodes = pgTable(
  "login_codes",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("login_codes_user_id_idx").on(table.userId)]
);

export type LoginCode = typeof loginCodes.$inferSelect;
export type NewLoginCode = typeof loginCodes.$inferInsert;
