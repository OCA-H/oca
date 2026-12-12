import "server-only";
import { HttpError, type FieldErrors } from "@/app/api/core/httpError";
import { DEFAULT_EVENT_PASSES, EventPassRepository, type EventPassFilter } from "../repository/eventPassRepository";
import { EventPassBookingRepository } from "../repository/eventPassBookingRepository";
import type { EventPass, NewEventPass } from "../schema/eventPassSchema";
import { refreshPassPrices } from "./passPrices";

export class EventPassService {
  constructor(
    private readonly repository: EventPassRepository,
    private readonly bookings: EventPassBookingRepository = new EventPassBookingRepository()
  ) {}

  async list(filter?: EventPassFilter): Promise<EventPass[]> {
    // An event with built-in passes (or every event, when none is named) gets them the first time
    // they are asked for, so its page is ready before an admin has set anything up.
    const requested = filter?.eventName ?? filter?.event;
    const events = requested ? [requested] : Object.keys(DEFAULT_EVENT_PASSES);
    for (const eventName of events) {
      if (DEFAULT_EVENT_PASSES[eventName]) await this.repository.seedDefaultPasses(eventName);
    }

    return await this.repository.findAll(filter);
  }

  async get(idOrPassId: string, eventName?: string): Promise<EventPass> {
    const numericId = Number(idOrPassId);
    if (!Number.isNaN(numericId) && numericId > 0) {
      const pass = await this.repository.findById(numericId);
      if (!pass) throw HttpError.notFound(`Pass with id ${numericId} not found.`);
      return pass;
    }

    // Try finding by pass_id and optional eventName
    const resolvedEventName = eventName || "annual-dinner";
    const pass = await this.repository.findByPassId(resolvedEventName, idOrPassId);
    if (!pass) {
      throw HttpError.notFound(`Pass with pass_id "${idOrPassId}" for event "${resolvedEventName}" not found.`);
    }
    return pass;
  }

  async create(payload: Record<string, unknown>): Promise<EventPass> {
    const fields: FieldErrors = {};

    const eventName = typeof payload.eventName === "string" ? payload.eventName.trim() : "";
    if (!eventName) fields.eventName = "Event name is required.";

    const passId = typeof payload.passId === "string" ? payload.passId.trim() : "";
    if (!passId) fields.passId = "Pass ID is required.";

    const tierGroup = typeof payload.tierGroup === "string" ? payload.tierGroup.trim() : "";
    if (!tierGroup) fields.tierGroup = "Tier group is required.";

    const tierTitle = typeof payload.tierTitle === "string" ? payload.tierTitle.trim() : "";
    if (!tierTitle) fields.tierTitle = "Tier title is required.";

    const title = typeof payload.title === "string" ? payload.title.trim() : "";
    if (!title) fields.title = "Title is required.";

    const label = typeof payload.label === "string" ? payload.label.trim() : "";
    if (!label) fields.label = "Label is required.";

    const price = typeof payload.price === "number" ? payload.price : Number(payload.price);
    if (Number.isNaN(price) || price < 0) {
      fields.price = "Price must be a non-negative number.";
    }

    if (Object.keys(fields).length > 0) {
      throw HttpError.badRequest("Invalid pass details.", fields);
    }

    // Check duplicate
    const existing = await this.repository.findByPassId(eventName, passId);
    if (existing) {
      throw HttpError.conflict(`A pass with pass_id "${passId}" already exists for event "${eventName}".`);
    }

    const newPassData: NewEventPass = {
      eventName,
      passId,
      tierGroup,
      tierTitle,
      title,
      label,
      description: typeof payload.description === "string" ? payload.description : null,
      batchEligibility: typeof payload.batchEligibility === "string" ? payload.batchEligibility : null,
      price,
      originalPrice: typeof payload.originalPrice === "number" ? payload.originalPrice : null,
      currency: typeof payload.currency === "string" ? payload.currency : "INR",
      totalQuantity: typeof payload.totalQuantity === "number" ? payload.totalQuantity : null,
      availableQuantity: typeof payload.availableQuantity === "number" ? payload.availableQuantity : null,
      includesSpouse: Boolean(payload.includesSpouse),
      allowsChildren: Boolean(payload.allowsChildren),
      allowsTeacherSponsorship: payload.allowsTeacherSponsorship !== undefined ? Boolean(payload.allowsTeacherSponsorship) : true,
      status: typeof payload.status === "string" ? payload.status : "active",
      statusNote: typeof payload.statusNote === "string" ? payload.statusNote : null,
      displayOrder: typeof payload.displayOrder === "number" ? payload.displayOrder : 0,
      metadata: payload.metadata && typeof payload.metadata === "object" ? (payload.metadata as Record<string, unknown>) : null,
    };

    const created = await this.repository.create(newPassData);
    refreshPassPrices();
    return created;
  }

