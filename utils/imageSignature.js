const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Mendeteksi tipe gambar dari isi file (magic bytes), bukan dari nama atau
 * MIME yang dikirim klien.
 *
 * Format yang didukung: JPEG, PNG, WEBP.
 *
 * @param {Buffer} buffer
 * @returns {{mime: string, extension: string, format: string}|null}
 */
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mime: 'image/jpeg', extension: 'jpg', format: 'jpg' };
  }

  // PNG: signature 8 byte
  if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { mime: 'image/png', extension: 'png', format: 'png' };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', extension: 'webp', format: 'webp' };
  }

  return null;
}

module.exports = { detectImageType };
