import { NextResponse } from "next/server";
import { APP_VERSION, RELEASES_API, RELEASES_URL, GITHUB_REPO } from "@/lib/version";

export const dynamic = "force-dynamic";

type GhAsset = { name: string; browser_download_url: string; size: number };
type GhRelease = {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  assets?: GhAsset[];
};

function normalize(v: string) {
  return (v || "").trim().replace(/^v/i, "").split("-")[0].split("+")[0];
}

function isNewer(candidate: string, current: string) {
  const c = candidate.split(".").map((n) => parseInt(n, 10) || 0);
  const r = current.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(c.length, r.length); i++) {
    const a = c[i] ?? 0;
    const b = r[i] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return false;
}

export async function GET() {
  try {
    const res = await fetch(RELEASES_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "ALG-BOOKS-Updater",
      },
      cache: "no-store",
      next: { revalidate: 0 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `GitHub API returned ${res.status}`, currentVersion: APP_VERSION },
        { status: 200 },
      );
    }

    const data = (await res.json()) as GhRelease;
    const tag = data.tag_name || "";
    const latestVersion = normalize(tag);
    const currentVersion = normalize(APP_VERSION);
    const setup = (data.assets || []).find((a) => a.name === "ALG-BOOKS-Setup.exe");
    const checksums = (data.assets || []).find((a) => a.name === "SHA256SUMS.txt");

    return NextResponse.json({
      ok: true,
      currentVersion,
      latestVersion,
      tagName: tag,
      releaseName: data.name || tag,
      body: data.body || "",
      htmlUrl: data.html_url || RELEASES_URL,
      updateAvailable: isNewer(latestVersion, currentVersion),
      downloadUrl: setup?.browser_download_url || null,
      downloadSize: setup?.size || 0,
      checksumsUrl: checksums?.browser_download_url || null,
      repo: GITHUB_REPO,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "تعذّر الاتصال", currentVersion: APP_VERSION },
      { status: 200 },
    );
  }
}
