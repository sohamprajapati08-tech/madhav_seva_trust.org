export function hasValidMediaSignature(bytes, contentType) {
  if (!(bytes instanceof Uint8Array)) return false;
  const startsWith = signature => signature.every((byte, index) => bytes[index] === byte);
  const ascii = (start, end) => String.fromCharCode(...bytes.subarray(start, end));

  switch (contentType) {
    case "image/jpeg":
      return bytes.length >= 3 && startsWith([0xff, 0xd8, 0xff]);
    case "image/png":
      return bytes.length >= 8 && startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    case "image/gif":
      return bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(ascii(0, 6));
    case "video/mp4":
      return bytes.length >= 8 && ascii(4, 8) === "ftyp";
    case "video/webm":
      return bytes.length >= 4 && startsWith([0x1a, 0x45, 0xdf, 0xa3]);
    default:
      return false;
  }
}
