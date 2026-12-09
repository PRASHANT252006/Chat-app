export const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
];

export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export const hasAttachment = (message) => Boolean(message?.attachment?.url);

export const isImageAttachment = (attachment) =>
  attachment?.kind === "image" ||
  (attachment?.mimeType || "").startsWith("image/");

export const safeUrl = (url) => (/^https?:\/\//i.test(url || "") ? url : "");

export const formatSize = (bytes) => {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const previewText = (message) => {
  if (!message) return "No messages yet";
  if (message.text) return message.text;
  if (hasAttachment(message)) {
    return isImageAttachment(message.attachment)
      ? "Photo"
      : message.attachment.name || "File";
  }
  return "No messages yet";
};
