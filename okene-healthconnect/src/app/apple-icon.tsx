import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FDE6EF",
          borderRadius: 40,
        }}
      >
        <svg width="132" height="132" viewBox="0 0 40 40" fill="none">
          <path
            d="M20 30.5s-9.5-5.6-9.5-12.4c0-3.2 2.4-5.6 5.4-5.6 1.8 0 3.3.9 4.1 2.2.8-1.3 2.3-2.2 4.1-2.2 3 0 5.4 2.4 5.4 5.6 0 6.8-9.5 12.4-9.5 12.4Z"
            stroke="#F06299"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M20 17v7M16.5 20.5h7" stroke="#D83B79" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
