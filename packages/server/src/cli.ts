#!/usr/bin/env bun
import { startLumiServer } from "./index";

const instance = startLumiServer();
console.log(
  `[Lumi Board] Studio & Local Daemon listening on ${instance.url} (data: ${instance.store.dataDir})`,
);
