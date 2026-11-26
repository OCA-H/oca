import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { assertUploadSize, claimedUploadKind } from "@/app/api/core/fileUpload";
import { HttpError } from "@/app/api/core/httpError";
import { siteContentService, type SiteContentService } from "@/app/api/(features)/(pview)/site";
import { SITE_SECTION_KEYS } from "@/app/api/(features)/(pview)/site/schema/sectionSpecs";
import { MEDIA_RULES } from "../../admin/controller/adminController";
import { withStaffAuth } from "../middleware/staffAuth";

/**
 * The sections of the website that admins (not only super admins) may edit from the OCA admin
 * console. Every other section stays with the Super Admin panel.
 */
export const STAFF_EDITABLE_SECTIONS: readonly string[] = [
  // News & Notices is not needed in the console for now; uncomment to let admins edit it again.
  // SITE_SECTION_KEYS.homeNotices,
  SITE_SECTION_KEYS.homeHangout,
  SITE_SECTION_KEYS.homeGallery,
];

type SectionContext = { params: Promise<{ key: string }> };

const assertStaffSection = (key: unknown): string => {
  if (typeof key !== "string" || !key) throw HttpError.badRequest("Say which section the file is for.");
  if (!STAFF_EDITABLE_SECTIONS.includes(key)) throw HttpError.forbidden("Only super admins can edit this section.");
  return key;
};

// The Super Admin panel's section editing (see admin/controller/adminController.ts), behind
// withStaffAuth and limited to STAFF_EDITABLE_SECTIONS.
export class SiteContentAdminController extends BaseController {
  constructor(private readonly content: SiteContentService) {
    super();
  }

  /** GET /api/sv/oca-admin/content/{key} */
  getSection = withStaffAuth<SectionContext>((_request, _staff, _session, context) =>
    this.handle(async () => {
      const key = assertStaffSection((await context.params).key);
      return this.ok({ data: await this.content.getSection(key) });
    })
  );

  /** PUT /api/sv/oca-admin/content/{key}: replaces the section's content. */
  saveSection = withStaffAuth<SectionContext>((request, staff, _session, context) =>
    this.handle(async () => {
      const key = assertStaffSection((await context.params).key);
      const body = await this.readJson(request);
      const saved = await this.content.saveSection(key, body, staff.id);
      return this.ok({ message: "Saved. The website now shows your changes.", data: saved });
    })
  );

  /** POST /api/sv/oca-admin/media: starts an upload (see AdminController.startMediaUpload). */
  startMediaUpload = withStaffAuth((request) =>
    this.handle(async () => {
      const body = await this.readJson(request);
      const { section, kind, rules } = this.mediaRequest(body);
      assertUploadSize(Number(body.size), kind, rules);
      const claimed = claimedUploadKind(String(body.contentType ?? ""), String(body.fileName ?? ""), kind, rules);
      return this.ok({ data: await this.content.startMediaUpload(section, claimed) }, 201);
    })
  );

  /** POST /api/sv/oca-admin/media/confirm: checks the uploaded file and returns its address. */
  confirmMediaUpload = withStaffAuth((request) =>
    this.handle(async () => {
      const body = await this.readJson(request);
      const { section, kind, rules } = this.mediaRequest(body);
      if (typeof body.name !== "string") throw HttpError.badRequest("Say which upload to confirm.");
      return this.ok({ data: await this.content.finishMediaUpload(section, body.name, kind, rules) });
    })
  );

  /** DELETE /api/sv/oca-admin/media: deletes files uploaded for a save that then failed. */
  discardMedia = withStaffAuth((request) =>
    this.handle(async () => {
      const { section, urls } = await this.readJson(request);
      const key = assertStaffSection(section);
      if (!Array.isArray(urls) || urls.length > 100) throw HttpError.badRequest("Say which files to delete.");
      await this.content.discardMedia(key, urls.filter((url): url is string => typeof url === "string"));
      return this.ok({});
    })
  );

  private mediaRequest(body: Record<string, unknown>) {
    const section = assertStaffSection(body.section);
    const { kind } = body;
    if (typeof kind !== "string" || !Object.hasOwn(MEDIA_RULES, kind)) {
      throw HttpError.badRequest('The kind of file must be "image", "video", "document" or "audio".');
    }
    return { section, kind, rules: MEDIA_RULES[kind] };
  }
}

export const siteContentAdminController = new SiteContentAdminController(siteContentService);
