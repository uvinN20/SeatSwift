import NextTrip from "../../components/ui/NextTrip";
import PaymentWidget from "../../components/ui/PaymentWidget";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Modal, Segmented, Skeleton, Typography } from "antd";
import { Link } from "react-router-dom";
import SlipUploadModal from "../../components/payments/SlipUploadModal";
import SlipViewer from "../../components/payments/SlipViewer";
import { BookingStatusTag, PaymentStatusTag } from "../../components/payments/StatusTags";
import EmptyState from "../../components/common/EmptyState";
import { cancelMyBooking, fetchMySlip, getMyBookings, updateMyBooking } from "../../services/paymentService";
import type { PassengerBooking } from "../../types/payment";
import { errorMessage, formatMoney, formatTime } from "../../utils/format";
import { formatLongDate, isUpcoming } from "../../utils/dates";
import { ROUTES } from "../../types/routes";

type Tab = "upcoming" | "past" | "closed";

const remainingSeconds = (booking: PassengerBooking, now: number) =>
  booking.bookingStatus === "PENDING_PAYMENT" && booking.paymentStatus === "NOT_SUBMITTED" && booking.expiresAt
    ? Math.max(0, Math.ceil((Date.parse(booking.expiresAt) - now) / 1000))
    : null;

const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const PassengerBookings = () => {
  const [now, setNow] = useState(Date.now);
  const [cancelFor, setCancelFor] = useState<PassengerBooking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [editFor, setEditFor] = useState<PassengerBooking | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState(false);
  const [rows, setRows] = useState<PassengerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [uploadFor, setUploadFor] = useState<PassengerBooking | null>(null);

  const [slipOpen, setSlipOpen] = useState(false);
  const [slipUrl, setSlipUrl] = useState<string | null>(null);
  const [slipType, setSlipType] = useState<string | null>(null);
  const [slipLoading, setSlipLoading] = useState(false);
  const [slipError, setSlipError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows((await getMyBookings()).data.data);
      setNow(Date.now());
      setLoadError(null);
    } catch (err) {
      setLoadError(await errorMessage(err, "Could not load your bookings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasDeadlines = rows.some((booking) => (remainingSeconds(booking, now) ?? 0) > 0);
  useEffect(() => {
    if (!hasDeadlines) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasDeadlines]);

  const groups = useMemo(() => {
    const g: Record<Tab, PassengerBooking[]> = { upcoming: [], past: [], closed: [] };
    for (const b of rows) {
      if (b.bookingStatus === "CANCELLED" || b.bookingStatus === "EXPIRED" || remainingSeconds(b, now) === 0) g.closed.push(b);
      else if (isUpcoming(b.travelDate, b.departureTime)) g.upcoming.push(b);
      else g.past.push(b);
    }
    g.upcoming.sort((a, b) => `${a.travelDate} ${a.departureTime}`.localeCompare(`${b.travelDate} ${b.departureTime}`));
    return g;
  }, [rows, now]);

  const viewSlip = async (b: PassengerBooking) => {
    setSlipOpen(true);
    setSlipLoading(true);
    setSlipError(null);
    setSlipUrl(null);
    try {
      const res = await fetchMySlip(b.bookingId);
      setSlipType(res.data.type);
      setSlipUrl(URL.createObjectURL(res.data));
    } catch (err) {
      setSlipError(await errorMessage(err, "Could not load the slip"));
    } finally {
      setSlipLoading(false);
    }
  };

  const closeSlip = () => {
    if (slipUrl) URL.revokeObjectURL(slipUrl);
    setSlipUrl(null);
    setSlipOpen(false);
  };

  const openEdit = (booking: PassengerBooking) => {
    setEditFor(booking);
    setEditName(booking.passengerName);
    setEditPhone(booking.phoneNumber);
    setEditError(null);
  };

  const savePassengerDetails = async () => {
    if (!editFor || editing) return;
    const passengerName = editName.trim();
    const phoneNumber = editPhone.trim();
    if (!passengerName || !phoneNumber) {
      setEditError("Enter the passenger name and phone number.");
      return;
    }
    setEditing(true);
    setEditError(null);
    try {
      await updateMyBooking(editFor.bookingId, { passengerName, phoneNumber });
      setEditFor(null);
      setEditSuccess(true);
      await load();
    } catch (err) {
      setEditError(await errorMessage(err, "Could not update this booking"));
    } finally {
      setEditing(false);
    }
  };

  const cancelBooking = async () => {
    if (!cancelFor || cancelling) return;
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelMyBooking(cancelFor.bookingId);
      setCancelFor(null);
      setCancelSuccess(true);
      await load();
    } catch (err) {
      setCancelError(await errorMessage(err, "Could not cancel this booking"));
    } finally {
      setCancelling(false);
    }
  };

  const list = groups[tab];

  return (
    <>
      <div className="sb-pagehead">
        <div className="sb-container sb-pagehead__row">
          <div>
            <h1>My bookings</h1>
            <p>Trips, payment status and tickets in one place.</p>
          </div>
          <Link to={ROUTES.SEARCH}><Button type="primary">Book a trip</Button></Link>
        </div>
      </div>

      <div className="sb-container sb-section sb-section--tight">
        {!loading && groups.upcoming[0] && <NextTrip booking={groups.upcoming[0]}/>}
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "upcoming", label: `Upcoming (${groups.upcoming.length})` },
            { value: "past", label: `Past (${groups.past.length})` },
            { value: "closed", label: `Cancelled / expired (${groups.closed.length})` },
          ]}
          style={{ marginBottom: 16 }}
        />

        {editSuccess && <Alert type="success" showIcon closable onClose={() => setEditSuccess(false)} title="Passenger details updated." style={{ marginBottom: 12 }} />}
        {cancelSuccess && <Alert type="success" showIcon closable onClose={() => setCancelSuccess(false)} title="Booking cancelled. Your seat has been released." description="If you already paid, contact the administrator about a refund. Refunds are not automatic." style={{ marginBottom: 12 }} />}
        {loadError && <Alert type="error" showIcon title={loadError} action={<Button size="small" onClick={() => { setLoading(true); void load(); }}>Retry</Button>} style={{ marginBottom: 12 }} />}

        {loading ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : list.length === 0 ? (
          <EmptyState
            title={tab === "upcoming" ? "No upcoming trips" : tab === "past" ? "No past trips" : "No cancelled or expired bookings"}
            description={tab === "upcoming" ? "When you book a trip it will appear here." : undefined}
            action={tab === "upcoming" ? <Link to={ROUTES.SEARCH}><Button type="primary">Search buses</Button></Link> : undefined}
          />
        ) : (
          <div className="sb-list">
            {list.map((b, i) => {
              const remaining = remainingSeconds(b, now);
              const expired = remaining === 0 || b.bookingStatus === "EXPIRED";
              const active = !expired && b.bookingStatus !== "CANCELLED";
              return (
                <article key={b.bookingId} className="sb-card sb-bcard" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                  <div className="sb-bcard__top">
                    <div>
                      <div className="sb-bcard__route">{b.routeSource} → {b.routeDestination}</div>
                      <div className="sb-bcard__ref">Ref {b.bookingReference}</div>
                    </div>
                    <div className="sb-row" style={{ gap: 6 }}>
                      <BookingStatusTag status={expired ? "EXPIRED" : b.bookingStatus} />
                      <PaymentStatusTag status={b.paymentStatus} />
                    </div>
                  </div>

                  {active && <PaymentWidget status={b.paymentStatus} reason={b.rejectionReason}/>}
                  <dl className="sb-bcard__facts" style={{ margin: 0 }}>
                    <div><dt>Date</dt><dd>{formatLongDate(b.travelDate)}</dd></div>
                    <div><dt>Departure</dt><dd>{formatTime(b.departureTime)}</dd></div>
                    <div><dt>Seat</dt><dd>{b.seatNumber}</dd></div>
                    <div><dt>Bus</dt><dd>#{b.busId}</dd></div>
                    <div><dt>Passenger</dt><dd>{b.passengerName}</dd></div>
                    <div><dt>Phone</dt><dd>{b.phoneNumber}</dd></div>
                    <div><dt>Amount</dt><dd>{formatMoney(b.amount)}</dd></div>
                  </dl>

                  {active && b.paymentStatus === "REJECTED" && b.rejectionReason && (
                    <Alert type="warning" showIcon title="Payment slip rejected" description={<Typography.Text>{b.rejectionReason}. Please upload a corrected slip.</Typography.Text>} />
                  )}
                  {active && b.bookingStatus === "PENDING_PAYMENT" && b.paymentStatus === "NOT_SUBMITTED" && (
                    <Alert type="info" showIcon title="Upload your payment slip to keep your seat."
                      description={remaining !== null ? <span role="timer">Time left: {formatCountdown(remaining)}</span> : undefined} />
                  )}
                  {expired && <Alert type="warning" showIcon title="The payment deadline has passed. Search for a new seat to book again." />}

                  {((active && b.canUploadSlip) || b.paymentStatus !== "NOT_SUBMITTED" || (active && isUpcoming(b.travelDate, b.departureTime))) && (
                    <div className="sb-bcard__actions">
                      {active && b.canUploadSlip && (
                        <Button type="primary" onClick={() => setUploadFor(b)}>
                          {b.paymentStatus === "REJECTED" ? "Resubmit slip" : "Upload slip"}
                        </Button>
                      )}
                      {active && isUpcoming(b.travelDate, b.departureTime) && (
                        <>
                          <Button onClick={() => openEdit(b)}>Edit details</Button>
                          <Button danger onClick={() => { setCancelError(null); setCancelFor(b); }}>Cancel booking</Button>
                        </>
                      )}
                      {b.paymentStatus !== "NOT_SUBMITTED" && <Button onClick={() => void viewSlip(b)}>View slip</Button>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={editFor !== null} title="Edit passenger details" okText="Save details"
        cancelText="Keep current details" confirmLoading={editing}
        okButtonProps={{ disabled: !editName.trim() || !editPhone.trim() }}
        onOk={() => void savePassengerDetails()} onCancel={() => { if (!editing) setEditFor(null); }}
        closable={!editing} maskClosable={!editing}>
        <p>Update the passenger name or contact phone before departure. The route, date, seat and fare stay unchanged.</p>
        <label style={{ display: "block", marginBottom: 12 }}>
          Passenger name
          <Input value={editName} maxLength={150} autoComplete="name"
            onChange={(event) => setEditName(event.target.value)} />
        </label>
        <label style={{ display: "block", marginBottom: 12 }}>
          Phone number
          <Input value={editPhone} maxLength={40} autoComplete="tel"
            onChange={(event) => setEditPhone(event.target.value)} />
        </label>
        {editError && <Alert type="error" showIcon title={editError} />}
      </Modal>

      <Modal open={cancelFor !== null} title="Cancel this booking?" okText="Cancel booking"
        cancelText="Keep booking" okButtonProps={{ danger: true }} confirmLoading={cancelling}
        onOk={() => void cancelBooking()} onCancel={() => { if (!cancelling) setCancelFor(null); }} closable={!cancelling} maskClosable={!cancelling}>
        <p>Cancel booking {cancelFor?.bookingReference}? Your seat will become available to other passengers. This cannot be undone.</p>
        <p>If you already paid, contact the administrator about a refund. Refunds are not automatic.</p>
        {cancelError && <Alert type="error" showIcon title={cancelError} />}
      </Modal>
      <SlipUploadModal
        booking={uploadFor && remainingSeconds(uploadFor, now) !== 0 ? uploadFor : null}
        onClose={() => setUploadFor(null)}
        onUploaded={() => { setUploadFor(null); void load(); }}
      />

      <Modal open={slipOpen} onCancel={closeSlip} footer={null} title="Payment slip" width={720} destroyOnHidden>
        <SlipViewer url={slipUrl} contentType={slipType} loading={slipLoading} error={slipError} />
      </Modal>
    </>
  );
};

export default PassengerBookings;
