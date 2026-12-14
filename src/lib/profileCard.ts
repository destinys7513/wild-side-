import { withAlpha } from "./profileStyle";

/** Carga una imagen para dibujarla en el canvas, con tiempo máximo de espera. */
function loadImage(src: string, timeout = 6000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const image = new Image();
    if (/^https?:/i.test(src)) image.crossOrigin = "anonymous";
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeout);
    image.onload = () => {
      clearTimeout(timer);
      finish(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    image.src = src;
  });
}

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function coverCrop(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const ratio = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * ratio;
  const drawHeight = image.height * ratio;
  context.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}

export type ProfileCardStat = { label: string; value: string };

export type ProfileCardInput = {
  username: string;
  bio?: string | null;
  subtitle?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  accent: string;
  frameLabel?: string;
  stats: ProfileCardStat[];
  filenameHint?: string;
};

export const PROFILE_CARD_WIDTH = 1200;
export const PROFILE_CARD_HEIGHT = 640;

/** Nombre de archivo seguro para la tarjeta exportada. */
export function profileCardFilename(username: string): string {
  const clean = username
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `perfil-${clean || "jugador"}-wr-hub.png`;
}

/**
 * Dibuja una tarjeta de jugador lista para compartir. Todo se pinta en un canvas
 * y se descarga como PNG, así que no depende del CSS ni de las fuentes de la
 * página.
 */
export async function exportProfileCard(input: ProfileCardInput): Promise<void> {
  if (typeof document === "undefined") throw new Error("Este navegador no puede exportar la tarjeta.");

  const canvas = document.createElement("canvas");
  canvas.width = PROFILE_CARD_WIDTH;
  canvas.height = PROFILE_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo preparar el lienzo.");

  const { username, bio, subtitle, avatarUrl, bannerUrl, accent, frameLabel, stats } = input;
  const width = canvas.width;
  const height = canvas.height;

  // Fondo base con el color del perfil.
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#0B142E");
  background.addColorStop(0.55, "#111B3C");
  background.addColorStop(1, "#080F2A");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const banner = bannerUrl && !/^data:video\//i.test(bannerUrl) ? await loadImage(bannerUrl) : null;
  if (banner) {
    context.save();
    coverCrop(context, banner, 0, 0, width, height);
    context.restore();
  }

  const glow = context.createRadialGradient(width * 0.2, 0, 40, width * 0.2, 0, width * 0.8);
  glow.addColorStop(0, withAlpha(accent, banner ? 0.16 : 0.4));
  glow.addColorStop(1, "rgba(11, 20, 46, 0.9)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Velo inferior para que el texto siempre se lea.
  const veil = context.createLinearGradient(0, height * 0.25, 0, height);
  veil.addColorStop(0, "rgba(11, 20, 46, 0.35)");
  veil.addColorStop(0.55, "rgba(11, 20, 46, 0.86)");
  veil.addColorStop(1, "rgba(8, 15, 42, 0.98)");
  context.fillStyle = veil;
  context.fillRect(0, 0, width, height);

  // Avatar con anillo del acento.
  const avatarSize = 156;
  const avatarX = 84;
  const avatarY = height - avatarSize - 232;
  context.save();
  context.beginPath();
  context.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 5, 0, Math.PI * 2);
  context.fillStyle = accent;
  context.fill();
  context.beginPath();
  context.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
  context.clip();

  const avatar = avatarUrl ? await loadImage(avatarUrl) : null;
  if (avatar) {
    coverCrop(context, avatar, avatarX, avatarY, avatarSize, avatarSize);
  } else {
    context.fillStyle = "#101A38";
    context.fillRect(avatarX, avatarY, avatarSize, avatarSize);
    context.fillStyle = accent;
    context.font = "700 68px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(username.slice(0, 1).toUpperCase(), avatarX + avatarSize / 2, avatarY + avatarSize / 2);
  }
  context.restore();

  const textX = avatarX + avatarSize + 36;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";

  if (frameLabel) {
    context.fillStyle = withAlpha(accent, 0.95);
    context.font = "600 20px system-ui, sans-serif";
    context.fillText(frameLabel.toUpperCase(), textX, avatarY + 44);
  }

  context.fillStyle = "#FFFFFF";
  context.font = "800 62px system-ui, sans-serif";
  const maxNameWidth = width - textX - 84;
  let name = username;
  while (name.length > 3 && context.measureText(name).width > maxNameWidth) {
    name = `${name.slice(0, -2)}…`;
  }
  context.fillText(name, textX, avatarY + 108);

  if (subtitle) {
    context.fillStyle = "#9FAEDC";
    context.font = "500 26px system-ui, sans-serif";
    context.fillText(subtitle, textX, avatarY + 150);
  }

  if (bio) {
    context.fillStyle = "#B9C6EE";
    context.font = "400 24px system-ui, sans-serif";
    // Se recorta por ancho medido, no por número de letras: una bio corta en
    // letras anchas también puede salirse del lienzo.
    let clean = bio;
    while (clean.length > 3 && context.measureText(clean).width > maxNameWidth) {
      clean = `${clean.slice(0, -2)}…`;
    }
    context.fillText(clean, textX, avatarY + 188 > height - 40 ? height - 40 : avatarY + 188);
  }

  // Estadísticas en tarjetas separadas.
  const cardCount = Math.max(1, Math.min(stats.length, 4));
  const cardGap = 18;
  const cardWidth = (width - 168 - cardGap * (cardCount - 1)) / cardCount;
  const cardHeight = 104;
  const cardY = height - cardHeight - 72;

  stats.slice(0, cardCount).forEach((stat, index) => {
    const x = 84 + index * (cardWidth + cardGap);
    roundRect(context, x, cardY, cardWidth, cardHeight, 18);
    context.fillStyle = "rgba(255, 255, 255, 0.06)";
    context.fill();
    context.strokeStyle = "rgba(255, 255, 255, 0.12)";
    context.lineWidth = 1.5;
    context.stroke();

    context.fillStyle = accent;
    context.font = "800 40px system-ui, sans-serif";
    context.fillText(stat.value, x + 22, cardY + 56);

    context.fillStyle = "#8E9DCB";
    context.font = "600 16px system-ui, sans-serif";
    context.fillText(stat.label.toUpperCase(), x + 22, cardY + 84);
  });

  context.fillStyle = "rgba(199, 211, 245, 0.7)";
  context.font = "700 22px system-ui, sans-serif";
  context.textAlign = "right";
  context.fillText("WR HUB", width - 84, 76);

  const filename = input.filenameHint ?? profileCardFilename(username);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), "image/png");
  });
  if (!blob) throw new Error("No se pudo generar la imagen.");

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
