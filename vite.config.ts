import { readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { writeVocabularyManifest } from "./scripts/build-vocabulary-manifest.mjs";

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "vocabulary-version",
      async buildStart() {
        await writeVocabularyManifest();
      },
      configureServer(server) {
        server.watcher.on("change", async (file) => {
          if (
            file.replaceAll("\\", "/").endsWith("/public/data/vocabulary.txt")
          ) {
            try {
              await writeVocabularyManifest();
            } catch (error) {
              server.config.logger.error(
                `Cannot update vocabulary version: ${error}`,
              );
            }
          }
        });
      },
    },
    {
      name: "offline-assets-manifest",
      enforce: "post",
      generateBundle(_options, bundle) {
        const htmlAsset = bundle["index.html"];
        if (
          !htmlAsset ||
          htmlAsset.type !== "asset" ||
          typeof htmlAsset.source !== "string"
        )
          return;
        const assets = Object.keys(bundle)
          .filter((file) => /^assets\/.+\.(?:js|css)$/i.test(file))
          .sort()
          .map((file) => `./${file}`);
        if (!assets.length) return;
        const meta = `    <meta name="jeongyeon-assets" content="${assets.join(",")}" />\n`;
        htmlAsset.source = htmlAsset.source.replace(
          "</head>",
          `${meta}  </head>`,
        );
      },
      closeBundle() {
        const distDataDir = path.resolve(process.cwd(), "dist/data");
        try {
          for (const file of readdirSync(distDataDir)) {
            if (file.endsWith("-provenance.json")) {
              rmSync(path.join(distDataDir, file), { force: true });
            }
          }
        } catch {
          // dist/data may not exist during in-memory bundle analysis builds
        }
      },
    },
  ],
});
