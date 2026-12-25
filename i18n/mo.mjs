// Pure-Node GNU Gettext .mo binary compiler (little-endian, revision 0).

export function compileMo(translations, { language = "" } = {}) {
  const headerText = [
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    language ? `Language: ${language}` : null,
    "",
  ].filter((line) => line !== null).join("\n");

  const pairs = [
    [Buffer.alloc(0), Buffer.from(headerText, "utf8")],
    ...Object.entries(translations)
      .filter(([msgid, msgstr]) => msgid && typeof msgstr === "string" && msgstr.length > 0)
      .map(([msgid, msgstr]) => [Buffer.from(msgid, "utf8"), Buffer.from(msgstr, "utf8")]),
  ];

  // Gettext performs binary search over raw UTF-8 original bytes.
  pairs.sort(([a], [b]) => Buffer.compare(a, b));

  const count = pairs.length;
  const origTableOffset = 28;
  const transTableOffset = origTableOffset + count * 8;
  let dataOffset = transTableOffset + count * 8;

  const origDescriptors = Buffer.alloc(count * 8);
  const transDescriptors = Buffer.alloc(count * 8);
  const origChunks = [];
  const transChunks = [];

  for (let i = 0; i < count; i++) {
    const [orig] = pairs[i];
    origDescriptors.writeUInt32LE(orig.length, i * 8);
    origDescriptors.writeUInt32LE(dataOffset, i * 8 + 4);
    origChunks.push(orig, Buffer.from([0]));
    dataOffset += orig.length + 1;
  }

  for (let i = 0; i < count; i++) {
    const [, trans] = pairs[i];
    transDescriptors.writeUInt32LE(trans.length, i * 8);
    transDescriptors.writeUInt32LE(dataOffset, i * 8 + 4);
    transChunks.push(trans, Buffer.from([0]));
    dataOffset += trans.length + 1;
  }

  const header = Buffer.alloc(28);
  header.writeUInt32LE(0x950412de, 0);
  header.writeUInt32LE(0, 4);
  header.writeUInt32LE(count, 8);
  header.writeUInt32LE(origTableOffset, 12);
  header.writeUInt32LE(transTableOffset, 16);
  header.writeUInt32LE(0, 20);
  header.writeUInt32LE(0, 24);

  return Buffer.concat([header, origDescriptors, transDescriptors, ...origChunks, ...transChunks]);
}
