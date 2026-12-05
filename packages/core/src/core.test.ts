import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { LumiStore } from "./index";
import { startLumiServer } from "../../server/src/index";

describe("LumiStore & Server End-to-End Invariants", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lumi-e2e-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("enforces 4-column invariants: spec gate, visual PoW gate, and human sign-off", () => {
    const store = new LumiStore(tmpDir);

    // 1. Create raw spark in Column 1 (idea)
    const idea = store.createIdea({
      title: "Support HTTP 206 video frame scrubbing",
      summary: "Allow instant hover scrubbing over E2E screen recordings",
      tags: ["video", "ux"],
    });
    expect(idea.column).toBe("idea");
    expect(idea.code).toBe("LUMI-101");

    // 2. Reject moving Idea -> TODO without a technical spec
    const noSpecRes = store.transitionColumn(idea.id, "todo", "agent");
    expect(noSpecRes.ok).toBe(false);
    if (!noSpecRes.ok) {
      expect(noSpecRes.code).toBe("SPEC_REQUIRED");
    }

    // 3. Draft Spec -> promotes cleanly to TODO
    const promoted = store.draftSpec(idea.id, {
      specMarkdown:
        "Implement Range header parsing on /api/v1/media/* and bind HTML5 video currentTime.",
      checklist: ["Range header returns 206", "Hover scrubbing seeks smoothly"],
      todoState: "building",
      assignee: { provider: "codex", displayName: "Codex" },
      workspace: { branch: "feat/video-range", herdrTerminalId: "t9" },
    });
    expect(promoted.ok).toBe(true);

    // 4. Reject moving TODO -> Verify WITHOUT visual screenshot/video!
    const unverified = store.transitionColumn(idea.id, "verify", "agent");
    expect(unverified.ok).toBe(false);
    if (!unverified.ok) {
      expect(unverified.code).toBe("E2E_VISUAL_PROOF_REQUIRED");
    }

    // 5. Attach real PNG bytes -> transitions cleanly to Verify!
    const fakePng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    store.attachEvidenceFromBytes(idea.id, {
      filename: "scrub-e2e.png",
      bytes: fakePng,
      mimeType: "image/png",
      caption: "Verified 206 Partial Content response in DevTools",
      capturedBy: "codex",
    });
    const verified = store.transitionColumn(idea.id, "verify", "agent");
    expect(verified.ok).toBe(true);

    // 6. Reject Agent self-approving Verify -> Done!
    const agentSelfApprove = store.transitionColumn(idea.id, "done", "agent");
    expect(agentSelfApprove.ok).toBe(false);
    if (!agentSelfApprove.ok) {
      expect(agentSelfApprove.code).toBe("HUMAN_SIGNOFF_REQUIRED");
    }

    // 7. Human approval mints Edition Plaque in Column 4 (Done)!
    const shipped = store.transitionColumn(idea.id, "done", "human");
    expect(shipped.ok).toBe(true);
    if (shipped.ok) {
      expect(shipped.card.column).toBe("done");
      expect(shipped.card.trophy?.editionNumber).toBe("#001");
    }

    // 8. Verify Markdown file exists on disk & FTS5 search finds it
    const mdFiles = fs.readdirSync(store.cardsDir).filter((f) => f.endsWith(".md"));
    expect(mdFiles.length).toBe(1);
    const hits = store.listCards({ q: "scrubbing" });
    expect(hits.length).toBe(1);
    expect(hits[0]?.id).toBe(idea.id);
  });

  test("REST API & HTTP 206 Range media streaming work end-to-end", async () => {
    const srv = startLumiServer({
      port: 0,
      dataDir: tmpDir,
      repoRootDir: path.resolve(import.meta.dir, "../../.."),
    });

    try {
      const createRes = await fetch(`${srv.url}/api/v1/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "E2E API Upload & Rejection Loop",
          specMarkdown: "Verify multipart media upload and frame-pinned rejection.",
        }),
      });
      expect(createRes.status).toBe(201);
      const { card } = (await createRes.json()) as { card: { id: string } };

      // Attempt unverified transition -> 422
      const failTr = await fetch(
        `${srv.url}/api/v1/cards/${card.id}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetColumn: "verify", actor: "agent" }),
        },
      );
      expect(failTr.status).toBe(422);

      // Upload video bytes via multipart/form-data + autoSubmitVerify
      const form = new FormData();
      const videoBytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50]);
      form.append(
        "file",
        new File([videoBytes], "demo.mp4", { type: "video/mp4" }),
      );
      form.append("caption", "E2E recording");
      form.append("autoSubmitVerify", "true");

      const uploadRes = await fetch(
        `${srv.url}/api/v1/cards/${card.id}/evidence`,
        { method: "POST", body: form },
      );
      expect(uploadRes.status).toBe(200);
      const uploadedData = (await uploadRes.json()) as {
        card: { column: string; verification: { evidence: Array<{ uri: string }> } };
      };
      expect(uploadedData.card.column).toBe("verify");

      // Test HTTP 206 Partial Content Range request for video scrubbing!
      const mediaUri = uploadedData.card.verification.evidence[0]!.uri;
      const rangeRes = await fetch(`${srv.url}${mediaUri}`, {
        headers: { Range: "bytes=0-3" },
      });
      expect(rangeRes.status).toBe(206);
      expect((await rangeRes.arrayBuffer()).byteLength).toBe(4);

      // Test Frame-Pinned Rejection -> moves back to todo:building
      const rejectRes = await fetch(
        `${srv.url}/api/v1/cards/${card.id}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason: "Button padding misaligned",
            videoTimestampSec: 4.2,
          }),
        },
      );
      expect(rejectRes.status).toBe(200);
      const rejectedData = (await rejectRes.json()) as {
        card: { column: string; todoState: string; summary: string };
      };
      expect(rejectedData.card.column).toBe("todo");
      expect(rejectedData.card.todoState).toBe("building");
      expect(rejectedData.card.summary).toContain("00:04.2");
    } finally {
      srv.stop();
    }
  });
});
