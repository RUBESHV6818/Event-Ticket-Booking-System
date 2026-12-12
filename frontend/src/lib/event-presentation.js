export function isEventBookable(event, now = new Date()) {
  return event.availableSeats > 0 && new Date(event.date) > now;
}

export function formatBookingTotal(ticketPrice, tickets) {
  return (Number(ticketPrice) * tickets).toFixed(2);
}

export function getTicketOptions(availableSeats) {
  return Array.from({ length: Math.max(1, availableSeats) }, (_, index) => index + 1);
}

export function getDiscoverState({ loading, eventCount, error }) {
  if (loading && eventCount === 0) return "loading";
  if (eventCount > 0) return "events";
  if (error) return "error";
  return "empty";
}