  async update(id: number, payload: Record<string, unknown>): Promise<EventPass> {
    const existing = await this.repository.findById(id);
    if (!existing) throw HttpError.notFound(`Pass with id ${id} not found.`);

    const updateData: Partial<NewEventPass> = {};

    if (payload.title !== undefined && typeof payload.title === "string") updateData.title = payload.title;
    if (payload.label !== undefined && typeof payload.label === "string") updateData.label = payload.label;
    if (payload.description !== undefined) updateData.description = typeof payload.description === "string" ? payload.description : null;
    if (payload.batchEligibility !== undefined) updateData.batchEligibility = typeof payload.batchEligibility === "string" ? payload.batchEligibility : null;
    if (payload.tierGroup !== undefined && typeof payload.tierGroup === "string") updateData.tierGroup = payload.tierGroup;
    if (payload.tierTitle !== undefined && typeof payload.tierTitle === "string") updateData.tierTitle = payload.tierTitle;
    if (payload.price !== undefined) {
      const price = Number(payload.price);
      if (Number.isNaN(price) || price < 0) throw HttpError.badRequest("Price must be a non-negative number.");
      updateData.price = price;
    }
    if (payload.originalPrice !== undefined) updateData.originalPrice = Number(payload.originalPrice);
    if (payload.totalQuantity !== undefined) updateData.totalQuantity = Number(payload.totalQuantity);
    if (payload.availableQuantity !== undefined) updateData.availableQuantity = Number(payload.availableQuantity);
    if (payload.includesSpouse !== undefined) updateData.includesSpouse = Boolean(payload.includesSpouse);
    if (payload.allowsChildren !== undefined) updateData.allowsChildren = Boolean(payload.allowsChildren);
    if (payload.allowsTeacherSponsorship !== undefined) updateData.allowsTeacherSponsorship = Boolean(payload.allowsTeacherSponsorship);
    if (payload.status !== undefined && typeof payload.status === "string") updateData.status = payload.status;
    if (payload.statusNote !== undefined) updateData.statusNote = typeof payload.statusNote === "string" ? payload.statusNote : null;
    if (payload.displayOrder !== undefined) updateData.displayOrder = Number(payload.displayOrder);
    if (payload.metadata !== undefined && typeof payload.metadata === "object") {
      updateData.metadata = payload.metadata as Record<string, unknown>;
    }

    const updated = await this.repository.update(id, updateData);
    if (!updated) throw HttpError.notFound(`Could not update pass with id ${id}.`);
    refreshPassPrices();
    return updated;
  }

