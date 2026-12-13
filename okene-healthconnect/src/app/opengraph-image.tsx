import { ImageResponse } from "next/og";

export const alt = "Okene HealthConnect — Better Healthcare, Closer to You.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #FFFBFD 0%, #FFF5F9 48%, #FDE6EF 100%)",
          color: "#292333",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Row: Logo & Location Badge */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                background: "#FFFFFF",
                border: "2px solid #F5DCE6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="46" height="46" viewBox="0 0 40 40" fill="none">
                <path
                  d="M20 30.5s-9.5-5.6-9.5-12.4c0-3.2 2.4-5.6 5.4-5.6 1.8 0 3.3.9 4.1 2.2.8-1.3 2.3-2.2 4.1-2.2 3 0 5.4 2.4 5.4 5.6 0 6.8-9.5 12.4-9.5 12.4Z"
                  stroke="#F06299"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path d="M20 17v7M16.5 20.5h7" stroke="#D83B79" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </div>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em" }}>
              <span>Okene</span>
              <span style={{ color: "#D83B79", marginLeft: 8 }}>HealthConnect</span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "#FFFFFF",
              border: "1.5px solid #F5DCE6",
              borderRadius: 999,
              padding: "10px 20px",
              fontSize: 18,
              fontWeight: 700,
              color: "#D83B79",
            }}
          >
            Okene LGA · Kogi State
          </div>
        </div>

        {/* Center Hero Copy */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 960 }}>
          <div
            style={{
              display: "flex",
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#292333",
            }}
          >
            Better Healthcare, Closer to You.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              lineHeight: 1.4,
              color: "#5E5666",
            }}
          >
            Book clinic appointments, access digital QR health cards, consult doctors &amp; nurses online, and coordinate primary healthcare across Okene.
          </div>
        </div>

        {/* Bottom Feature Pills */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {["Book Appointments", "QR Health Cards", "Telehealth Chat", "Maternal & Child Care"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                background: "#FFFFFF",
                border: "1.5px solid #F5DCE6",
                borderRadius: 999,
                padding: "10px 20px",
                fontSize: 18,
                fontWeight: 700,
                color: "#292333",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
