import { NextRequest } from "next/server";

type ArchiveDoc = {
  identifier: string;
  title?: string;
  creator?: string | string[];
  description?: string;
};

type ArchiveFile = {
  name?: string;
  format?: string;
  length?: string;
};

type ArchiveMetadata = {
  metadata?: ArchiveDoc;
  files?: ArchiveFile[];
};

function getArtist(creator: ArchiveDoc["creator"]) {
  return Array.isArray(creator) ? creator[0] || "Internet Archive artist" : creator || "Internet Archive artist";
}

function getDuration(files: ArchiveFile[], audioFile: ArchiveFile) {
  const value = Number(audioFile.length);
  if (Number.isFinite(value) && value > 0) return Math.round(value);
  return Number(files.find((file) => file.name === audioFile.name)?.length) || 0;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() || "lofi";
  const searchUrl = new URL("https://archive.org/advancedsearch.php");
  searchUrl.searchParams.set("q", `mediatype:audio AND collection:opensource_audio AND (${query})`);
  searchUrl.searchParams.append("fl[]", "identifier");
  searchUrl.searchParams.append("fl[]", "title");
  searchUrl.searchParams.append("fl[]", "creator");
  searchUrl.searchParams.set("rows", "12");
  searchUrl.searchParams.set("output", "json");

  try {
    const searchResponse = await fetch(searchUrl, { next: { revalidate: 300 } });
    if (!searchResponse.ok) {
      return Response.json({ error: "The music service could not complete that search." }, { status: 502 });
    }

    const searchData = (await searchResponse.json()) as { response?: { docs?: ArchiveDoc[] } };
    const docs = searchData.response?.docs || [];
    const tracks = await Promise.all(
      docs.map(async (doc) => {
        const metadataResponse = await fetch(`https://archive.org/metadata/${encodeURIComponent(doc.identifier)}`, {
          next: { revalidate: 3600 },
        });
        if (!metadataResponse.ok) return null;
        const metadata = (await metadataResponse.json()) as ArchiveMetadata;
        const files = metadata.files || [];
        const audioFile = files.find((file) => {
          const name = file.name?.toLowerCase() || "";
          const format = file.format?.toLowerCase() || "";
          return name.endsWith(".mp3") && !name.includes("_64kb") && (format.includes("mp3") || !file.format);
        });
        if (!audioFile?.name) return null;

        return {
          id: doc.identifier,
          title: doc.title || doc.identifier.replace(/[-_]/g, " "),
          artist: getArtist(doc.creator),
          duration: getDuration(files, audioFile),
          audio: `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${audioFile.name.split("/").map(encodeURIComponent).join("/")}`,
          cover: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
          tags: doc.description || "",
          pageUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
        };
      }),
    );

    return Response.json({ tracks: tracks.filter((track): track is NonNullable<typeof track> => track !== null) });
  } catch {
    return Response.json({ error: "Unable to reach the music service right now." }, { status: 502 });
  }
}