  /**
   * The admin panel's edit: every editable detail of a pass, checked together so the form can show
   * each problem beside its field. Seats left can never exceed the seats in total; both left empty
   * make the pass unlimited.
   */
  async updateFromAdmin(id: number, payload: Record<string, unknown>): Promise<EventPass> {
    const existing = await this.repository.findById(id);
    if (!existing) throw HttpError.notFound("That pass no longer exists.");

    const fields: FieldErrors = {};
    const text = (key: string, label: string, max: number, required = false): string | null => {
      const value = typeof payload[key] === "string" ? (payload[key] as string).trim() : "";
      if (required && !value) fields[key] = `${label} is required.`;
      else if (value.length > max) fields[key] = `${label} must be ${max} characters or fewer.`;
      return value || null;
    };
    const whole = (key: string, label: string): number => {
      const value = payload[key];
      const number = typeof value === "number" ? value : Number.NaN;
      if (!Number.isInteger(number) || number < 0) fields[key] = `${label} must be a whole number, 0 or more.`;
      return number;
    };
    // Seats left empty (null) mean the pass is not limited.
    const seats = (key: string, label: string): number | null => (payload[key] === null ? null : whole(key, label));

    // Add-on switches: each must be sent as true or false.
    const flag = (key: string, label: string): boolean => {
      const value = payload[key];
      if (typeof value !== "boolean") fields[key] = `Choose whether ${label} is shown.`;
      return value === true;
    };

    const title = text("title", "Name on the card", 150, true);
    const label = text("label", "Name on the site", 200, true);
    const includesSpouse = flag("includesSpouse", "the spouse name");
    const allowsChildren = flag("allowsChildren", "the children add-on");
    const allowsTeacherSponsorship = flag("allowsTeacherSponsorship", "teacher sponsorship");
    const description = text("description", "Description", 500);
    const batchEligibility = text("batchEligibility", "Who can book", 100);
    let statusNote = text("statusNote", "Note on the card", 255);
    const price = whole("price", "Price");
    const totalQuantity = seats("totalQuantity", "Pass limit");
    const displayOrder = whole("displayOrder", "Order on the page");
    const status = payload.status;
    if (status !== "active" && status !== "locked") fields.status = "Choose whether the pass is open or locked.";
    if (Object.keys(fields).length > 0) throw HttpError.badRequest("Some details need fixing.", fields);

    // Maintain availableQuantity automatically in the DB from totalQuantity minus paid bookings
    let availableQuantity: number | null = null;
    if (totalQuantity !== null) {
      const paidCount = await this.bookings.countPaidByPassId(id);
      availableQuantity = Math.max(0, totalQuantity - paidCount);
    }

    // Keep statusNote in sync with availableQuantity
    if (availableQuantity !== null) {
      const isAutoNote = !statusNote || statusNote.endsWith(" left") || statusNote === "Sold out" || statusNote === existing.statusNote;
      if (isAutoNote) {
        statusNote = availableQuantity === 0 ? "Sold out" : `${availableQuantity} left`;
      }
    }

    const updated = await this.repository.update(id, {
      title: title!,
      label: label!,
      includesSpouse,
      allowsChildren,
      allowsTeacherSponsorship,
      description,
      batchEligibility,
      statusNote,
      price,
      totalQuantity,
      availableQuantity,
      displayOrder,
      status: status as string,
    });
    if (!updated) throw HttpError.notFound("That pass no longer exists.");
    // The event page's "at a glance" box shows the new price on the next visit.
    refreshPassPrices();
    return updated;
  }

  /**
   * The admin panel's clone: a new pass with every detail of the given one (price, seats, spouse and
   * children options, add-on prices), under a fresh pass id. It starts locked, with every seat free and
   * nothing paid for, so the admin can adjust it before opening it for booking.
   */
  async cloneFromAdmin(id: number): Promise<EventPass> {
    const source = await this.repository.findById(id);
    if (!source) throw HttpError.notFound("That pass no longer exists.");

    // "eb-spouse" -> "eb-spouse-copy", then "eb-spouse-copy-2" and on; cloning a copy does not stack "-copy".
    const base = source.passId.replace(/-copy(-\d+)?$/, "").slice(0, 38);
    let passId = "";
    for (let n = 1; n < 1000; n++) {
      const candidate = n === 1 ? `${base}-copy` : `${base}-copy-${n}`;
      if (!(await this.repository.findByPassId(source.eventName, candidate))) {
        passId = candidate;
        break;
      }
    }
    if (!passId) throw HttpError.conflict("This pass has too many copies already.");

    const totalQuantity = source.totalQuantity;
    const isAutoNote = !source.statusNote || source.statusNote.endsWith(" left") || source.statusNote === "Sold out";
    const statusNote = totalQuantity !== null && isAutoNote ? (totalQuantity === 0 ? "Sold out" : `${totalQuantity} left`) : source.statusNote;

    const created = await this.repository.create({
      eventName: source.eventName,
      passId,
      tierGroup: source.tierGroup,
      tierTitle: source.tierTitle,
      title: source.title,
      label: `${source.label} (copy)`.slice(0, 200),
      description: source.description,
      batchEligibility: source.batchEligibility,
      price: source.price,
      originalPrice: source.originalPrice,
      currency: source.currency,
      totalQuantity,
      availableQuantity: totalQuantity,
      includesSpouse: source.includesSpouse,
      allowsChildren: source.allowsChildren,
      allowsTeacherSponsorship: source.allowsTeacherSponsorship,
      status: "locked",
      statusNote,
      displayOrder: source.displayOrder,
      metadata: source.metadata ? structuredClone(source.metadata) : null,
    });
    refreshPassPrices();
    return created;
  }

  async delete(id: number): Promise<void> {
    const existing = await this.repository.findById(id);
    if (!existing) throw HttpError.notFound(`Pass with id ${id} not found.`);
    await this.repository.delete(id);
    refreshPassPrices();
  }

  async seed(eventName?: string): Promise<EventPass[]> {
    return await this.repository.seedDefaultPasses(eventName || "annual-dinner");
  }
}
