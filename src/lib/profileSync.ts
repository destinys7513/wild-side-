import { serializeProfileLayout, type ProfileLayoutState } from "./profileLayout";
import { MAX_BANNER_GALLERY, type ProfileMedia } from "./profileMedia";
import type { ProfileMoodId } from "./profileMood";
import type { ProfileIdentity, ProfileTitleId } from "./profileTitles";
import type {
  BannerMotion,
  ProfileFrameId,
  ProfileShape,
  ProfileStyle,
  ProfileTheme,
} from "./profileStyle";

/**
 * Paso de la personalización local al servidor.
 *
 * Mientras la base de datos no tiene las columnas nuevas, el perfil guarda todo
 * en `localStorage`: el dueño lo ve, pero los demás ven el perfil por defecto.
 * Cuando las columnas existen, este parche sube lo que ya había en el navegador
 * sin pisar nada que el servidor ya tenga.
 */

export type ServerPersonalization = {
  avatarUrl: string | null;
  bannerUrl: string | null;
  bannerGallery: readonly string[];
  bio: string | null;
  titleId: ProfileTitleId | null;
  statusLine: string | null;
  moodId: ProfileMoodId | null;
  frameId: ProfileFrameId | null;
  avatarShape: ProfileShape | null;
  cardTheme: ProfileTheme | null;
  accentColor: string | null;
  bannerMotion: BannerMotion | null;
  bannerDecor: string | null;
  profileLayout: string | null;
};

export type ProfileSyncPatch = {
  avatarUrl?: string;
  bannerUrl?: string;
  bannerGallery?: string[];
  bio?: string;
  titleId?: ProfileTitleId;
  statusLine?: string;
  moodId?: ProfileMoodId;
  frameId?: ProfileFrameId;
  avatarShape?: ProfileShape;
  cardTheme?: ProfileTheme;
  accentColor?: string;
  bannerMotion?: BannerMotion;
  bannerDecor?: string;
  profileLayout?: string;
};

export type LocalPersonalization = {
  media: Pick<ProfileMedia, "avatarUrl" | "bannerUrl" | "bannerGallery" | "bio">;
  style: Partial<ProfileStyle> | null;
  identity: ProfileIdentity | null;
  layout: ProfileLayoutState | null;
};

/** Parche con solo los campos vacíos en el servidor y rellenos aquí. */
export function buildProfileSyncPatch(
  server: ServerPersonalization,
  local: LocalPersonalization
): ProfileSyncPatch | null {
  const patch: ProfileSyncPatch = {};

  if (!server.avatarUrl && local.media.avatarUrl) patch.avatarUrl = local.media.avatarUrl;
  if (!server.bannerUrl && local.media.bannerUrl) patch.bannerUrl = local.media.bannerUrl;
  if (server.bannerGallery.length === 0 && local.media.bannerGallery.length > 0) {
    patch.bannerGallery = local.media.bannerGallery.slice(0, MAX_BANNER_GALLERY);
  }

  const bio = local.media.bio?.trim();
  if (!server.bio?.trim() && bio) patch.bio = bio;

  const title = local.identity?.title ?? null;
  if (!server.titleId && title) patch.titleId = title;
  const status = local.identity?.status?.trim();
  if (!server.statusLine?.trim() && status) patch.statusLine = status;
  const mood = local.identity?.mood ?? null;
  if (!server.moodId && mood) patch.moodId = mood;

  const style = local.style;
  if (style) {
    if (!server.frameId && style.frame) patch.frameId = style.frame;
    if (!server.avatarShape && style.shape) patch.avatarShape = style.shape;
    if (!server.cardTheme && style.theme) patch.cardTheme = style.theme;
    if (!server.accentColor && style.accent) patch.accentColor = style.accent;
    if (!server.bannerMotion && style.motion) patch.bannerMotion = style.motion;
    if (!server.bannerDecor && style.bannerDecor) patch.bannerDecor = style.bannerDecor;
  }

  if (!server.profileLayout && local.layout) {
    patch.profileLayout = serializeProfileLayout(local.layout);
  }

  return Object.keys(patch).length > 0 ? patch : null;
}
