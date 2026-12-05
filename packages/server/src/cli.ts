#!/usr/bin/env bun
import { startLumiServer } from "./index";

const primary = startLumiServer({ port: Number(process.env.LUMI_PORT ?? 43210) });
console.log(
  `[Lumi Board] Studio & Local Daemon listening on ${primary.url} (data: ${primary.store.dataDir})`,
);

// Also serve on 4173 if available so existing browser tabs on :4173 never hit broken assets
if (primary.port !== 4173) {
  try {
    const mirror = startLumiServer({ port: 4173 });
    console.log(`[Lumi Board] Mirror Studio endpoint active on ${mirror.url}`);
  } catch {
    // Port 4173 already occupied, ignore
  }
}
