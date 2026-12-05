import { Modal, Tag } from "antd";
import type { SeatItem } from "../../services/bookingService";
import type { SeatLayout } from "./seatLayout";

interface Props {
  seat: SeatItem | null;
  layout: SeatLayout;
  onClose: () => void;
}

type Side = "left" | "right";

const seatSide = (seat: SeatItem, layout: SeatLayout): { side: Side; window: boolean; row: number } => {
  const row = layout.rows.findIndex((cells) => cells.some((item) => item?.seatId === seat.seatId));
  const col = layout.rows[row]?.findIndex((item) => item?.seatId === seat.seatId) ?? 0;
  const aisle = layout.aisleAfter ?? Math.floor(layout.cols / 2);
  const side: Side = col < aisle ? "left" : "right";
  const window = col === 0 || col === layout.cols - 1;
  return { side, window, row: Math.max(row, 0) };
};

const SeatCabinIllustration = ({ seatNumber, side, window, row }: { seatNumber: string; side: Side; window: boolean; row: number }) => {
  const leftSelected = side === "left";
  const depth = Math.min(row / 8, 1);
  const sideLabel = window ? `${side} window` : `${side} aisle`;

  return (
    <svg className="sb-seat-view__scene" viewBox="0 0 900 500" role="img" aria-label={`Illustration of the view from seat ${seatNumber}, ${sideLabel}`}>
      <defs>
        <linearGradient id="cabin-sky" x2="0" y2="1"><stop stopColor="#93d8e5"/><stop offset="1" stopColor="#d9f0eb"/></linearGradient>
        <linearGradient id="cabin-ceiling" x2="0" y2="1"><stop stopColor="#f8f7f0"/><stop offset="1" stopColor="#d8e0dd"/></linearGradient>
        <linearGradient id="cabin-floor" x2="0" y2="1"><stop stopColor="#bdcbd0"/><stop offset="1" stopColor="#536a70"/></linearGradient>
        <linearGradient id="cabin-seat" x2="0" y2="1"><stop stopColor="#438f8d"/><stop offset="1" stopColor="#155b61"/></linearGradient>
        <linearGradient id="cabin-seat-selected" x2="0" y2="1"><stop stopColor="#67b8a8"/><stop offset="1" stopColor="#207b76"/></linearGradient>
        <linearGradient id="cabin-window-glow" x2="0" y2="1"><stop stopColor="#f9d991" stopOpacity=".2"/><stop offset="1" stopColor="#ffefbd" stopOpacity=".75"/></linearGradient>
        <clipPath id="window-left"><path d="M66 133 297 163 297 270 66 300Z"/></clipPath>
        <clipPath id="window-right"><path d="M603 163 834 133 834 300 603 270Z"/></clipPath>
        <filter id="cabin-shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="9" stdDeviation="8" floodColor="#173b3f" floodOpacity=".18"/></filter>
      </defs>
      <rect width="900" height="500" rx="24" fill="#dbe4df"/>
      <path d="M0 0H900V165L450 218 0 165Z" fill="url(#cabin-ceiling)"/>
      <path d="M0 0 450 35 450 215 0 165Z" fill="#e5e9e4"/>
      <path d="M900 0 450 35 450 215 900 165Z" fill="#d9e1dd"/>
      <path d="M0 500V165L450 215 900 165V500Z" fill="url(#cabin-floor)"/>
      <path d="M450 215 509 500H391Z" fill="#d7ded8" opacity=".72"/>
      <path d="M450 219 412 500M450 219 488 500M450 240 270 500M450 240 630 500" stroke="#eff3e8" strokeOpacity=".34" strokeWidth="3"/>
      <path d="M370 42Q450 14 530 42L516 111Q450 93 384 111Z" fill="#243c43"/>
      <path d="M381 49Q450 28 519 49L509 100Q450 84 391 100Z" fill="url(#cabin-sky)"/>
      <path d="M382 82Q425 66 455 85T519 81V101Q450 84 391 100Z" fill="#89ad91"/>
      <path d="M381 49Q450 28 519 49" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="5"/>

      <g clipPath="url(#window-left)">
        <rect x="60" y="125" width="244" height="182" fill="url(#cabin-sky)"/>
        <circle cx="113" cy="171" r="25" fill="#fff2c9"/>
        <path d="M55 252 127 194 179 240 227 202 309 268V315H55Z" fill="#86b592"/>
        <path d="M55 275 131 228 177 260 230 228 309 279V315H55Z" fill="#518c75"/>
        <path d="M60 125H305V307H60Z" fill="url(#cabin-window-glow)"/>
      </g>
      <path d="M66 133 297 163 297 270 66 300Z" fill="none" stroke={leftSelected ? "#57b9ad" : "#536d70"} strokeWidth={leftSelected ? 11 : 7}/>
      <g clipPath="url(#window-right)">
        <rect x="598" y="125" width="244" height="182" fill="url(#cabin-sky)"/>
        <circle cx="783" cy="171" r="25" fill="#fff2c9"/>
        <path d="M591 252 663 194 715 240 763 202 845 268V315H591Z" fill="#86b592"/>
        <path d="M591 275 667 228 713 260 766 228 845 279V315H591Z" fill="#518c75"/>
        <path d="M598 125H845V307H598Z" fill="url(#cabin-window-glow)"/>
      </g>
      <path d="M603 163 834 133 834 300 603 270Z" fill="none" stroke={!leftSelected ? "#57b9ad" : "#536d70"} strokeWidth={!leftSelected ? 11 : 7}/>

      <path d="M31 159 65 164V302L31 324Z" fill="#a7b8b5"/>
      <path d="M834 164 869 159V324L834 302Z" fill="#a7b8b5"/>
      <path d="M76 116Q170 105 269 126M631 126Q730 105 824 116" fill="none" stroke="#f7f7f0" strokeWidth="14" strokeLinecap="round"/>
      <path d="M80 120 80 131M170 117 170 145M260 125 260 155M640 125 640 155M730 117 730 145M820 120 820 131" stroke="#96aaa5" strokeWidth="4"/>
      <circle cx="450" cy="137" r="9" fill="#fff8d8"/>
      <circle cx="450" cy="137" r="19" fill="#fff8d8" opacity=".18"/>

      {[0, 1, 2].map((i) => {
        const y = 210 + i * 64;
        const spread = 1 + i * 0.32;
        const w = 46 * spread;
        const h = 48 * spread;
        const xLeft = 230 - i * 61;
        const xRight = 624 + i * 15;
        return (
          <g key={i} opacity={0.82 - i * 0.08}>
            <path d={`M${xLeft} ${y + h} L${xLeft - w * .12} ${y + h * .4} Q${xLeft} ${y} ${xLeft + w} ${y + h * .35} L${xLeft + w * 1.1} ${y + h}Z`} fill="url(#cabin-seat)" stroke="#d9e8df" strokeWidth="3"/>
            <path d={`M${xRight} ${y + h} L${xRight - w * .1} ${y + h * .4} Q${xRight} ${y} ${xRight + w} ${y + h * .35} L${xRight + w * 1.1} ${y + h}Z`} fill="url(#cabin-seat)" stroke="#d9e8df" strokeWidth="3"/>
            <path d={`M${xLeft + w * .14} ${y + h * .55}h${w * .77}M${xRight + w * .14} ${y + h * .55}h${w * .77}`} stroke="#a8d1c4" strokeOpacity=".44" strokeWidth="3"/>
          </g>
        );
      })}

      <g filter="url(#cabin-shadow)">
        {leftSelected ? (
          <>
            <path d="M0 359Q44 319 104 334L165 500H0Z" fill="url(#cabin-seat-selected)"/>
            <path d="M0 357Q50 325 102 342" fill="none" stroke="#a8e0d0" strokeWidth="8"/>
            <path d="M145 391Q207 379 261 414L283 500H170Z" fill="#e6eeea" opacity=".9"/>
          </>
        ) : (
          <>
            <path d="M900 359Q856 319 796 334L735 500H900Z" fill="url(#cabin-seat-selected)"/>
            <path d="M900 357Q850 325 798 342" fill="none" stroke="#a8e0d0" strokeWidth="8"/>
            <path d="M755 391Q693 379 639 414L617 500H730Z" fill="#e6eeea" opacity=".9"/>
          </>
        )}
        <path d="M384 475Q450 453 516 475L530 500H370Z" fill="#193f46" opacity=".7"/>
      </g>

      <rect x="26" y="26" width="176" height="36" rx="18" fill="#102c33" fillOpacity=".82"/>
      <circle cx="47" cy="44" r="5" fill="#7be0c1"/>
      <text x="61" y="49" fill="#fff" fontFamily="system-ui, sans-serif" fontSize="14" fontWeight="650">SEAT {seatNumber.toUpperCase()} · {sideLabel.toUpperCase()}</text>
      <path d="M0 0H900V500H0Z" fill="#173c40" opacity={depth * 0.035} pointerEvents="none"/>
    </svg>
  );
};

const SeatViewPreview = ({ seat, layout, onClose }: Props) => {
  if (!seat) return null;
  const position = seatSide(seat, layout);

  return (
    <Modal
      open
      onCancel={onClose}
      title={`View from seat ${seat.seatNumber}`}
      footer={null}
      centered
      width={820}
      className="sb-seat-view-modal"
      destroyOnHidden
    >
      <div className="sb-seat-view">
        <div className="sb-seat-view__meta">
          <Tag color="cyan">{position.window ? "Window seat" : "Aisle seat"}</Tag>
          <span className="sb-muted">Seat {seat.seatNumber} · {position.side} side of the coach</span>
        </div>
        <SeatCabinIllustration seatNumber={seat.seatNumber} side={position.side} window={position.window} row={position.row} />
        <p className="sb-seat-view__note">
          Illustrative cabin view. The operator has not supplied a verified 3D layout for this bus. This preview does not reserve the seat.
        </p>
      </div>
    </Modal>
  );
};

export default SeatViewPreview;
