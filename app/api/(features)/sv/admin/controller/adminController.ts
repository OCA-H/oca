import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { AUDIO_KINDS, DOCUMENT_KINDS, IMAGE_KINDS, VIDEO_KINDS, assertUploadSize, claimedUploadKind, type UploadRules } from "@/app/api/core/fileUpload";
import { HttpError } from "@/app/api/core/httpError";
import { siteContentService, type SiteContentService } from "@/app/api/(features)/(pview)/site";
import { withAdminAuth } from "../middleware/adminAuth";

/** Section images: JPG, PNG or WebP, up to 10 MB. */
export const SITE_IMAGE_RULES = { maxBytes: 10 * 1024 * 1024, kinds: IMAGE_KINDS, label: "image" };
/** Section videos (OCA Hangout posts): MP4, MOV or WebM, up to 20 MB. */
export const SITE_VIDEO_RULES = { maxBytes: 20 * 1024 * 1024, kinds: VIDEO_KINDS, label: "video" };
/** Section documents (the ByLaws, magazines, newsletters): PDF, up to 25 MB. */
export const SITE_DOCUMENT_RULES = { maxBytes: 25 * 1024 * 1024, kinds: DOCUMENT_KINDS, label: "PDF" };
/** Section audio (the School Anthem recordings): MP3, up to 20 MB. */
export const SITE_AUDIO_RULES = { maxBytes: 20 * 1024 * 1024, kinds: AUDIO_KINDS, label: "audio file" };

/** The rules for each kind of section upload, by the kind the admin panel names. */
export const MEDIA_RULES: Record<string, UploadRules> = {
  image: SITE_IMAGE_RULES,
  video: SITE_VIDEO_RULES,
  document: SITE_DOCUMENT_RULES,
  audio: SITE_AUDIO_RULES,
};

type SectionContext = { params: Promise<{ key: string }> };

// Every action runs behind withAdminAuth: signed in, and an admin in the database.
export class AdminController extends BaseController {
  constructor(private readonly content: SiteContentService) {
    super();
  }

  /** GET /api/sv/admin/me: the signed-in admin, for the admin panel's menu. */
  me = withAdminAuth((_request, admin) =>
    this.handle(async () =>
      this.ok({ data: { id: admin.id, memberId: admin.memberId, fullName: admin.fullName, email: admin.email, role: admin.role } })
    )
  );

  /** GET /api/sv/admin/content: when each editable section was last saved. */
  listSections = withAdminAuth(() => this.handle(async () => this.ok({ data: await this.content.listSections() })));

  /** GET /api/sv/admin/content/{key} */
  getSection = withAdminAuth<SectionContext>((_request, _admin, _session, context) =>
    this.handle(async () => {
      const { key } = await context.params;
      return this.ok({ data: await this.content.getSection(key) });
    })
  );

  /** PUT /api/sv/admin/content/{key}: replaces the section's content. */
  saveSection = withAdminAuth<SectionContext>((request, admin, _session, context) =>
    this.handle(async () => {
      const { key } = await context.params;
      const body = await this.readJson(request);
      const saved = await this.content.saveSection(key, body, admin.id);
      return this.ok({ message: "Saved. The website now shows your changes.", data: saved });
    })
  );

  /**
   * POST /api/sv/admin/media (JSON: section, kind "image", "video", "document" or "audio", fileName, contentType, size):
   * starts an upload. The browser then PUTs the file to the uploadUrl that comes back (straight to
   * storage: Vercel turns away request bodies over 4.5 MB) and calls /media/confirm with the name.
   */
  startMediaUpload = withAdminAuth((request) =>
    this.handle(async () => {
      const body = await this.readJson(request);
      const { section, kind, rules } = this.mediaRequest(body);
      assertUploadSize(Number(body.size), kind, rules);
      const claimed = claimedUploadKind(String(body.contentType ?? ""), String(body.fileName ?? ""), kind, rules);
      return this.ok({ data: await this.content.startMediaUpload(section, claimed) }, 201);
    })
  );

  /**
   * POST /api/sv/admin/media/confirm (JSON: section, kind, name): checks the uploaded file's size
   * and type, as for any upload, and returns its address. Each kind has its own limit and types.
   */
  confirmMediaUpload = withAdminAuth((request) =>
    this.handle(async () => {
      const body = await this.readJson(request);
      const { section, kind, rules } = this.mediaRequest(body);
      if (typeof body.name !== "string") throw HttpError.badRequest("Say which upload to confirm.");
      return this.ok({ data: await this.content.finishMediaUpload(section, body.name, kind, rules) });
    })
  );

  /**
   * DELETE /api/sv/admin/media (JSON: section, urls): deletes files uploaded for a save that then
   * failed. Files any saved section uses are kept.
   */
  discardMedia = withAdminAuth((request) =>
    this.handle(async () => {
      const { section, urls } = await this.readJson(request);
      if (typeof section !== "string" || !section) throw HttpError.badRequest("Say which section the files are for.");
      if (!Array.isArray(urls) || urls.length > 100) throw HttpError.badRequest("Say which files to delete.");
      await this.content.discardMedia(section, urls.filter((url): url is string => typeof url === "string"));
      return this.ok({});
    })
  );

  private mediaRequest(body: Record<string, unknown>) {
    const { section, kind } = body;
    if (typeof section !== "string" || !section) throw HttpError.badRequest("Say which section the file is for.");
    if (typeof kind !== "string" || !Object.hasOwn(MEDIA_RULES, kind)) {
      throw HttpError.badRequest('The kind of file must be "image", "video", "document" or "audio".');
    }
    return { section, kind, rules: MEDIA_RULES[kind] };
  }
}

export const adminController = new AdminController(siteContentService);
