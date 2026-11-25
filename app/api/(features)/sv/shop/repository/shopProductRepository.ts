import "server-only";
import { asc, eq, and } from "drizzle-orm";
import { BaseRepository } from "@/app/api/core/baseRepository";
import { shopProducts, type NewShopProductRow, type ShopProductRow } from "../schema/shopProductSchema";

export class ShopProductRepository extends BaseRepository {
  /** Every product, hidden ones too, in shop order: for the admin console. */
  async findAll(): Promise<ShopProductRow[]> {
    return this.db.select().from(shopProducts).orderBy(asc(shopProducts.sortOrder), asc(shopProducts.id));
  }

  /** The products the shop shows, in shop order. */
  async findActive(): Promise<ShopProductRow[]> {
    return this.db
      .select()
      .from(shopProducts)
      .where(eq(shopProducts.active, true))
      .orderBy(asc(shopProducts.sortOrder), asc(shopProducts.id));
  }

  async findById(id: number): Promise<ShopProductRow | null> {
    const rows = await this.db.select().from(shopProducts).where(eq(shopProducts.id, id)).limit(1);
    return rows[0] ?? null;
  }

  /** A product on sale in the shop (not hidden), by its slug: what checkout prices from. */
  async findActiveBySlug(slug: string): Promise<ShopProductRow | null> {
    const rows = await this.db
      .select()
      .from(shopProducts)
      .where(and(eq(shopProducts.slug, slug), eq(shopProducts.active, true)))
      .limit(1);
    return rows[0] ?? null;
  }

  async findBySlug(slug: string): Promise<ShopProductRow | null> {
    const rows = await this.db.select().from(shopProducts).where(eq(shopProducts.slug, slug)).limit(1);
    return rows[0] ?? null;
  }

  async create(values: NewShopProductRow): Promise<ShopProductRow> {
    const [row] = await this.db.insert(shopProducts).values(values).returning();
    return row;
  }

  async update(id: number, values: Partial<NewShopProductRow>): Promise<ShopProductRow | null> {
    const [row] = await this.db
      .update(shopProducts)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(shopProducts.id, id))
      .returning();
    return row ?? null;
  }

  async delete(id: number): Promise<ShopProductRow | null> {
    const [row] = await this.db.delete(shopProducts).where(eq(shopProducts.id, id)).returning();
    return row ?? null;
  }

  /** Every photo any product uses, as stored file names. */
  async usedImages(): Promise<string[]> {
    const rows = await this.db.select({ images: shopProducts.images }).from(shopProducts);
    return rows.flatMap((row) => row.images ?? []);
  }
}
