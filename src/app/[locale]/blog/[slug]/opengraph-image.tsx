import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { createClient } from "next-sanity";

// Route segment config. No `runtime` export: the route runs on the default
// Node.js runtime (the Edge Runtime is deprecated since Next 16.4).
export const revalidate = 3600;

// Image metadata
export const alt = "Alanis Dev Blog";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

// Sanity config
const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "";
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";

// Minimal Sanity client: only the title and cover image are needed here
const client = createClient({
  projectId,
  dataset,
  apiVersion: "2024-01-14",
  useCdn: false,
});

// Type for internationalized field
interface I18nField {
  _key: string;
  value: string;
}

// Type for Sanity image asset
interface SanityImageAsset {
  _ref: string;
  _type: string;
}

// Type for blog post OG image data
interface OGPostData {
  title: I18nField[] | string;
  mainImage?: {
    asset: SanityImageAsset;
  };
}

// Helper to build Sanity image URL
function buildImageUrl(asset: SanityImageAsset | undefined): string | null {
  if (!asset?._ref) return null;

  // Parse the asset reference: image-{id}-{width}x{height}-{format}
  const ref = asset._ref;
  const parts = ref.split("-");

  // Handle the format: image-{id}-{width}x{height}-{format}
  // The ID is everything between "image-" and the last two parts (dimensions and format)
  if (parts.length < 4) return null;

  const format = parts[parts.length - 1];
  const dimensions = parts[parts.length - 2];
  const id = parts.slice(1, -2).join("-");

  if (!id || !dimensions || !format) return null;

  // Add auto=format for better performance and w/h for optimal OG image size
  return `https://cdn.sanity.io/images/${projectId}/${dataset}/${id}-${dimensions}.${format}?w=1200&h=630&fit=crop&auto=format`;
}

// Helper to fetch the remote cover image and convert it to a base64 data URL
async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");

    // Determine content type from response or URL
    const contentType = response.headers.get("content-type") || "image/jpeg";

    return `data:${contentType};base64,${base64}`;
  } catch (error) {
    console.error("Error fetching image:", error);
    return null;
  }
}

// Inline helper to extract localized value
function extractLocalizedValue(
  field: I18nField[] | string | undefined,
  locale: string,
): string {
  if (!field) return "Untitled";
  if (typeof field === "string") return field;
  if (!Array.isArray(field)) return "Untitled";

  // Try to find the value for the requested locale
  const localized = field.find((item) => item._key === locale);
  if (localized?.value) return localized.value;

  // Fallback to English
  const fallback = field.find((item) => item._key === "en");
  if (fallback?.value) return fallback.value;

  // Last resort: first available value
  return field[0]?.value || "Untitled";
}

// Generic card for when Sanity or the renderer fails. Never used for an
// unknown slug: that case answers 404 instead (see Image below).
function renderErrorFallback() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background:
          "linear-gradient(135deg, #1E3282 0%, #2D48A8 30%, #3D5FD0 70%, #4F7AFA 100%)",
        color: "white",
        fontSize: "48px",
        fontWeight: "bold",
        textAlign: "center",
        padding: "40px",
      }}
    >
      <div>Alanis Dev Blog</div>
      <p style={{ fontSize: "32px", marginTop: "20px" }}>
        Desarrollo web y tecnología
      </p>
    </div>,
    {
      ...size,
    },
  );
}

// Image generation
export default async function Image({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  // Await params (Next.js 15 requirement)
  const { slug, locale } = await params;

  // Fetch post data with proper GROQ query
  const query = `*[_type == "post" && slug.current == $slug][0]{
      title,
      mainImage {
        asset
      }
    }`;

  let post: OGPostData | null;
  try {
    post = await client.fetch<OGPostData | null>(query, { slug });
  } catch (error) {
    console.error("Error generating OG image:", error);
    return renderErrorFallback();
  }

  // This route is public and takes any slug. Rendering a card for a slug that
  // matches no post would let anyone make the server render and cache an image
  // per made-up URL, so unknown posts get a 404. It sits outside the try
  // block because notFound() works by throwing.
  if (!post) notFound();

  // No try/catch from here on: fetchImageAsDataUrl handles its own failures
  // and returns null, and ImageResponse renders lazily, so a catch around
  // this JSX would never see a render error.
  // Extract localized title for fallback (when no cover image)
  const title = extractLocalizedValue(post.title, locale);

  // Build the Sanity image URL and fetch it as a data URL
  const sanityImageUrl = buildImageUrl(post.mainImage?.asset);
  const imageDataUrl = sanityImageUrl
    ? await fetchImageAsDataUrl(sanityImageUrl)
    : null;

  // If we have a cover image, show it directly without any overlay
  if (imageDataUrl) {
    return new ImageResponse(
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          position: "relative",
        }}
      >
        <img
          src={imageDataUrl}
          alt=""
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>,
      {
        ...size,
      },
    );
  }

  // Fallback when no cover image is available
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background:
          "linear-gradient(135deg, #1E3282 0%, #2D48A8 30%, #3D5FD0 70%, #4F7AFA 100%)",
        color: "white",
        fontSize: "48px",
        fontWeight: "bold",
        textAlign: "center",
        padding: "40px",
      }}
    >
      <div>{title}</div>
    </div>,
    {
      ...size,
    },
  );
}
