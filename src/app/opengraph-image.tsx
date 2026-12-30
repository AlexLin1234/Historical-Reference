import { ImageResponse } from 'next/og';

export const alt = "Reenactor's Reference: search museum collections for historical reenactment";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Link preview image, built once at build time. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: '#F5F0E8',
          color: '#1A1A2E',
          fontFamily: 'serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, fontSize: 40, color: '#86620A', fontWeight: 700 }}>
          <div style={{ display: 'flex', padding: '8px 20px', border: '4px solid #86620A', borderRadius: 12 }}>RR</div>
          Reenactor&apos;s Reference
        </div>
        <div style={{ marginTop: 40, fontSize: 64, fontWeight: 700, lineHeight: 1.15 }}>
          Dated originals and period pictures from museum collections
        </div>
        <div style={{ marginTop: 32, fontSize: 32, color: '#5E6572' }}>
          Search the Met, V&amp;A, Cleveland, Chicago, Europeana and more. Build documented kits.
        </div>
      </div>
    ),
    size
  );
}
