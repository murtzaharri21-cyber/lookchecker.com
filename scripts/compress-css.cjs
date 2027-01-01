const fs = require("node:fs");
const path = require("node:path");
const { brotliCompressSync, constants } = require("node:zlib");

const cssDirectory = path.join(__dirname, "..", "out", "_next", "static", "css");
const cssFiles = fs.readdirSync(cssDirectory).filter((file) => file.endsWith(".css"));

if (cssFiles.length === 0) {
  throw new Error(`No exported CSS files found in ${cssDirectory}`);
}

for (const file of cssFiles) {
  const cssPath = path.join(cssDirectory, file);
  const compressed = brotliCompressSync(fs.readFileSync(cssPath), {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
    },
  });

  fs.writeFileSync(`${cssPath}.br`, compressed);
}
